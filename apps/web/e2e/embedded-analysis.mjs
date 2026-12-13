import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createConnection } from 'node:net';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// A user asks for a report calculation, edits a derived analysis and continues it in Research.
// Real Web/API/SQLite/Python; synthetic report data and a controlled external model.
// Model judgment and the formal evaluator are outside this test.
const screenshots = fileURLToPath(new URL('../acceptance/', import.meta.url));
const apiDirectory = fileURLToPath(new URL('../../api/', import.meta.url));
const apiRequire = createRequire(new URL('../../api/package.json', import.meta.url));
await mkdir(screenshots, { recursive: true });
const log = createWriteStream(`${screenshots}/embedded-analysis-server.log`);
const server = fork(`${apiDirectory}/tests/factor-questions-e2e-server.ts`, [], {
  cwd: apiDirectory,
  env: { ...process.env, JIXIE_EMBEDDED_E2E: '1' },
  execArgv: ['--conditions=development', '--import', apiRequire.resolve('tsx')],
  stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
});
server.stdout.pipe(log, { end: false });
server.stderr.pipe(log, { end: false });
let browser;
let base;
let modelBase;

function receive(type, id) {
  return new Promise((resolveMessage, reject) => {
    const timer = setTimeout(
      () => fail(new Error(`Fixture timed out waiting for ${type}`)),
      45_000,
    );
    const cleanup = () => {
      clearTimeout(timer);
      server.off('message', message);
      server.off('exit', exited);
      server.off('error', fail);
    };
    const fail = (error) => {
      cleanup();
      reject(error);
    };
    const exited = (code) => fail(new Error(`Fixture exited before ${type}: ${code}`));
    const message = (value) => {
      if (value.type === 'error') {
        fail(new Error(value.message));
      } else if (value.type === type && (id === undefined || value.requestId === id)) {
        cleanup();
        resolveMessage(value);
      }
    };
    server.on('message', message);
    server.on('exit', exited);
    server.on('error', fail);
  });
}

