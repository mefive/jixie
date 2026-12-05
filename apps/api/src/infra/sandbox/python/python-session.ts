import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { resolve } from 'node:path';
import { connect, type Socket } from 'node:net';
import type { Readable, Writable } from 'node:stream';
import { z } from 'zod';

import { onTransportClose, type SandboxTransport } from '../transport.js';
import { MAX_FRAME_BYTES, pythonFrameEnvelopeSchema, type PythonFrame } from './protocol.js';

export class PythonSession implements SandboxTransport {
  private buffer = Buffer.alloc(0);
  private frames: PythonFrame[] = [];
  private readers: Array<{
    resolve: (frame: PythonFrame) => void;
    reject: (error: Error) => void;
  }> = [];
  private readonly termination = new AbortController();
  private endedError: Error | null = null;

  private constructor(
    private readonly readable: Readable,
    private readonly writable: Writable,
    private readonly stop: () => void,
  ) {
    readable.on('data', (chunk: Buffer) => this.accept(Buffer.from(chunk)));
    readable.once('end', () => this.end(new Error('Python sandbox closed the protocol')));
    readable.once('error', (error) => this.end(error));
    writable.once('error', (error) => this.end(error));
  }

  /**
   * 通知连接的所有者，包括在连接结束后登记的监听者。
   *
   * Notify the connection owner, including subscribers arriving after termination.
   */
  onClose(listener: () => void): void {
    onTransportClose(this.termination.signal, listener);
  }

  get isClosed(): boolean {
    return this.endedError !== null;
  }

