import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { classifyChangedPaths } from './plan-deployment.mjs';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(
  await readFile(resolve(scriptDirectory, '../../deploy/component-impact.json'), 'utf8'),
);

test('selects a single application', () => {
  assert.deepEqual(classifyChangedPaths(['apps/docs/src/App.tsx'], manifest), {
    api: false,
    web: false,
    docs: true,
    sandboxd: false,
    fullDeploy: false,
    installDependencies: false,
    reasons: ['docs'],
  });
});

test('unions independently changed applications', () => {
  assert.deepEqual(
    classifyChangedPaths(['apps/api/src/index.ts', 'apps/web/src/main.tsx'], manifest),
    {
      api: true,
      web: true,
      docs: false,
      sandboxd: false,
      fullDeploy: false,
      installDependencies: false,
      reasons: ['api', 'web'],
    },
  );
});

test('API command dispatch selects the API deployment path', () => {
  const result = classifyChangedPaths(['apps/api/scripts/command-entry.ts'], manifest);
  assert.equal(result.api, true);
  assert.equal(result.fullDeploy, false);
  assert.deepEqual(result.reasons, ['api']);
});

test('shared package and request-contract subpaths select every application', () => {
  for (const changedPath of [
    'packages/shared/src/index.ts',
    'packages/shared/src/api/strategy.ts',
  ]) {
    const result = classifyChangedPaths([changedPath], manifest);
    assert.equal(result.api, true);
    assert.equal(result.web, true);
    assert.equal(result.docs, true);
    assert.equal(result.sandboxd, true);
    assert.equal(result.fullDeploy, true);
  }
});

test('deployment infrastructure selects every application', () => {
  for (const changedPath of [
    '.dockerignore',
    'scripts/bootstrap.sh',
    'scripts/deploy/activate-ingestion.sh',
    'deploy/jixie-ingestion.timer',
    'scripts/sandbox/setup.ts',
    'scripts/e2e/run.mjs',
    'scripts/e2e/commands.mjs',
  ]) {
    const result = classifyChangedPaths([changedPath], manifest);
    assert.equal(result.fullDeploy, true);
    assert.deepEqual(
      [result.api, result.web, result.docs, result.sandboxd],
      [true, true, true, true],
    );
  }
});

test('deploys editor type inputs with the API and runtime version changes with both consumers', () => {
  for (const path of [
    'apps/api/research-types/wheels.lock.json',
    'apps/api/scripts/prepare-research-types.py',
  ]) {
    assert.deepEqual(classifyChangedPaths([path], manifest).reasons, ['api']);
  }
  const runtimeRequirements = 'apps/sandboxd/python/requirements-research-runtime.txt';
  assert.deepEqual(classifyChangedPaths([runtimeRequirements], manifest).reasons, [
    'api',
    'sandboxd',
  ]);
});

test('the common Python protocol entry selects the sandbox image', () => {
  assert.deepEqual(classifyChangedPaths(['apps/sandboxd/python/jixie_runner.py'], manifest), {
    api: false,
    web: false,
    docs: false,
    sandboxd: true,
    fullDeploy: false,
    installDependencies: false,
    reasons: ['sandboxd'],
  });
});

test('every packaged API Python source selects both API and the sandbox image', async () => {
  const dockerfile = await readFile(
    resolve(scriptDirectory, '../../apps/sandboxd/Dockerfile.python'),
    'utf8',
  );
  const apiSources = [...dockerfile.matchAll(/^COPY (apps\/api\/\S+\.py) /gm)].map(
    (match) => match[1],
  );
  for (const requiredEntry of [
    'apps/api/src/infra/sandbox/python/sdk_adapter.py',
    'apps/api/src/strategy/sdk/python.py',
    'apps/api/src/strategy/sandbox/python/strategy_runner.py',
    'apps/api/src/strategy/sandbox/python/strategy_adapter.py',
    'apps/api/src/factor/sdk/python.py',
    'apps/api/src/factor/sandbox/python/factor_runner.py',
    'apps/api/src/strategy/sdk/capabilities.py',
    'apps/api/src/factor/sdk/capabilities.py',
    'apps/api/src/factor/sandbox/python/factor_adapter.py',
    'apps/api/src/research/sdk/python/bindings.py',
    'apps/api/src/research/sdk/python/data.py',
    'apps/api/src/research/sdk/python/results.py',
    'apps/api/src/research/sdk/python/charts.py',
    'apps/api/src/research/sandbox/python/research_runner.py',
  ]) {
    assert.ok(apiSources.includes(requiredEntry), `missing Docker input: ${requiredEntry}`);
  }
  assert.equal(apiSources.includes('apps/api/src/research/sdk/python/valuation.py'), false);
  assert.equal(
    manifest.components.sandboxd.includes('apps/api/src/research/sdk/python/valuation.py'),
    false,
  );

  for (const changedPath of apiSources) {
    assert.deepEqual(classifyChangedPaths([changedPath], manifest), {
      api: true,
      web: false,
      docs: false,
      sandboxd: true,
      fullDeploy: false,
      installDependencies: false,
      reasons: ['api', 'sandboxd'],
    });
  }
});