try {
  const ready = await receive('ready');
  base = ready.base;
  modelBase = ready.modelBase;
  browser = await chromium.launch({ headless: true });

  for (const locale of ['zh', 'en']) {
    const english = locale === 'en';
    const copy = english
      ? {
          question:
            'Plot the annual returns of the ten groups and calculate the highest group minus the lowest. Keep the saved report unchanged.',
          inspect: 'Code and results',
          derive: 'Edit code',
          parameters: 'Parameters (JSON object)',
          run: 'Save and run',
          continue: 'Continue in Research',
          frozen: 'This version succeeded',
          strategy:
            'Using the saved backtest, plot account equity and calculate the change between the first and last value. Do not run another backtest.',
        }
      : {
          question: '画出十组年化收益，计算最高组与最低组的差距，保留原报告。',
          inspect: '查看代码与结果',
          derive: '修改代码',
          parameters: '参数（JSON 对象）',
          run: '保存并运行',
          continue: '继续到 Research',
          frozen: '此版本已成功运行',
          strategy: '用这份已保存回测画出账户净值，并计算首尾变化，不用重新回测。',
        };
    const context = await browser.newContext({ viewport: { width: 1600, height: 1080 } });
    await context.addInitScript((language) => localStorage.setItem('jx-locale', language), locale);
    await context.addCookies([{ name: 'sid', value: ready.sessions[locale].id, url: base }]);
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (
        response.url().includes('/api/') &&
        response.status() >= 400 &&
        !(
          response.status() === 404 &&
          /\/embedded-analyses\/[^/]+\/runs\/[^/?]+$/.test(response.url())
        )
      ) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });
    await context.route('**/*', (route) => {
      if (new URL(route.request().url()).origin !== base) {
        errors.push(`Unexpected external request: ${route.request().url()}`);
        return route.abort();
      }
      return route.continue();
    });
    try {
      await page.goto(`${base}/factors?factor=ep&report=${ready.sessions[locale].reportIds[0]}`);
      await page.locator('.jx-factor-overview').waitFor();
      if (!english) {
        await referenceSelectedReport(page, base, ready.sessions[locale].reportIds[0]);
      }
      await page.getByTestId('workbench-toggle-code').click();
      const composer = page.locator('.jx-factor-chatBox');
      await composer.fill(copy.question);
      await composer.press('Enter');
      const card = page.getByTestId('embedded-analysis-card');
      await card
        .getByTestId('research-table-output')
        .getByText('0.1080', { exact: true })
        .waitFor();
      await card.getByTestId('research-image-output').locator('img').waitFor();
      await card
        .getByTestId('research-image-output')
        .locator('img')
        .evaluate((image) => image.decode());
      await page.locator('.jx-agentPending-status').waitFor({ state: 'hidden' });
      await page.reload();
      await page.locator('.jx-factor-overview').waitFor();
      await page.getByTestId('workbench-toggle-code').click();
      await card
        .getByTestId('research-table-output')
        .getByText('0.1080', { exact: true })
        .waitFor();
      assert.equal(await card.count(), 1, 'Refreshing must restore exactly one original card');
      await page.locator('.jx-factor-editor .monaco-editor').waitFor();
      await assertValueInsideCard(card, '0.1080');
      await page.screenshot({ path: `${screenshots}/embedded-analysis-factor-${locale}.png` });
      await card.getByRole('button', { name: copy.inspect, exact: true }).click();
      const detail = page.getByTestId('embedded-analysis-detail');
      await detail.getByRole('button', { name: copy.derive, exact: true }).waitFor();
      await detail.getByRole('button', { name: copy.derive, exact: true }).click();
      const editor = page.getByTestId('embedded-draft-editor');
      await editor
        .locator('label', { hasText: copy.parameters })
        .locator('textarea')
        .fill('{"upper_bucket":8}');
      await editor.getByRole('button', { name: copy.run, exact: true }).click();
      await detail
        .getByTestId('research-table-output')
        .getByText('0.0960', { exact: true })
        .waitFor();
      await detail
        .locator('.jx-embedded-history')
        .filter({ hasText: english ? 'Succeeded' : '成功' })
        .waitFor();
      const selectedRun = await detail.locator('.jx-embedded-history').innerText();
      assert.ok(selectedRun.includes(english ? 'Succeeded' : '成功'));
      await page.screenshot({ path: `${screenshots}/embedded-analysis-version-${locale}.png` });
      await detail.getByRole('button', { name: copy.continue, exact: true }).click();
      await page.waitForURL('**/research?document=*');
      await page.getByTestId('research-document').waitFor();
      assert.equal(await page.getByTestId('embedded-research-source').count(), 0);
      assert.equal(
        await page
          .getByRole('button', {
            name: english ? 'Curate research records' : '整理研究记录',
            exact: true,
          })
          .count(),
        0,
        'Research no longer exposes curation',
      );
      for (const [method, path] of [
        ['POST', '/curator/runs'],
        ['GET', '/curator/runs/latest'],
        ['GET', '/curator/runs/old-run'],
        ['PATCH', '/curator/findings/old-finding'],
      ]) {
        const retired = await context.request.fetch(`${base}/api/app/research${path}`, { method });
        assert.equal(retired.status(), 404, `retired Curator API ${method} ${path}`);
      }
      await page.getByTestId('research-run-all').click();
      await page
        .locator('.jx-research-document')
        .getByTestId('research-table-output')
        .getByText('0.0960', { exact: true })
        .waitFor();
      const documentId = new URL(page.url()).searchParams.get('document');
      const response = await context.request.get(
        `${base}/api/app/research/documents/${documentId}`,
      );
      assert.equal(response.status(), 200);
      const document = await response.json();
      assert.equal(Object.hasOwn(document, 'embeddedSource'), false);
      assert.ok(document.cells.some((cell) => cell.source.includes('upper_bucket')));
      assert.ok(document.cells[0].source.startsWith(`# ${document.title}\n`));

      await page.screenshot({ path: `${screenshots}/embedded-analysis-research-${locale}.png` });
      // A second report is an explicit source for a normal comparison question.
      await page.goto(`${base}/factors?factor=ep&report=${ready.sessions[locale].reportIds[0]}`);
      await page.locator('.jx-factor-overview').waitFor();
      await page.getByTestId('workbench-toggle-code').click();
      await page
        .getByTestId('embedded-analysis-toolbar')
        .getByRole('button', { name: english ? 'Reference data' : '引用数据', exact: true })
        .click();
      const catalog = page.locator('.jx-researchDataCatalog');
      await catalog.getByText(english ? 'Factor reports' : 'Factor 报告', { exact: true }).click();
      await catalog
        .getByTestId(`research-data-catalog-report-${ready.sessions[locale].reportIds[1]}`)
        .click();
      await catalog.getByTestId('research-data-catalog-insert').click();
      const compareQuestion = english
        ? 'Compare the group return spread in the selected report with the report I referenced. Calculate their difference.'
        : '比较当前报告与我引用的另一份报告，计算两份报告的最高组减最低组收益差有多大变化。';
      await page.locator('.jx-factor-chatBox').fill(compareQuestion);
      await page.locator('.jx-factor-chatBox').press('Enter');
      await page
        .getByTestId('embedded-analysis-card')
        .last()
        .getByTestId('research-table-output')
        .getByText('0.0450', { exact: true })
        .waitFor();
      await page.locator('.jx-agentPending-status').waitFor({ state: 'hidden' });
      assert.equal(await page.getByTestId('embedded-analysis-card').count(), 2);
      await page.screenshot({ path: `${screenshots}/embedded-analysis-reference-${locale}.png` });
      await page.goto(
        `${base}/strategy?id=embeddedstrategy${locale}&report=embedded-backtest-${locale}`,
      );
      await page.locator('.jx-strategy-overview').waitFor();
      await page.getByTestId('workbench-assistant').click();
      // 等待页面绑定报告，输入框可能先于异步报告加载变为可编辑。
      // Wait for the page's report binding; the composer can become editable before the report loads.
      await page
        .getByTestId('embedded-analysis-toolbar')
        .getByText(new RegExp(`embedded-backtest-${locale}`))
        .waitFor();
      await page.locator('.jx-strategy-chatBox').fill(copy.strategy);
      await page.locator('.jx-strategy-chatBox').press('Enter');
      await card
        .getByTestId('research-table-output')
        .getByText('0.1000', { exact: true })
        .waitFor();
      await assertValueInsideCard(card, '0.1000');
      await card.getByTestId('research-image-output').locator('img').waitFor();
      await card
        .getByTestId('research-image-output')
        .locator('img')
        .evaluate((image) => image.decode());
      await page.locator('.jx-agentPending-status').waitFor({ state: 'hidden' });
      await page.screenshot({ path: `${screenshots}/embedded-analysis-strategy-${locale}.png` });
      // Saved chart parts retain their titles but never trigger a query or code execution.
      const retiredChartRequests = [];
      const collectRetiredChartRequest = (request) => {
        if (/\/api\/app\/agent\/(sql-queries|chart-computations)$/.test(request.url())) {
          retiredChartRequests.push(request.url());
        }
      };
      page.on('request', collectRetiredChartRequest);
      await page.goto(`${base}/strategy?id=legacycharts${locale}`);
      const retired = page.getByTestId('retired-chart-notice');
      await retired.nth(2).waitFor();
      assert.equal(await retired.count(), 3);
      const retiredDescription = english
        ? 'Legacy chat charts have been retired. Use Research for a new analysis.'
        : '旧聊天图表已停用。请在 Research 中重新分析。';
      for (const index of [0, 1, 2]) {
        assert.ok((await retired.nth(index).innerText()).includes(retiredDescription));
        assert.equal(await retired.nth(index).locator('canvas').count(), 0);
      }
      assert.ok(
        (await retired.first().innerText()).includes(english ? 'Historical price' : '历史价格'),
      );
      assert.ok(
        (await retired.nth(1).innerText()).includes(
          english ? 'Historical rebased price' : '历史归一化价格',
        ),
      );
      await page.reload();
      await retired.nth(2).waitFor();
      assert.equal(await retired.count(), 3);
      await page.locator('.jx-strategy-editor .monaco-editor').waitFor();
      await retired.first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${screenshots}/legacy-chat-chart-retired-${locale}.png` });
      assert.deepEqual(retiredChartRequests, []);
      page.off('request', collectRetiredChartRequest);
      assert.deepEqual(errors, []);
      console.log(
        `[embedded-analysis:${locale}] report → Python table/chart → edited draft → current-data Research → Strategy → retired historical notices: passed`,
      );
    } catch (error) {
      await page
        .screenshot({ path: `${screenshots}/embedded-analysis-failure-${locale}.png` })
        .catch(() => {});
      throw error;
    } finally {
      await context.close();
    }
  }
} catch (error) {
  console.error('Embedded analysis journey failed:', error);
  throw error;
} finally {
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const closed = once(server, 'exit');
    if (server.connected) {
      server.send({ type: 'stop' });
    } else {
      server.kill('SIGTERM');
    }
    const timeout = setTimeout(() => server.kill('SIGKILL'), 10_000);
    try {
      const [code, signal] = await closed;
      assert.equal(signal, null, 'The fixture did not shut down cleanly.');
      assert.equal(code, 0, 'The fixture failed during cleanup.');
    } finally {
      clearTimeout(timeout);
    }
  }
  log.end();
  for (const listener of [base, modelBase].filter(Boolean)) {
    await assert.rejects(
      new Promise((resolveConnected, reject) => {
        const socket = createConnection(Number(new URL(listener).port), '127.0.0.1');
        socket.once('error', reject);
        socket.once('connect', () => {
          socket.destroy();
          resolveConnected();
        });
      }),
      { code: 'ECONNREFUSED' },
    );
  }
}

async function assertValueInsideCard(card, value) {
  const cardBounds = await card.boundingBox();
  const valueBounds = await card
    .getByTestId('research-table-output')
    .getByText(value, { exact: true })
    .boundingBox();
  assert.ok(cardBounds && valueBounds);
  assert.ok(
    valueBounds.x >= cardBounds.x &&
      valueBounds.x + valueBounds.width <= cardBounds.x + cardBounds.width,
    'A small result table must show its value inside the chat card without horizontal scrolling',
  );
}

// 选择文档前不能写入。引用只追加读取报告的代码，不自动执行。
// Wait for document selection and append an unexecuted report lookup.
async function referenceSelectedReport(page, base, reportId) {
  const research = await page.context().newPage();
  await research.goto(`${base}/research`);
  const example = research.locator('.jx-research-example').first();

  await example.click();
  const draft = await research.locator('.jx-research-landing textarea').inputValue();
  assert.equal(draft, await example.innerText());
  assert.equal(await research.getByTestId('research-document').count(), 0);

  const created = research.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/app/research/documents',
  );
  await research.getByRole('button', { name: '新建空白文档' }).click();
  const document = await (await created).json();
  await research.getByTestId('research-document').waitFor();
  await research.close();

  await page.getByRole('button', { name: '引用到研究文档', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const insert = dialog.getByRole('button', { name: '添加到文档' });

  assert.equal(await insert.isDisabled(), true);
  await dialog.getByRole('combobox').click();
  await page.locator('.jx-control-option').filter({ hasText: document.title }).first().click();
  const appended = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === `/api/app/research/documents/${document.id}/cells`,
  );
  await insert.click();

  const response = await appended;
  assert.equal(response.status(), 200, await response.text());
  const updated = await response.json();
  assert.equal(updated.cells.length, document.cells.length + 1);
  assert.deepEqual(
    updated.cells.slice(0, -1).map((cell) => cell.source),
    document.cells.map((cell) => cell.source),
  );
  assert.equal(updated.cells.at(-1).source, `ep_report = results.factor_report("${reportId}")`);
  assert.equal(updated.cells.at(-1).status, 'idle');
  await dialog.getByText('打开研究文档', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
}
