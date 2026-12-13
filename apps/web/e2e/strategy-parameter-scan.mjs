import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.E2E_BASE ?? 'http://localhost:5173';
const SHOTS = new URL('../acceptance/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
let strategyId = null;

page.on('pageerror', (error) => pageErrors.push(error.message));

// Fast fixtures can finish between polls, so wait for the durable result instead of a transient spinner.
async function submitAndWaitForScan() {
  const submitted = page
    .waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/app/strategies/${strategyId}/scans`,
      { timeout: 15_000 },
    )
    .then(async (response) => {
      const reference = await response.json();
      if (!response.ok() || !reference.reportId) {
        throw new Error(`scan submission failed: ${JSON.stringify(reference)}`);
      }
      return reference;
    });
  const completed = page.waitForResponse(
    async (response) => {
      if (
        response.request().method() !== 'GET' ||
        !/\/api\/app\/strategies\/scan-reports\/[^/]+$/.test(new URL(response.url()).pathname)
      ) {
        return false;
      }
      const reference = await submitted;
      if (
        new URL(response.url()).pathname !==
        `/api/app/strategies/scan-reports/${reference.reportId}`
      ) {
        return false;
      }
      const report = await response.json();
      return ['done', 'error', 'stale'].includes(report.status);
    },
    { timeout: 120_000 },
  );
  await page.getByRole('button', { name: '开始扫描' }).click();
  await submitted;
  const report = await (await completed).json();
  if (report.status !== 'done') {
    throw new Error(`scan failed: ${JSON.stringify(report)}`);
  }
  await page.getByRole('tab', { name: '参数扫描' }).click();
}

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
    throw new Error(`dev login failed: ${loginStatus}`);
  }

  const seeded = await page.evaluate(async () => {
    const code = [
      "let last = '';",
      'export default defineStrategy({',
      "  name: 'Parameter scan E2E',",
      "  params: { lookback: 3, shares: 100, sizing: 'equal' },",
      "  watch: ['510300.SH'],",
      '  onBar(ctx) {',
      "    const period = ctx.period('monthly');",
      '    const history = ctx.history("510300.SH", "close", ctx.params.lookback);',
      '    if (period !== last && history.length === ctx.params.lookback) {',
      '      last = period;',
      "      if (ctx.params.sizing === 'equal') ctx.stock.setTargetWeight('510300.SH', 1);",
      "      else if (ctx.params.sizing === 'atr') ctx.stock.orderAdjustedShares('510300.SH', ctx.stock.atrAdjustedShares('510300.SH', 0.01, 2));",
      "      else ctx.stock.orderAdjustedShares('510300.SH', ctx.params.shares);",
      '    }',
      '  },',
      '});',
    ].join('\n');
    const response = await fetch('/api/app/strategies', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: '参数扫描验收',
        start: '20240101',
        end: '20240331',
        initialCash: 1_000_000,
        cost: { slippageBps: 2, impactCoef: 0.1 },
        code,
      }),
    });
    return { status: response.status, body: await response.json() };
  });
  if (seeded.status !== 200 || !seeded.body.id) {
    throw new Error(`strategy seed failed: ${JSON.stringify(seeded)}`);
  }
  strategyId = seeded.body.id;

  await page.goto(`${BASE}/strategy?id=${strategyId}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.jx-strategy-code .monaco-editor').waitFor({ timeout: 30_000 });
  const runAction = page.getByRole('button', { name: '运行回测' });
  const scanAction = page.getByRole('button', { name: '参数扫描' }).first();
  const editAction = page.getByRole('button', { name: '回测设置' });
  for (const [label, action] of [
    ['运行回测', runAction],
    ['参数扫描', scanAction],
    ['回测设置', editAction],
  ]) {
    if ((await action.innerText()).trim() !== label) {
      throw new Error(`Visible action label does not match ${label}`);
    }
  }

  await scanAction.hover();
  await page.getByRole('tooltip').filter({ hasText: '参数扫描' }).waitFor();
  await scanAction.click();
  await page.getByRole('dialog', { name: '参数扫描' }).waitFor();
  await page.locator('.jx-parameterScan-dimension .ant-input').first().waitFor({
    timeout: 15_000,
  });
  await page.locator('.jx-parameterScan-dimension .ant-input').first().fill('2, 3');
  await page.getByRole('checkbox', { name: '扫描第二个参数' }).check();
  await page.locator('.jx-parameterScan-dimension .ant-input').nth(1).fill('100, 200');
  const submissionPromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === `/api/app/strategies/${strategyId}/scans`,
  );
  await page.getByRole('button', { name: '开始扫描' }).click();
  const submission = await submissionPromise;
  const scanReference = await submission.json();
  if (submission.status() !== 200 || !scanReference.jobId || !scanReference.reportId) {
    throw new Error(`invalid scan submission: ${JSON.stringify(scanReference)}`);
  }

  await page.getByRole('tab', { name: '参数扫描' }).click();
  await Promise.race([
    page.locator('.jx-parameterScan-chart canvas').first().waitFor({ timeout: 120_000 }),
    page.locator('.jx-parameterScan-error').waitFor({ timeout: 120_000 }),
  ]);
  const scanError = (await page.locator('.jx-parameterScan-error').isVisible())
    ? await page.locator('.jx-parameterScan-error').textContent()
    : null;
  if (scanError) {
    throw new Error(`parameter scan failed: ${scanError}`);
  }
  await page.getByRole('tab', { name: '参数扫描' }).click();
  await page.locator('.jx-parameterScan-table .ant-table-row[data-row-key]').first().waitFor();
  const rowCount = await page
    .locator('.jx-parameterScan-table .ant-table-row[data-row-key]')
    .count();
  if (rowCount !== 4) {
    throw new Error(`expected four scan cells, got ${rowCount}`);
  }

  const persisted = await page.evaluate(async (id) => {
    const strategy = await (await fetch(`/api/app/strategies/${id}`)).json();
    const reports = await (await fetch(`/api/app/strategies/${id}/scan-reports`)).json();
    const detail = await (await fetch(`/api/app/strategies/scan-reports/${reports[0].id}`)).json();
    return { strategy, reports, detail };
  }, strategyId);
  if (persisted.strategy.lastResult != null) {
    throw new Error('parameter scan overwrote Strategy.lastResult');
  }
  if ('code' in persisted.detail.settings || 'codeHash' in persisted.detail) {
    throw new Error('Scan retained source snapshot fields.');
  }
  if (persisted.detail.status !== 'done' || persisted.detail.payload?.cells?.length !== 4) {
    throw new Error(`invalid persisted scan: ${JSON.stringify(persisted.detail)}`);
  }

  if (process.env.HELP_CAPTURE_STRATEGY_RESULTS === '1') {
    for (const locale of ['zh', 'en']) {
      await page.evaluate((language) => localStorage.setItem('jx-locale', language), locale);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page
        .getByRole('tab', { name: locale === 'zh' ? '参数扫描' : 'Parameter scan', exact: true })
        .click();
      await page.locator('.jx-parameterScan-meta').last().waitFor();
      await captureScanControls(locale);
    }
    await page.evaluate(() => localStorage.setItem('jx-locale', 'zh'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: '参数扫描', exact: true }).click();
    await page.locator('.jx-parameterScan-chart canvas').first().waitFor();
  }

  // Reproduce completion between active lookup and the first poll without relying on worker timing.
  const activePath = `/api/app/strategies/${strategyId}/scan-jobs/active`;
  await page.route(`**${activePath}`, (route) => route.fulfill({ json: scanReference }), {
    times: 1,
  });
  const resumedJobPromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/app/strategies/scan-jobs/${scanReference.jobId}` &&
      new URL(response.url()).searchParams.get('since') === '0',
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  const resumedJob = await resumedJobPromise;
  if (resumedJob.status() !== 200 || (await resumedJob.json()).status !== 'done') {
    throw new Error('refresh did not reconnect to the scan job by jobId');
  }
  await page.getByRole('tab', { name: '参数扫描' }).click();
  await page.locator('.jx-parameterScan-chart canvas').first().waitFor({ timeout: 30_000 });
  await page.screenshot({ path: `${SHOTS}strategy-scan-reconnect.png`, fullPage: true });

  await page.getByRole('button', { name: '参数扫描' }).first().click();
  await page.getByRole('dialog', { name: '参数扫描' }).waitFor();
  await page.locator('.jx-parameterScan-dimension .ant-input').first().waitFor();
  await page.getByText('仓位方案对比', { exact: true }).click();
  await page.locator('.jx-parameterScan-dimension .ant-input').first().waitFor();
  await page.locator('.jx-parameterScan-dimension .ant-input').first().fill('equal, fixed, atr');
  await submitAndWaitForScan();
  await page.locator('.jx-parameterScan-chart canvas').first().waitFor({ timeout: 30_000 });
  const sizingRows = await page
    .locator('.jx-parameterScan-table .ant-table-row[data-row-key]')
    .count();
  if (sizingRows !== 3) {
    throw new Error(`expected three sizing schemes, got ${sizingRows}`);
  }
  const replacedScan = await context.request.get(
    `${BASE}/api/app/strategies/scan-reports/${scanReference.reportId}`,
  );
  if (replacedScan.status() !== 404) {
    throw new Error('The earlier scan was not removed.');
  }
  if (await page.locator('.jx-parameterScan-history').count()) {
    throw new Error('Scan history selector remains.');
  }
  const sizingReport = await page.evaluate(async (id) => {
    const reports = await (await fetch(`/api/app/strategies/${id}/scan-reports`)).json();
    return await (await fetch(`/api/app/strategies/scan-reports/${reports[0].id}`)).json();
  }, strategyId);
  if (
    sizingReport.spec?.view !== 'sizing' ||
    sizingReport.payload?.cells?.length !== 3 ||
    sizingReport.payload.cells.some((cell) => !Array.isArray(cell.nav) || cell.nav.length === 0)
  ) {
    throw new Error(`invalid sizing report: ${JSON.stringify(sizingReport)}`);
  }

  await page.getByRole('button', { name: '参数扫描' }).first().click();
  await page.getByRole('dialog', { name: '参数扫描' }).waitFor();
  await page.locator('.jx-parameterScan-dimension .ant-input').first().waitFor();
  await page.getByText('容量测算', { exact: true }).click();
  await page.locator('.jx-parameterScan-dimension .ant-input').fill('50, 500, 5000');
  await submitAndWaitForScan();
  await page.locator('.jx-parameterScan-chart canvas').first().waitFor({ timeout: 30_000 });
  const capacityRows = await page
    .locator('.jx-parameterScan-table .ant-table-row[data-row-key]')
    .count();
  if (capacityRows !== 3) {
    throw new Error(`expected three capital levels, got ${capacityRows}`);
  }
  const capacityReport = await page.evaluate(async (id) => {
    const reports = await (await fetch(`/api/app/strategies/${id}/scan-reports`)).json();
    return await (await fetch(`/api/app/strategies/scan-reports/${reports[0].id}`)).json();
  }, strategyId);
  if (
    capacityReport.spec?.view !== 'capacity' ||
    capacityReport.payload?.cells?.length !== 3 ||
    capacityReport.payload.cells.some(
      (cell) =>
        typeof cell.params?.initialCash !== 'number' ||
        typeof cell.full?.annSlippageDrag !== 'number',
    )
  ) {
    throw new Error(`invalid capacity report: ${JSON.stringify(capacityReport)}`);
  }
  const orderedCapacityCells = [...capacityReport.payload.cells].sort(
    (first, second) => first.params.initialCash - second.params.initialCash,
  );
  if (
    orderedCapacityCells.at(-1).full.annSlippageDrag <= orderedCapacityCells[0].full.annSlippageDrag
  ) {
    throw new Error('capacity scan did not increase slippage drag as capital grew');
  }
  const capacityInsights = await page.locator('.jx-parameterScan-capacityInsight').count();
  if (capacityInsights !== 3) {
    throw new Error(`expected three capacity insights, got ${capacityInsights}`);
  }
  if (pageErrors.length) {
    throw new Error(`page errors: ${JSON.stringify(pageErrors)}`);
  }

  // 参数扫描不会替代普通回测。完成首次回测后，悬停查看按钮不可用的原因。
  // A scan is not a backtest. Hover after the first backtest to check the disabled-state hint.
  if (!(await runAction.isEnabled()) || (await runAction.innerText()).trim() !== '运行回测') {
    throw new Error('A parameter scan must leave the first backtest available');
  }
  await page.screenshot({ path: `${SHOTS}strategy-parameter-scan.png`, fullPage: true });
  await runAction.click();
  await page.locator('.jx-strategy-metricValue').first().waitFor({ timeout: 60_000 });
  if (!(await runAction.isDisabled())) {
    throw new Error('An unchanged backtest should be disabled');
  }
  await page.mouse.move(0, 0);
  await runAction.hover();
  await page.getByRole('tooltip', { name: '修改策略代码或回测设置后可重新运行。' }).waitFor();
  if (pageErrors.length) {
    throw new Error(`page errors: ${JSON.stringify(pageErrors)}`);
  }
  console.log(
    `[strategy-parameter-scan] PASS id=${strategyId} parameterCells=${rowCount} sizingCells=${sizingRows} capacityCells=${capacityRows}`,
  );
} catch (error) {
  await page
    .screenshot({ path: `${SHOTS}strategy-parameter-scan-error.png`, fullPage: true })
    .catch(() => {});
  if (strategyId) {
    const diagnostic = await page
      .evaluate(async (id) => {
        const reports = await (await fetch(`/api/app/strategies/${id}/scan-reports`)).json();
        const detail = reports[0]
          ? await (await fetch(`/api/app/strategies/scan-reports/${reports[0].id}`)).json()
          : null;
        return { reports, detail };
      }, strategyId)
      .catch(() => null);
    console.error('[strategy-parameter-scan] diagnostic', JSON.stringify(diagnostic));
  }
  throw error;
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

/**
 * 只截取当前控制区，不覆盖历史图中的研究数值。
 *
 * Capture current controls without replacing historical research figures or values.
 */
async function captureScanControls(locale) {
  const targets = [
    page.locator('.jx-parameterScan-toolbar button').first(),
    page.locator('.jx-parameterScan-metric'),
    page.locator('.jx-parameterScan-meta').last(),
  ];
  const boxes = await Promise.all(targets.map((target) => target.boundingBox()));
  if (boxes.some((box) => !box)) {
    throw new Error('Missing current scan controls');
  }
  const panel = await page.locator('.jx-parameterScan').boundingBox();
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  const path = new URL(
    `../../docs/public/images/help/${locale}/backtesting/parameter-scan-controls.png`,
    import.meta.url,
  ).pathname;
  mkdirSync(dirname(path), { recursive: true });
  await page.evaluate((rectangles) => {
    rectangles.forEach((rectangle, index) => {
      const mark = document.createElement('div');
      mark.dataset.scanHelpMark = 'true';
      Object.assign(mark.style, {
        position: 'fixed',
        left: `${rectangle.x}px`,
        top: `${rectangle.y}px`,
        width: `${rectangle.width}px`,
        height: `${rectangle.height}px`,
        border: '2px solid #e8463b',
        borderRadius: '4px',
        zIndex: '99999',
        pointerEvents: 'none',
      });
      const badge = document.createElement('b');
      badge.textContent = String(index + 1);
      Object.assign(badge.style, {
        position: 'absolute',
        left: '0',
        top: '-12px',
        background: '#e8463b',
        color: '#fff',
        font: 'bold 12px/20px Arial',
        width: '20px',
        height: '20px',
        borderRadius: '50%',
        textAlign: 'center',
      });
      mark.append(badge);
      document.body.append(mark);
    });
  }, boxes);
  try {
    await page.screenshot({
      path,
      animations: 'disabled',
      clip: {
        x: Math.max(0, panel.x),
        y: Math.max(0, panel.y - 12),
        width: panel.width,
        height: bottom - panel.y + 24,
      },
    });
  } finally {
    await page
      .locator('[data-scan-help-mark]')
      .evaluateAll((marks) => marks.forEach((mark) => mark.remove()));
  }
}
