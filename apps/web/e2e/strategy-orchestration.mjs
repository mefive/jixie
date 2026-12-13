import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE = process.env.E2E_BASE ?? 'http://localhost:5173';
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
let strategyId = null;

page.on('pageerror', (error) => pageErrors.push(error.message));

const fail = (message) => {
  throw new Error(message);
};

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  const loginStatus = await page.evaluate(async () => {
    const response = await fetch('/api/auth/dev/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'e2e@test.com' }),
    });
    return response.status;
  });
  if (loginStatus !== 200) {
    fail(`dev login failed with status ${loginStatus}`);
  }

  const seed = await page.evaluate(async () => {
    const code = [
      "let last = '';",
      'export default defineStrategy({',
      "  name: 'orchestration e2e',",
      "  watch: ['600519.SH'],",
      '  onBar(ctx) {',
      // Keep the first job active long enough to exercise the real duplicate-submission guard.
      '    if (!last) { const until = Date.now() + 2000; while (Date.now() < until) {} }',
      "    const period = ctx.period('monthly');",
      '    if (period !== last) {',
      '      last = period;',
      "      ctx.stock.orderAdjustedShares('600519.SH', 100);",
      '    }',
      '  },',
      '});',
    ].join('\n');
    const response = await fetch('/api/app/strategies', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        prompt: '每月定投贵州茅台的策略',
        start: '20240101',
        end: '20240331',
        initialCash: 1_000_000,
        code,
      }),
    });
    return { status: response.status, body: await response.json(), code };
  });
  if (seed.status !== 200 || !seed.body.id || !seed.body.name) {
    fail(`server-side strategy creation failed: ${JSON.stringify(seed)}`);
  }
  strategyId = seed.body.id;

  await page.goto(`${BASE}/strategy?id=${strategyId}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.jx-strategy-code .monaco-editor').waitFor({ timeout: 30_000 });
  await page.getByRole('button', { name: '运行回测' }).waitFor({ timeout: 15_000 });

  const writeRequests = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' || request.method() === 'PATCH') {
      writeRequests.push(new URL(request.url()).pathname);
    }
  });

  const backtestResponsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new RegExp('^/api/app/strategies/[^/]+/backtests$').test(new URL(response.url()).pathname),
  );
  await page.getByRole('button', { name: '运行回测' }).click();
  const backtestResponse = await backtestResponsePromise;
  if (backtestResponse.status() !== 200) {
    fail(
      `backtest submission failed: ${backtestResponse.status()} ${await backtestResponse.text()}`,
    );
  }
  const backtestReference = await backtestResponse.json();
  if (!backtestReference.jobId || !backtestReference.reportId) {
    fail(`invalid backtest submission: ${JSON.stringify(backtestReference)}`);
  }

  const duplicate = await page.evaluate(async (id) => {
    const saved = await (await fetch(`/api/app/strategies/${id}`)).json();
    const response = await fetch(`/api/app/strategies/${id}/backtests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(saved.config),
    });
    return { status: response.status, body: await response.json() };
  }, strategyId);
  if (duplicate.status !== 409 || duplicate.body?.error?.code !== 'CONFLICT') {
    fail(`concurrent backtest was not rejected: ${JSON.stringify(duplicate)}`);
  }

  await page.locator('.jx-strategy-metricValue').first().waitFor({ timeout: 120_000 });
  const saved = await page.evaluate(
    async (id) => await (await fetch(`/api/app/strategies/${id}`)).json(),
    strategyId,
  );
  if (!saved.lastResult || saved.config.code !== seed.code || !saved.name) {
    fail(`committed strategy/result mismatch: ${JSON.stringify(saved)}`);
  }

  // 成功回测后仍无部署入口；已登录访问退役 API 也必须返回 404。
  // Successful backtests expose no deployment controls; retired APIs return 404 after login too.
  assert.equal(await page.locator('.jx-topnav a[href="/signals"]').count(), 0);
  assert.equal(await page.locator('.jx-topnav a[href="/library"]').count(), 0);
  assert.equal(await page.getByRole('button', { name: '部署上线', exact: true }).count(), 0);
  for (const [path, method] of [
    ['/deployments', 'GET'],
    ['/deployments', 'POST'],
    ['/deployments/missing/runs', 'POST'],
    ['/deployments/missing/pause', 'POST'],
    ['/deployments/latest-runs', 'GET'],
    ['/run-jobs/missing', 'GET'],
    ['/executions/missing', 'PATCH'],
  ]) {
    const response = await context.request.fetch(`${BASE}/api/app/signals${path}`, {
      method,
      data: method === 'GET' ? undefined : {},
    });
    assert.equal(response.status(), 404, `retired API ${method} ${path}`);
  }

  // 公开目录、跨用户复制和可见范围写入口均已退役。
  // Public discovery, cross-user copying and visibility mutations are retired.
  for (const [path, method] of [
    ['/api/app/library', 'GET'],
    [`/api/app/library/strategies/${strategyId}/copy`, 'POST'],
    [`/api/app/strategies/${strategyId}/visibility`, 'PATCH'],
    ['/api/app/factors/missing/visibility', 'PATCH'],
    ['/api/app/factors/composites/missing/visibility', 'PATCH'],
  ]) {
    const response = await context.request.fetch(`${BASE}${path}`, {
      method,
      data: method === 'GET' ? undefined : { visibility: 'public' },
    });
    assert.equal(response.status(), 404, `retired API ${method} ${path}`);
  }

  // Reproduce completion between active lookup and the first poll without relying on worker timing.
  await page.route(
    `**/api/app/strategies/${strategyId}/backtest-jobs/active`,
    (route) => route.fulfill({ json: backtestReference }),
    { times: 1 },
  );
  const resumedJobPromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname ===
        `/api/app/strategies/backtest-jobs/${backtestReference.jobId}` &&
      new URL(response.url()).searchParams.get('since') === '0',
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  const resumedJob = await resumedJobPromise;
  if (resumedJob.status() !== 200 || (await resumedJob.json()).status !== 'done') {
    fail('refresh did not reconnect to the backtest job by jobId');
  }
  await page.locator('.jx-strategy-metricValue').first().waitFor({ timeout: 30_000 });

  if (writeRequests.includes('/api/app/strategies/name-suggestions')) {
    fail(`Strategy called the deprecated naming route: ${JSON.stringify(writeRequests)}`);
  }
  if (writeRequests.includes(`/api/app/strategies/${strategyId}`)) {
    fail(`Strategy issued a pre-run strategy update: ${JSON.stringify(writeRequests)}`);
  }
  if (pageErrors.length > 0) {
    fail(`page errors: ${JSON.stringify(pageErrors)}`);
  }

  await page.locator('.jx-strategy-overview').waitFor();
  await page.getByTestId('workbench-toggle-code').click();
  await page.locator('.jx-strategy-code .monaco-editor').waitFor({ timeout: 30_000 });
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: new URL('../acceptance/job-system-backtest.png', import.meta.url).pathname,
    fullPage: true,
  });

  const analysis = saved.lastResult.allocationAnalysis;
  assert.equal(analysis.scope, 'cash_account');
  assert.equal(analysis.reconciliation.reconciled, true);
  assert.deepEqual(analysis.nav, saved.lastResult.nav);
  assert.ok(analysis.assets.length > 0);
  assert.ok(analysis.assets.every((asset) => asset.assetClass === 'other'));
  assert.equal(analysis.correlations, undefined);
  const allocationPanel = page.getByTestId('allocation-analysis');
  await allocationPanel.getByText('已与现金账户权益对账', { exact: true }).waitFor();
  await allocationPanel.getByText(/未分类持仓计入/).waitFor();
  await allocationPanel.screenshot({
    path: new URL('../acceptance/allocation-cash-account-zh.png', import.meta.url).pathname,
  });
  await page.getByText('EN', { exact: true }).click();
  await allocationPanel.getByText('Reconciled to cash-account equity', { exact: true }).waitFor();
  await allocationPanel
    .getByText('Scope: stock / ETF cash account, including uninvested cash.', { exact: true })
    .waitFor();
  assert.equal(await allocationPanel.getByText(/Monthly macro analysis/).count(), 0);
  await allocationPanel.screenshot({
    path: new URL('../acceptance/allocation-cash-account-en.png', import.meta.url).pathname,
  });

  // Replay a historical report shape at the HTTP boundary without changing persisted results.
  await page.route(
    `**/api/app/strategies/backtest-reports/${backtestReference.reportId}`,
    async (route) => {
      const response = await route.fetch();
      const report = await response.json();
      delete report.result.allocationAnalysis.scope;
      delete report.result.allocationAnalysis.nav;
      await route.fulfill({ json: report });
    },
  );
  await page.goto(`${BASE}/strategy?id=${strategyId}&report=${backtestReference.reportId}`, {
    waitUntil: 'domcontentloaded',
  });
  await allocationPanel.getByText('Reconciled to portfolio equity', { exact: true }).waitFor();
  await allocationPanel.getByText(/Historical report: preserves/).waitFor();
  assert.equal(
    await allocationPanel.getByText(/Monthly macro analysis uses the same account NAV/).count(),
    0,
  );
  await allocationPanel.screenshot({
    path: new URL('../acceptance/allocation-legacy-en.png', import.meta.url).pathname,
  });
  assert.deepEqual(pageErrors, []);

  console.log(
    `[strategy-orchestration] PASS id=${strategyId} name=${JSON.stringify(saved.name)} trades=${saved.lastResult.trades}`,
  );
} finally {
  if (strategyId) {
    await page
      .evaluate(async (id) => {
        await fetch(`/api/app/strategies/${id}`, { method: 'DELETE' });
      }, strategyId)
      .catch(() => {});
  }
  await browser.close();
}
