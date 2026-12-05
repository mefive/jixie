import { withMarketFixture } from '../../../tests/market-scope-fixture.js';
import * as databaseScope from '#infra/database/prisma.js';
import { type Prisma } from '#infra/database/prisma.js';
import { researchSandboxPool } from './research-sandbox-pool.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PythonSession } from '#infra/sandbox/python/python-session.js';
import { prepareResearchCellChangeProposal } from '../proposals/cell-changes.js';
import { ResearchSandbox } from './research-sandbox.js';

const documentId = 'runtime-lifecycle';
const executed = { type: 'research_executed', outputs: [], definitions: [], references: [] };
function fixture() {
  const session = {
    send: vi.fn().mockResolvedValue(undefined),
    readValidated: vi
      .fn()
      .mockResolvedValueOnce({ type: 'research_ready', environment: {}, capabilities: [] })
      .mockResolvedValue(executed),
    onClose: vi.fn<(listener: () => void) => void>(),
    isClosed: false,
    close: vi.fn(),
    abort: vi.fn(),
  };
  vi.mocked(PythonSession.connect).mockResolvedValue(session as unknown as PythonSession);
  return session;
}
const cell = { id: 'cell', source: '1' };
beforeEach(() => {
  vi.spyOn(PythonSession, 'connect');
});

afterEach(() => {
  researchSandboxPool.close(documentId);
  vi.restoreAllMocks();
});

