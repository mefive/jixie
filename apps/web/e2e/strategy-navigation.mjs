import { idleIngestionStatus } from './ingestion-status.fixture.mjs';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.env.E2E_BASE ?? 'http://localhost:5173';
const screenshots = new URL('../acceptance/', import.meta.url).pathname;
mkdirSync(screenshots, { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors = [];
const unexpectedRequests = [];
const strategyId = 'navigation-fixture';
const config = {
  name: 'Navigation fixture',
  start: '20240101',
  end: '20240331',
  initialCash: 100000,
  language: 'typescript',
  code: "export default defineStrategy({ name: 'Navigation fixture', onBar() {} });",
};

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let body;
    if (pathname === '/api/auth/me') {
      body = { user: { id: 'navigation-user', email: 'navigation@test.com' } };
    } else if (pathname === '/api/ingestion/version') {
      body = { revision: null };
    } else if (pathname === '/api/ingestion/status') {
      body = idleIngestionStatus();
    } else if (pathname === '/api/app/strategies') {
      body = [];
    } else if (pathname === '/api/app/strategies/report-fixture') {
      const nav = [
        { date: '20240102', value: 100000 },
        { date: '20240201', value: 98000 },
        { date: '20240329', value: 96000 },
      ];

      body = {
        id: 'report-fixture',
        config,
        messages: [],
        lastBacktest: { id: 'completed', status: 'done' },
        lastResult: {
          ...config,
          nav,
          totalReturn: -0.04,
          annReturn: -0.15,
          maxDrawdown: -0.04,
          sharpe: -0.6,
          calmar: -3.75,
          finalValue: 96000,
          trades: 24,
          tradeLog: Array.from({ length: 24 }, (_, index) => ({
            code: '000001.SZ',
            date: '20240102',
            side: index % 2 ? 'sell' : 'buy',
            shares: 100,
            price: 12.8,
            amount: 1280,
            fee: 5,
          })),
        },
      };
    } else if (pathname === '/api/app/strategies/report-fixture/scan-reports') {
      body = [{ id: 'scan-fixture' }];
    } else if (pathname === '/api/app/strategies/scan-reports/scan-fixture') {
      const values = [5, 10, 15, 20];
      const dimensions = ['window', 'top'].map((key) => ({ key, values }));
      const cells = values.flatMap((window) =>
        values.map((top) => ({
          params: { window, top },
          full: { annReturn: (window - top) / 100 },
        })),
      );
      body = {
        id: 'scan-fixture',
        strategyId: 'report-fixture',
        status: 'done',
        settings: config,
        dataCutoff: config.end,
        spec: { view: 'parameters', dimensions },
        payload: { cells },
      };
    } else if (pathname === '/api/app/market/instruments/names') {
      body = { '000001.SZ': '平安银行' };
    } else if (pathname.startsWith('/api/app/market/indices/')) {
      body = {
        points: [
          { date: '20240102', close: 3500 },
          { date: '20240201', close: 3550 },
          { date: '20240329', close: 3600 },
        ],
      };
    } else if (pathname === `/api/app/strategies/${strategyId}`) {
      body = { id: strategyId, config, messages: [], lastResult: null };
    } else if (pathname === '/api/app/agent/turns/active') {
      body = { turnId: null };
    } else if (pathname === '/api/app/strategies/backtest-reports/legacy-report') {
      return route.fulfill({
        status: 404,
        json: { error: { code: 'NOT_FOUND', message: 'Legacy report not found' } },
      });
    } else if (/\/(backtest-jobs|scan-jobs)\/active$/.test(pathname)) {
      body = null;
    } else if (
      /\/(backtest-reports|scan-reports)$/.test(pathname) ||
      pathname === '/api/app/factors/catalog'
    ) {
      body = [];
    } else {
      unexpectedRequests.push(pathname);
      return route.fulfill({
        status: 404,
        json: { error: { message: 'Unexpected fixture request' } },
      });
    }
    await route.fulfill({ json: body });
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${base}/strategy?new=1`);
  await page.locator('.jx-strategy-hero').waitFor();
  await page.getByRole('link', { name: '策略', exact: true }).waitFor();

  await checkTheme(page);

  // The redirect preserves the entire URL before the workbench handles known parameters.
  const query = '?new=1&factorKey=missing-factor&extra=a%2Fb&extra=c';
  await page.goto(`${base}/lab${query}#retained`);
  await page.waitForURL(`${base}/strategy${query}#retained`);
  await page.locator('.jx-strategy-hero').waitFor();
  await page.screenshot({ path: `${screenshots}strategy-navigation-zh.png`, fullPage: true });

  await page.evaluate((id) => {
    localStorage.removeItem('jx-strategy-recents');
    localStorage.setItem('jx-lab-recents', JSON.stringify([id]));
  }, strategyId);
  await page.goto(`${base}/lab`);
  await page.waitForURL(`${base}/strategy?id=${strategyId}`);
  await page.locator('.jx-strategy-code .monaco-editor').waitFor();
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.getItem('jx-strategy-recents'))),
    [strategyId],
  );
  assert.equal(await page.evaluate(() => localStorage.getItem('jx-lab-recents')), null);

  await page.goto(`${base}/lab?id=${strategyId}&report=legacy-report&extra=keep#report`);
  await page.waitForURL(`${base}/strategy?id=${strategyId}&report=legacy-report&extra=keep#report`);
  await page.locator('.jx-strategy-code .monaco-editor').waitFor();

  await page.getByText('EN', { exact: true }).click();
  await page.getByRole('link', { name: 'Strategy', exact: true }).waitFor();
  await page.screenshot({ path: `${screenshots}strategy-navigation-en.png`, fullPage: true });
  await page.getByRole('link', { name: 'Strategy', exact: true }).click();
  await page.waitForURL(`${base}/strategy`);
  await page.locator('.jx-strategy-code .monaco-editor').waitFor();
  await checkBreakpoints(page);
  await checkReport(page);
  await checkScan(page);
  await checkTrades(page);

  assert.deepEqual(errors, []);
  assert.deepEqual(unexpectedRequests, []);
  console.log('Strategy routes, legacy redirects, visits and bilingual navigation passed.');
} finally {
  await browser.close();
}

