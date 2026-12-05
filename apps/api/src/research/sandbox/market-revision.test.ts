import { getDatabase as fixtureDatabase } from '#infra/database/prisma.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const fixture = vi.hoisted(() => ({ revision: 7, start: vi.fn() }));
vi.mock('#infra/database/prisma.js', async () => {
  const mocked = {
    prisma: { marketDataState: { findUnique: async () => ({ revision: fixture.revision }) } },
  };
  return {
    ...(await vi.importActual<typeof import('#infra/database/prisma.js')>(
      '#infra/database/prisma.js',
    )),
    ...mocked,
    getDatabase: () => mocked.prisma,
    getApplicationDatabase: () => mocked.prisma,
  };
});
vi.mock('#infra/coordination/market-access.js', () => ({
  withMarketAccess: async (operation: () => Promise<unknown>) => operation(),
}));
vi.mock('./research-sandbox.js', () => ({ ResearchSandbox: { start: fixture.start } }));
import { ResearchSandboxPool } from './research-sandbox-pool.js';

let pool: ResearchSandboxPool;
const sandboxes: {
  close: ReturnType<typeof vi.fn>;
  onClose: ReturnType<typeof vi.fn<(listener: () => void) => void>>;
  isClosed: boolean;
}[] = [];
beforeEach(() => {
  fixture.revision = 7;
  fixture.start.mockReset().mockImplementation(async () => {
    const sandbox = {
      close: vi.fn(),
      onClose: vi.fn<(listener: () => void) => void>(),
      isClosed: false,
    };
    sandboxes.push(sandbox);
    return sandbox;
  });
  pool = new ResearchSandboxPool();
});
afterEach(() => {
  pool.close('document');
  sandboxes.length = 0;
});

describe('Research market revision invalidation', () => {
  it('frees idle capacity on notification before another document requests a slot', async () => {
    const acquire = (id: string) => pool.withSandbox(id, async (sandbox) => sandbox);
    const ids = ['document', 'second', 'third', 'expired', 'new'];
    try {
      for (const id of ids.slice(0, 4)) {
        await acquire(id);
      }
      const sandbox = sandboxes[3];
      sandbox.isClosed = true;
      sandbox.onClose.mock.calls[0][0]();
      await acquire('new');

      expect(sandboxes[0].close).not.toHaveBeenCalled();
      expect(sandboxes[1].close).not.toHaveBeenCalled();
      expect(sandboxes[2].close).not.toHaveBeenCalled();
      expect(fixture.start).toHaveBeenCalledTimes(5);
    } finally {
      for (const id of ids) {
        pool.close(id);
      }
    }
  });

  it('reuses a same-revision session and replaces idle state after publication', async () => {
    const first = await pool.withSandbox('document', async (sandbox) => sandbox);
    expect(await pool.withSandbox('document', async (sandbox) => sandbox)).toBe(first);
    fixture.revision = 8;
    const second = await pool.withSandbox('document', async (sandbox) => sandbox);
    expect(second).not.toBe(first);
    expect(sandboxes[0].close).toHaveBeenCalledOnce();
    expect(fixture.start).toHaveBeenCalledTimes(2);
  });
});

vi.mock('#infra/database/market-database.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#infra/database/market-database.js')>()),
  getMarketDatabase: () => fixtureDatabase(),
}));