  /**
   * 建立 Python 会话连接并注册帧读取与生命周期处理。
   *
   * Connect a Python session and attach frame reading and lifecycle handling.
   */
  static async connect(signal?: AbortSignal): Promise<PythonSession> {
    signal?.throwIfAborted();
    if (process.env.JIXIE_PYTHON_LOCAL === '1') {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('JIXIE_PYTHON_LOCAL is forbidden in production');
      }
      const runner = resolve(process.cwd(), '../sandboxd/python/jixie_runner.py');
      const executable = process.env.JIXIE_PYTHON_EXECUTABLE ?? 'python3';
      const child = spawn(executable, ['-I', '-u', runner], { stdio: ['pipe', 'pipe', 'pipe'] });
      let stderr = '';
      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk: string) => {
        stderr = `${stderr}${chunk}`.slice(-8_000);
      });
      const abort = () => child.kill('SIGKILL');
      signal?.addEventListener('abort', abort, { once: true });
      try {
        await waitForSpawn(child);
        signal?.throwIfAborted();
      } finally {
        signal?.removeEventListener('abort', abort);
      }
      const session = new PythonSession(child.stdout, child.stdin, () => child.kill('SIGKILL'));
      child.once('exit', (code, signal) => {
        const detail = stderr.trim() || `Python runner exited with ${signal ?? `code ${code}`}`;
        session.end(new Error(detail));
      });
      return session;
    }

    const socketPath = process.env.JIXIE_SANDBOX_SOCKET ?? '/var/lib/jixie/sandboxd.sock';
    const socket = await connectSocket(socketPath, signal);
    return new PythonSession(socket, socket, () => socket.destroy());
  }

  /**
   * 通过会话发送协议消息并处理关闭或传输失败。
   *
   * Send a protocol message while respecting session closure and transport failure.
   */
  async send(frame: PythonFrame): Promise<void> {
    if (this.endedError) {
      throw this.endedError;
    }
    const payload = Buffer.from(JSON.stringify(frame));
    if (payload.length > MAX_FRAME_BYTES) {
      throw new Error(`Python sandbox frame exceeds ${MAX_FRAME_BYTES} bytes`);
    }
    const header = Buffer.allocUnsafe(4);
    header.writeUInt32BE(payload.length);
    const packet = Buffer.concat([header, payload]);
    if (!this.writable.write(packet)) {
      await new Promise<void>((resolveDrain, rejectDrain) => {
        const cleanup = () => {
          this.writable.removeListener('drain', drained);
          this.writable.removeListener('error', failed);
          this.writable.removeListener('close', closed);
        };
        const drained = () => {
          cleanup();
          resolveDrain();
        };
        const failed = (error: Error) => {
          cleanup();
          rejectDrain(error);
        };
        const closed = () =>
          failed(this.endedError ?? new Error('Python sandbox closed while sending a frame'));
        this.writable.once('drain', drained);
        this.writable.once('error', failed);
        this.writable.once('close', closed);
        if (this.endedError || this.writable.destroyed) {
          closed();
        }
      });
    }
  }

  /**
   * 优先返回已排队帧，否则等待响应并处理会话结束。
   *
   * Read queued frames or await a response with session-end handling.
   */
  read(): Promise<PythonFrame> {
    const frame = this.frames.shift();
    if (frame) {
      return Promise.resolve(frame);
    }
    if (this.endedError) {
      return Promise.reject(this.endedError);
    }
    return new Promise((resolveFrame, rejectFrame) => {
      this.readers.push({ resolve: resolveFrame, reject: rejectFrame });
    });
  }

  async readValidated<Frame>(schema: z.ZodType<Frame>, operation: string): Promise<Frame> {
    const frame = await this.read();
    const result = schema.safeParse(frame);
    if (result.success) {
      return result.data;
    }

    const details = result.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join('.') || '<frame>'}: ${issue.message}`)
      .join('; ');
    const error = new Error(`invalid Python sandbox protocol while ${operation}: ${details}`);
    this.abort(error);
    throw error;
  }

  close(): void {
    this.abort(new Error('Python sandbox session closed'));
  }

  abort(error: Error): void {
    this.stop();
    this.end(error);
  }

  /**
   * 接收并解析 Python 帧，将消息交给等待方或会话队列。
   *
   * Accept and decode a Python frame for a waiting reader or the session queue.
   */
  private accept(chunk: Buffer): void {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 4) {
      const size = this.buffer.readUInt32BE(0);
      if (size > MAX_FRAME_BYTES) {
        this.abort(new Error(`Python sandbox frame exceeds ${MAX_FRAME_BYTES} bytes`));
        return;
      }
      if (this.buffer.length < size + 4) {
        return;
      }
      const payload = this.buffer.subarray(4, size + 4);
      this.buffer = this.buffer.subarray(size + 4);
      let parsed: unknown;
      try {
        parsed = JSON.parse(payload.toString()) as unknown;
      } catch (error) {
        this.abort(
          new Error(
            `Python sandbox returned invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
          ),
        );
        return;
      }
      const frameResult = pythonFrameEnvelopeSchema.safeParse(parsed);
      if (!frameResult.success) {
        this.abort(new Error('Python sandbox frame must be an object with a string type'));
        return;
      }
      const frame = frameResult.data as PythonFrame;
      const reader = this.readers.shift();
      if (reader) {
        reader.resolve(frame);
      } else {
        this.frames.push(frame);
      }
    }
  }

  private end(error: Error): void {
    if (this.endedError) {
      return;
    }
    this.endedError = error;
    this.termination.abort(error);
    for (const reader of this.readers.splice(0)) {
      reader.reject(error);
    }
  }
}

export async function probePythonRuntime(): Promise<'local' | 'sandboxd'> {
  if (process.env.JIXIE_PYTHON_LOCAL === '1') {
    return 'local';
  }

  const socketPath = process.env.JIXIE_SANDBOX_SOCKET ?? '/var/lib/jixie/sandboxd.sock';
  const socket = await connectSocket(socketPath);
  socket.destroy();
  return 'sandboxd';
}

function connectSocket(path: string, signal?: AbortSignal): Promise<Socket> {
  return new Promise((resolveSocket, rejectSocket) => {
    const socket = connect(path);
    const cleanup = () => signal?.removeEventListener('abort', abort);
    const abort = () => {
      socket.destroy();
      cleanup();
      rejectSocket(new Error('Python sandbox connection aborted'));
    };
    signal?.addEventListener('abort', abort, { once: true });
    socket.once('connect', () => {
      cleanup();
      resolveSocket(socket);
    });
    socket.once('error', (error) => {
      cleanup();
      rejectSocket(error);
    });
    if (signal?.aborted) {
      abort();
    }
  });
}

function waitForSpawn(child: ChildProcessWithoutNullStreams): Promise<void> {
  return new Promise((resolveSpawn, rejectSpawn) => {
    child.once('spawn', resolveSpawn);
    child.once('error', rejectSpawn);
  });
}