async function checkTheme(page) {
  const prompt = page.locator('textarea.jx-strategy-heroInput');
  const send = page.locator('.jx-strategy-heroSend');

  await prompt.fill('比较两条净值曲线');
  await page.keyboard.press('Tab');
  assert.ok(await send.evaluate((button) => button.matches(':focus-visible')));
  assert.deepEqual(
    await send.evaluate((button) => {
      const style = getComputedStyle(button);

      return [style.height, style.outlineWidth, style.outlineOffset];
    }),
    ['32px', '2px', '2px'],
  );

  // 等待过渡结束后核对浏览器实际颜色，不依赖 CSS 类名或动画帧数。
  // Check computed colors after transitions, independently of library classes and frame counts.
  const expectBackground = (color) =>
    page.waitForFunction(
      (expected) =>
        getComputedStyle(document.querySelector('.jx-strategy-heroSend')).backgroundColor ===
        expected,
      color,
      { timeout: 3000 },
    );

  await expectBackground('rgb(37, 37, 37)');
  await send.hover();
  await expectBackground('rgb(61, 61, 61)');
  await page.mouse.down();
  await expectBackground('rgb(17, 17, 17)');
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await prompt.fill('');
}

async function checkBreakpoints(page) {
  const workspace = page.locator('.jx-workbench');
  const editor = workspace.locator('.jx-strategy-code');
  const agent = workspace.locator('.jx-strategy-agent');
  const report = workspace.locator('.jx-strategy-resultTabs');

  await page.emulateMedia({ reducedMotion: 'reduce' });

  for (const width of [1440, 1280, 1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await report.waitFor();
    await agent.waitFor({ state: width >= 1280 ? 'visible' : 'hidden' });
    await editor.waitFor({ state: width >= 960 ? 'visible' : 'hidden' });

    assert.equal(await page.locator('.jx-topnav').evaluate((header) => header.offsetHeight), 48);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

    if (width === 1024) {
      const trigger = workspace.getByRole('button', { name: 'Assistant', exact: true });
      await trigger.click();
      await agent.waitFor();
      await page.keyboard.press('Escape');
      await agent.waitFor({ state: 'hidden' });
      await page.waitForFunction(
        () => document.activeElement?.getAttribute('data-testid') === 'workbench-assistant',
      );
      assert.ok(await trigger.evaluate((button) => button === document.activeElement));
    }

    if (width === 390) {
      const code = workspace.locator('.jx-workbench-toolbar').getByText('Code', { exact: true });
      await code.click();
      await editor.waitFor();
      await report.waitFor({ state: 'hidden' });
      const touch = await page.locator('.jx-topnav-mobileMenu').boundingBox();
      assert.ok(touch.width >= 44 && touch.height >= 44);
      const toggle = workspace.locator('.jx-workbench-logToggle');
      const target = await toggle.boundingBox();
      assert.ok(target.width >= 44 && target.height >= 44);
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    }
  }

  await page.screenshot({ path: `${screenshots}strategy-navigation-mobile.png` });
}

async function checkReport(page) {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(`${base}/strategy?id=report-fixture`);
  const overview = page.locator('.jx-strategy-overview');
  const code = page.getByTestId('workbench-toggle-code');

  await overview.locator('canvas').first().waitFor();
  assert.equal(await code.getAttribute('aria-expanded'), 'false');
  assert.equal(await overview.locator('.jx-strategy-metric').count(), 4);
  assert.equal(await overview.locator('.jx-strategy-metricValue').first().innerText(), '-4.00%');
  assert.ok((await overview.boundingBox()).width > 1000);
  await page.screenshot({ path: `${screenshots}strategy-report-wide.png` });

  await code.click();
  const editor = page.locator('.jx-strategy-code .monaco-editor').first();
  await editor.waitFor();
  const original = await editor.elementHandle();

  await code.click();
  await editor.waitFor({ state: 'hidden' });
  await code.click();
  assert.ok(await editor.evaluate((element, previous) => element === previous, original));
  await original.dispose();

  await code.click();
  await page.setViewportSize({ width: 390, height: 844 });
  await overview.getByText('Drawdown', { exact: true }).click();
  const legend = overview.locator('.jx-strategy-performanceMeta');
  await legend.getByText('Peak 2024-01-02', { exact: true }).waitFor();
  await legend.getByText('Trough 2024-03-29', { exact: true }).waitFor();
  await legend.getByText('Not recovered', { exact: true }).waitFor();
  assert.equal(await legend.locator('svg').count(), 2);
  assert.ok(await legend.evaluate((element) => element.scrollWidth <= element.clientWidth));
  await overview.locator('.jx-strategy-chart').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${screenshots}strategy-drawdown-mobile.png` });
}

// 确认筛选框没有被表头遮挡，矮屏上也能看到最后一笔成交。
// Ensure the table header leaves filters clickable and short screens can reach the last fill.
async function checkTrades(page) {
  await page.setViewportSize({ width: 390, height: 667 });
  await page.goto(base + '/trades?id=report-fixture');
  const filter = page.locator('.jx-td-instrumentFilter');
  await filter.click({ timeout: 5000 });
  await page.getByRole('option').first().waitFor({ state: 'attached' });
  await page.keyboard.press('Escape');
  const rows = page.locator('.jx-td-row');
  assert.equal(await rows.count(), 24);

  for (const container of ['.jx-tp-body', '.jx-td-list .ant-table-body']) {
    await page.locator(container).evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
  }

  const last = await rows.last().boundingBox();
  assert.ok(last.y > 0 && last.y + last.height <= 667);
  await page.screenshot({ path: screenshots + 'strategy-trades-short.png' });
}

// 图例不应盖住单元格。排序应使用原始收益率，不能按百分比字符串排序。
// Keep the legend below the matrix and sort by raw returns rather than formatted labels.
async function checkScan(page) {
  await page.getByRole('tab', { name: 'Parameter scan', exact: true }).click();
  const chart = page.locator('.jx-parameterScan-heatmap');
  const legend = page.locator('.jx-parameterScan-legend');
  await chart.locator('canvas').first().waitFor();
  await legend.waitFor();
  const plot = await chart.boundingBox();
  const scale = await legend.boundingBox();
  assert.ok(scale.y >= plot.y + plot.height);
  assert.match(await legend.innerText(), /15\.00%/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const table = page.locator('.jx-parameterScan-table');
  const column = table.locator('th').last();
  await column.click();
  assert.equal(
    await table.locator('tr[data-row-key]').first().locator('td').last().innerText(),
    '-15.00%',
  );
  await column.click();
  assert.equal(
    await table.locator('tr[data-row-key]').first().locator('td').last().innerText(),
    '15.00%',
  );
}
