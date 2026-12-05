import { boundMarketVersionId } from '#infra/database/market-database.js';
import { marketRevision } from '#market/synchronization/readiness.js';
import { withMarketAccess } from '#infra/coordination/market-access.js';
import { ResearchPythonExecutionError, ResearchPythonInterruptionError } from '../errors.js';
import { ResearchSandbox } from './research-sandbox.js';

const MAX_LIVE_RESEARCH_SESSIONS = 4;

interface ResearchSandboxEntry {
  sandbox: ResearchSandbox;
  dataRevision: number;
  marketVersionId?: string;
}

/**
 * 文档队列可跨沙箱重建继续使用，显式关闭时整条队列失效。
 *
 * The document queue survives runtime loss and is invalidated on explicit closure.
 */
interface DocumentSession {
  entry?: ResearchSandboxEntry;
  controller: AbortController;
  queue: Promise<void>;
  pendingOperations: number;
  touchedAt: number;
}

export class ResearchSandboxPool {
  private readonly documents = new Map<string, DocumentSession>();
  private entryAcquisitionQueue: Promise<void> = Promise.resolve();

  async withSandbox<Result>(
    documentId: string,
    operation: (sandbox: ResearchSandbox) => Promise<Result>,
    options: { signal?: AbortSignal } = {},
  ): Promise<Result> {
    options.signal?.throwIfAborted();

    const document = this.documentSession(documentId);

    return this.enqueue(
      documentId,
      document,
      () =>
        withMarketAccess(async () => {
          // 仅在交给业务前替换关闭实例，已开始的操作只调用一次。
          // Replace a closed instance only before dispatch. Invoke the operation once.
          let sandbox: ResearchSandbox;
          do {
            document.controller.signal.throwIfAborted();
            sandbox = await this.acquire(documentId, document);
            document.controller.signal.throwIfAborted();
          } while (sandbox.isClosed);

          return this.use(document, sandbox, operation);
        }),
      options.signal,
    );
  }

  private documentSession(documentId: string): DocumentSession {
    const existing = this.documents.get(documentId);
    if (existing) {
      return existing;
    }

    const document: DocumentSession = {
      controller: new AbortController(),
      queue: Promise.resolve(),
      pendingOperations: 0,
      touchedAt: Date.now(),
    };
    this.documents.set(documentId, document);

    return document;
  }

  private acquire(documentId: string, document: DocumentSession): Promise<ResearchSandbox> {
    const acquisition = this.entryAcquisitionQueue.then(() =>
      this.getOrCreate(documentId, document),
    );
    this.entryAcquisitionQueue = acquisition.then(
      () => undefined,
      () => undefined,
    );

    return acquisition;
  }

  private async use<Result>(
    document: DocumentSession,
    sandbox: ResearchSandbox,
    operation: (sandbox: ResearchSandbox) => Promise<Result>,
  ): Promise<Result> {
    try {
      return await operation(sandbox);
    } catch (error) {
      if (
        document.entry?.sandbox === sandbox &&
        (sandbox.isClosed ||
          (!(error instanceof ResearchPythonExecutionError) &&
            !(error instanceof ResearchPythonInterruptionError)))
      ) {
        document.entry = undefined;
        sandbox.close();
      }
      throw error;
    }
  }

  interrupt(documentId: string): string | null {
    const sandbox = this.documents.get(documentId)?.entry?.sandbox;
    const cellId = sandbox?.activeCellId;
    if (!sandbox || !cellId) {
      return null;
    }
    sandbox.interrupt();
    this.close(documentId);
    return cellId;
  }

  activeCellId(documentId: string): string | null {
    return this.documents.get(documentId)?.entry?.sandbox.activeCellId ?? null;
  }

  async reset(documentId: string): Promise<void> {
    const document = this.documents.get(documentId);
    if (!document) {
      return;
    }
    await this.enqueue(documentId, document, async () => {
      const sandbox = document.entry?.sandbox;
      if (sandbox && !sandbox.isClosed) {
        await this.use(document, sandbox, (current) => current.reset());
      }
    });
  }

  close(documentId: string): void {
    const document = this.documents.get(documentId);
    if (!document) {
      return;
    }

    this.documents.delete(documentId);
    document.controller.abort(new Error('Research execution aborted'));
    document.entry?.sandbox.close();
  }

  private async enqueue<Result>(
    documentId: string,
    document: DocumentSession,
    operation: () => Promise<Result>,
    signal?: AbortSignal,
  ): Promise<Result> {
    const abort = () => {
      if (this.documents.get(documentId) === document) {
        document.entry?.sandbox.abort(new Error('Research execution aborted'));
        this.close(documentId);
      }
    };
    signal?.addEventListener('abort', abort, { once: true });
    document.pendingOperations += 1;
    const result = document.queue.then(() => {
      document.controller.signal.throwIfAborted();
      return operation();
    });
    document.queue = result.then(
      () => undefined,
      () => undefined,
    );

    try {
      return await result;
    } finally {
      signal?.removeEventListener('abort', abort);
      document.pendingOperations -= 1;
      document.touchedAt = Date.now();
      this.releaseEmptyDocument(documentId, document);
    }
  }

  private releaseEmptyDocument(documentId: string, document: DocumentSession): void {
    if (
      !document.entry &&
      !document.pendingOperations &&
      this.documents.get(documentId) === document
    ) {
      this.documents.delete(documentId);
    }
  }

  private async getOrCreate(
    documentId: string,
    document: DocumentSession,
  ): Promise<ResearchSandbox> {
    const signal = document.controller.signal;
    signal.throwIfAborted();
    const dataRevision = await marketRevision();
    signal.throwIfAborted();
    const marketVersionId = boundMarketVersionId();
    const existing = document.entry;
    if (
      existing &&
      !existing.sandbox.isClosed &&
      existing.dataRevision === dataRevision &&
      existing.marketVersionId === marketVersionId
    ) {
      return existing.sandbox;
    }
    if (existing) {
      document.entry = undefined;
      existing.sandbox.close();
    }

    const live = [...this.documents.entries()].filter(([, session]) => session.entry);
    if (live.length >= MAX_LIVE_RESEARCH_SESSIONS) {
      const oldest = live
        .filter(([, session]) => !session.pendingOperations)
        .sort(([, left], [, right]) => left.touchedAt - right.touchedAt)[0];
      if (!oldest) {
        throw new Error(
          `Python sandbox is busy (${live.length}/${MAX_LIVE_RESEARCH_SESSIONS} Research sessions)`,
        );
      }
      this.close(oldest[0]);
    }

    const sandbox = await ResearchSandbox.start({ documentId, signal });
    if (signal.aborted || sandbox.isClosed) {
      sandbox.close();
      signal.throwIfAborted();
      throw new Error('Research sandbox closed during startup');
    }

    document.entry = { sandbox, dataRevision, marketVersionId };

    // 旧连接的结束通知可能晚于替代实例的登记。
    // An old connection may report closure after its replacement is registered.
    sandbox.onClose(() => {
      if (document.entry?.sandbox === sandbox) {
        document.entry = undefined;
        this.releaseEmptyDocument(documentId, document);
      }
    });

    return sandbox;
  }
}

export const researchSandboxPool = new ResearchSandboxPool();