describe('Research pool and instance ownership', () => {
  it('does not connect when startup is already cancelled', async () => {
    return withMarketFixture(testDatabase, async () => {
      const session = fixture();
      const error = new Error('cancelled before startup');

      await expect(
        ResearchSandbox.start({ documentId, signal: AbortSignal.abort(error) }),
      ).rejects.toBe(error);
      expect(PythonSession.connect).not.toHaveBeenCalled();
      expect(session.send).not.toHaveBeenCalled();
    });
  });

  it('aborts a connection acquired after startup cancellation without sending the handshake', async () => {
    return withMarketFixture(testDatabase, async () => {
      const session = fixture();
      const controller = new AbortController();
      let complete!: (session: PythonSession) => void;
      vi.mocked(PythonSession.connect).mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            complete = resolve;
          }),
      );
      const startup = ResearchSandbox.start({ documentId, signal: controller.signal });
      const error = new Error('cancelled during connection');
      controller.abort(error);
      complete(session as unknown as PythonSession);

      await expect(startup).rejects.toBe(error);
      expect(PythonSession.connect).toHaveBeenCalledExactlyOnceWith(controller.signal);
      expect(session.abort).toHaveBeenCalledExactlyOnceWith(new Error('Research startup aborted'));
      expect(session.close).not.toHaveBeenCalled();
      expect(session.send).not.toHaveBeenCalled();
    });
  });

  it('rejects a cancelled handshake without publishing a ready instance', async () => {
    return withMarketFixture(testDatabase, async () => {
      const session = fixture();
      const controller = new AbortController();
      const error = new Error('cancelled during handshake');
      session.readValidated.mockReset().mockImplementationOnce(async () => {
        controller.abort(error);

        return { type: 'research_ready', environment: {}, capabilities: [] };
      });

      await expect(ResearchSandbox.start({ documentId, signal: controller.signal })).rejects.toBe(
        error,
      );
      expect(session.abort).toHaveBeenCalledExactlyOnceWith(new Error('Research startup aborted'));
      expect(session.close).not.toHaveBeenCalled();
      expect(session.send).toHaveBeenCalledExactlyOnceWith({
        type: 'research_start',
        runtime_version: 'research-py-v1',
        request_capabilities: ['explicit_parameters'],
      });
    });
  });

  it('does not create a runtime when resetting an unused document', async () => {
    return withMarketFixture(testDatabase, async () => {
      const session = fixture();
      await researchSandboxPool.reset(documentId);
      expect(PythonSession.connect).not.toHaveBeenCalled();
      expect(session.send).not.toHaveBeenCalled();
    });
  });

  it('recovers an expired analysis-only session on the first subsequent proposal', async () => {
    const document = {
      id: documentId,
      updatedAt: new Date(),
      contentRevision: 1,
      cells: [
        {
          ...cell,
          kind: 'python',
          position: 0,
          revision: 1,
          definitions: [],
          lastExecutedRevision: null,
        },
      ],
    };
    vi.spyOn(databaseScope, 'getApplicationDatabase').mockReturnValue({
      researchDocument: { findFirst: async () => document },
    } as unknown as ReturnType<typeof databaseScope.getApplicationDatabase>);
    await withMarketFixture(testDatabase, async () => {
      const analyze = () =>
        prepareResearchCellChangeProposal('owner', documentId, {
          title: 'Update',
          summary: 'Update source',
          operations: [
            { kind: 'update', cellId: cell.id, expectedRevision: 1, source: 'value = 2' },
          ],
        });
      const analysis = {
        type: 'research_analyzed',
        cells: [
          {
            cell_id: cell.id,
            definitions: ['value'],
            references: [],
            imports: [],
            series_requests: [],
            equity_requests: [],
          },
        ],
      };
      const original = fixture();
      original.readValidated.mockResolvedValue(analysis);
      await analyze();
      const [notifyClosed] = original.onClose.mock.calls[0];
      original.isClosed = true;
      notifyClosed();
      await researchSandboxPool.reset(documentId);
      expect(PythonSession.connect).toHaveBeenCalledTimes(1);

      const replacement = fixture();
      replacement.readValidated.mockResolvedValue(analysis);
      expect((await analyze()).status).toBe('pending');
      notifyClosed();
      await analyze();

      expect(PythonSession.connect).toHaveBeenCalledTimes(2);
      expect(original.send.mock.calls.map(([frame]) => frame.type)).toEqual([
        'research_start',
        'research_analyze',
      ]);
      expect(replacement.send.mock.calls.map(([frame]) => frame.type)).toEqual([
        'research_start',
        'research_analyze',
        'research_analyze',
      ]);
    });
  });

  it('keeps queued work ordered on one replacement without replaying the interrupted execution', async () => {
    await withMarketFixture(testDatabase, async () => {
      const original = fixture();
      let reading!: () => void;
      let disconnect!: (error: Error) => void;
      const started = new Promise<void>((resolve) => {
        reading = resolve;
      });
      original.readValidated.mockImplementationOnce(() => {
        reading();
        return new Promise((_resolve, reject) => {
          disconnect = reject;
        });
      });
      const run = (id: string) =>
        researchSandboxPool.withSandbox(documentId, (sandbox) =>
          sandbox.execute({ cell: { id, source: '1' } }),
        );
      const first = expect(run('first')).rejects.toThrow('peer disconnected');
      await started;
      const second = run('second');
      const third = run('third');
      const replacement = fixture();
      original.isClosed = true;
      original.onClose.mock.calls[0][0]();
      disconnect(new Error('peer disconnected'));
      await Promise.all([first, second, third]);

      expect(
        original.send.mock.calls.filter(([frame]) => frame.type === 'research_execute'),
      ).toHaveLength(1);
      expect(
        replacement.send.mock.calls
          .filter(([frame]) => frame.type === 'research_execute')
          .map(([frame]) => frame.cell_id),
      ).toEqual(['second', 'third']);
      expect(PythonSession.connect).toHaveBeenCalledTimes(2);
    });
  });

  it('discards a late startup and queued work after the document closes', async () => {
    await withMarketFixture(testDatabase, async () => {
      const session = fixture();
      let reading!: () => void;
      let finish!: (frame: unknown) => void;
      const started = new Promise<void>((resolve) => {
        reading = resolve;
      });
      session.readValidated.mockReset().mockImplementationOnce(() => {
        reading();
        return new Promise((resolve) => {
          finish = resolve;
        });
      });

      const operation = vi.fn();
      const active = expect(
        researchSandboxPool.withSandbox(documentId, operation),
      ).rejects.toThrow();
      await started;
      const queued = expect(
        researchSandboxPool.withSandbox(documentId, operation),
      ).rejects.toThrow();
      researchSandboxPool.close(documentId);
      finish({ type: 'research_ready', environment: {} });
      await Promise.all([active, queued]);
      expect(operation).not.toHaveBeenCalled();
      expect(session.abort).toHaveBeenCalledOnce();
      expect(PythonSession.connect).toHaveBeenCalledOnce();
    });
  });

  it('retains the instance for Python errors but replaces it for protocol errors', async () => {
    return withMarketFixture(testDatabase, async () => {
      const session = fixture();
      session.readValidated.mockResolvedValueOnce({
        type: 'research_error',
        message: 'user failure',
        definitions: [],
        references: [],
      });
      await expect(
        researchSandboxPool.withSandbox(documentId, (sandbox) => sandbox.execute({ cell: cell })),
      ).rejects.toThrow('user failure');
      await researchSandboxPool.withSandbox(documentId, (sandbox) =>
        sandbox.execute({ cell: cell }),
      );
      expect(PythonSession.connect).toHaveBeenCalledOnce();
      session.readValidated.mockRejectedValueOnce(new Error('invalid protocol'));
      await expect(
        researchSandboxPool.withSandbox(documentId, (sandbox) => sandbox.execute({ cell: cell })),
      ).rejects.toThrow('invalid protocol');
      expect(session.close).toHaveBeenCalledOnce();
      fixture();
      await researchSandboxPool.withSandbox(documentId, (sandbox) =>
        sandbox.execute({ cell: cell }),
      );
    });
  });

  it('does not reuse an instance closed by the log transfer limit', async () => {
    return withMarketFixture(testDatabase, async () => {
      const session = fixture();
      session.readValidated.mockResolvedValueOnce({
        type: 'log',
        text: 'x'.repeat(8 * 1024 * 1024),
        level: 'info',
      });
      await expect(
        researchSandboxPool.withSandbox(documentId, (sandbox) => sandbox.execute({ cell: cell })),
      ).rejects.toThrow('log output');
      expect(session.close).toHaveBeenCalledOnce();
      const replacement = fixture();
      await researchSandboxPool.withSandbox(documentId, (sandbox) =>
        sandbox.execute({ cell: cell }),
      );
      expect(replacement.send).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'research_start' }),
      );
    });
  });

  it('queues operations behind the active cell without adding a second runtime queue', async () => {
    return withMarketFixture(testDatabase, async () => {
      const session = fixture();
      let complete!: (value: typeof executed) => void;
      let entered!: () => void;
      const reading = new Promise<void>((resolve) => {
        entered = resolve;
      });
      session.readValidated.mockImplementationOnce(() => {
        entered();
        return new Promise((resolve) => {
          complete = resolve;
        });
      });
      const first = researchSandboxPool.withSandbox(documentId, (sandbox) =>
        sandbox.execute({ cell: { ...cell, id: 'first' } }),
      );
      await reading;
      const second = researchSandboxPool.withSandbox(documentId, (sandbox) =>
        sandbox.execute({ cell: { ...cell, id: 'second' } }),
      );
      expect(
        session.send.mock.calls.filter(([frame]) => frame.type === 'research_execute'),
      ).toHaveLength(1);
      complete(executed);
      await Promise.all([first, second]);
      expect(PythonSession.connect).toHaveBeenCalledOnce();
      expect(
        session.send.mock.calls
          .filter(([frame]) => frame.type === 'research_execute')
          .map(([frame]) => frame.cell_id),
      ).toEqual(['first', 'second']);
    });
  });

  it('cancels queued work, drains pending operations and permits a fresh instance', async () => {
    return withMarketFixture(testDatabase, async () => {
      const session = fixture();
      let entered!: () => void;
      let rejectRead!: (error: Error) => void;
      const reading = new Promise<void>((resolve) => {
        entered = resolve;
      });
      session.readValidated.mockImplementationOnce(() => {
        entered();
        return new Promise((_resolve, reject) => {
          rejectRead = reject;
        });
      });
      session.abort.mockImplementation((error: Error) => rejectRead(error));
      const first = researchSandboxPool.withSandbox(documentId, (sandbox) =>
        sandbox.execute({ cell: cell }),
      );
      const firstFailure = expect(first).rejects.toThrow('aborted');
      await reading;
      const controller = new AbortController();
      let listening!: () => void;
      const listenerInstalled = new Promise<void>((resolve) => {
        listening = resolve;
      });
      const addListener = controller.signal.addEventListener.bind(controller.signal);
      vi.spyOn(controller.signal, 'addEventListener').mockImplementation((...args) => {
        addListener(...args);
        listening();
      });
      const second = researchSandboxPool.withSandbox(
        documentId,
        (sandbox) =>
          sandbox.execute({ cell: { ...cell, id: 'queued' } }, { signal: controller.signal }),
        { signal: controller.signal },
      );
      const secondFailure = expect(second).rejects.toThrow();
      // Wait for the queued operation to install its abort listener.
      await listenerInstalled;
      controller.abort();
      await Promise.all([firstFailure, secondFailure]);
      expect(session.send.mock.calls.some(([frame]) => frame.cell_id === 'queued')).toBe(false);
      const replacement = fixture();
      await researchSandboxPool.withSandbox(documentId, (sandbox) =>
        sandbox.execute({ cell: cell }),
      );
      expect(replacement.close).not.toHaveBeenCalled();
    });
  });
});

const testDatabase = { marketDataState: { findUnique: async () => null } } as unknown as Prisma;
