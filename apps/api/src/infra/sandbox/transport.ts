import type { z } from 'zod';

/**
 * 约束公共沙盒传输帧的消息形状，供各语言实现复用。
 *
 * Define the frame shape shared by sandbox transport implementations.
 */
export interface SandboxFrame {
  type: string;
  [key: string]: unknown;
}

/**
 * 约束通信和清理能力；传输实现拥有底层资源，宿主决定关闭时机。
 *
 * Implementations own communication and cleanup; runtimes own their lifecycle.
 */
export interface SandboxTransport {
  send(frame: SandboxFrame): Promise<void>;
  readValidated<Frame>(schema: z.ZodType<Frame>, operation: string): Promise<Frame>;
  /**
   * 每次订阅在传输关闭时通知一次；关闭后订阅立即通知。
   *
   * Notify each subscription once on closure, immediately if already closed.
   */
  onClose(listener: () => void): void;
  close(): void;
  abort(error: Error): void;
  readonly isClosed: boolean;
}

/**
 * 使用传输的终止信号登记一次关闭回调，兼容晚到的订阅。
 *
 * Register a one-shot close listener, including after transport termination.
 */
export function onTransportClose(signal: AbortSignal, listener: () => void): void {
  if (signal.aborted) {
    listener();
    return;
  }

  signal.addEventListener('abort', () => listener(), { once: true });
}