test('business TypeScript SDK and host runtime changes still select only API', () => {
  for (const changedPath of [
    'apps/api/src/strategy/sdk/typescript.ts',
    'apps/api/src/strategy/sandbox/strategy-sandbox.ts',
    'apps/api/src/strategy/sandbox/strategy-bridge.ts',
    'apps/api/src/strategy/sandbox/typescript/entry.ts',
    'apps/api/src/strategy/sandbox/typescript/strategy-runner.ts',
    'apps/api/src/strategy/sandbox/typescript/strategy-adapter.ts',
    'apps/api/src/strategy/simulation/strategy-simulation.ts',
    'apps/api/src/backtesting/backtesting-engine.ts',
    'apps/api/src/backtesting/order-book.ts',
    'apps/api/src/backtesting/factors/factor-evaluator.ts',
    'apps/api/src/strategy/factors/strategy-factor.ts',
    'apps/api/src/strategy/simulation/factor-host.ts',
    'apps/api/src/strategy/backtests/compute.ts',
    'apps/api/src/strategy/scans/compute.ts',
    'apps/api/src/strategy/backtests/worker.ts',
    'apps/api/src/factor/sdk/typescript.ts',
    'apps/api/src/research/sandbox/research-sandbox.ts',
    'apps/api/src/research/sandbox/research-bridge.ts',
    'apps/api/src/research/sandbox/research-sandbox-pool.ts',
    'apps/api/src/infra/sandbox/typescript/typescript-transport.ts',
    'apps/api/src/factor/sandbox/factor-sandbox.ts',
    'apps/api/src/factor/sandbox/factor-bridge.ts',
    'apps/api/src/factor/sandbox/metadata.ts',
    'apps/api/src/factor/sandbox/typescript/entry.ts',
    'apps/api/src/factor/sandbox/typescript/factor-runner.ts',
    'apps/api/src/factor/analysis/evaluate.ts',
    'apps/api/src/factor/analysis/worker.ts',
    'apps/api/src/factor/observations/contract.ts',
    'apps/api/src/factor/observations/cross-sectional/series.ts',
    'apps/api/src/research/sandbox/host/dispatch.ts',
    'apps/api/src/research/outputs/read-artifact.ts',
    'apps/api/src/research/embedded/job-payload.ts',
  ]) {
    const result = classifyChangedPaths([changedPath], manifest);
    assert.equal(result.api, true);
    assert.equal(result.sandboxd, false);
    assert.equal(result.fullDeploy, false);
  }
});

test('documentation changes do not rebuild runtime applications', () => {
  assert.deepEqual(classifyChangedPaths(['docs/deployment.md', 'README.md'], manifest), {
    api: false,
    web: false,
    docs: false,
    sandboxd: false,
    fullDeploy: false,
    installDependencies: false,
    reasons: [],
  });
});

test('Python editor settings do not rebuild runtime applications', () => {
  assert.deepEqual(
    classifyChangedPaths(['.vscode/settings.json', 'pyrightconfig.json'], manifest),
    {
      api: false,
      web: false,
      docs: false,
      sandboxd: false,
      fullDeploy: false,
      installDependencies: false,
      reasons: [],
    },
  );
});

test('application package changes install dependencies', () => {
  const result = classifyChangedPaths(['apps/docs/package.json'], manifest);
  assert.equal(result.docs, true);
  assert.equal(result.installDependencies, true);
});

test('selects the Python sandbox daemon independently', () => {
  assert.deepEqual(classifyChangedPaths(['apps/sandboxd/src/index.ts'], manifest), {
    api: false,
    web: false,
    docs: false,
    sandboxd: true,
    fullDeploy: false,
    installDependencies: false,
    reasons: ['sandboxd'],
  });
});

test('unknown paths fail safe to a full deployment', () => {
  const result = classifyChangedPaths(['packages/new-runtime/src/index.ts'], manifest);
  assert.equal(result.fullDeploy, true);
  assert.match(result.reasons[0], /^unknown:/);
});

test('ingestion rebuild changes require the complete deployment path', () => {
  for (const filename of [
    'apps/api/src/ingestion/reset.ts',
    'scripts/bootstrap.sh',
    'apps/api/prisma/app/schema.prisma',
    'apps/api/prisma/market/migrations/example/migration.sql',
    'apps/api/scripts/initialize-market-storage.mjs',
    'apps/api/scripts/convert-market-storage.mjs',
    'apps/api/scripts/version-backup.mjs',
    'apps/api/scripts/restore-market-backup.mjs',
  ]) {
    const plan = classifyChangedPaths([filename], manifest);
    assert.equal(plan.fullDeploy, true);
    for (const component of manifest.allComponents) {
      assert.equal(plan[component], true);
    }
  }
});

test('ingestion data rebuild selects all deployment components', () => {
  assert.equal(
    classifyChangedPaths(['apps/api/src/ingestion/reset.ts'], manifest).fullDeploy,
    true,
  );
});
