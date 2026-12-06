import { afterAll, describe, expect, it } from 'vitest';
import type { ResearchLanguageRequestV1 } from '@jixie/shared';
import { ResearchPythonLanguageService } from './research-python-language-service.js';

const service = new ResearchPythonLanguageService();
const cells = [
  {
    id: 'cell-a',
    source: [
      'window_size = 12',
      'frame = data.series(',
      '    "index", "000300.SH",',
      '    start="20200101", end="20251231",',
      ')',
    ].join('\n'),
  },
  {
    id: 'cell-b',
    source: [
      'rolling = frame["value"].rolling(window_size).mean()',
      'frame.',
      'missing_name + 1',
    ].join('\n'),
  },
];

function request(
  action: ResearchLanguageRequestV1['action'],
  position?: { line: number; character: number },
  newName?: string,
): ResearchLanguageRequestV1 {
  return {
    version: 1,
    documentId: 'document-a',
    cells,
    cellId: 'cell-b',
    action,
    ...(position ? { position } : {}),
    ...(newName ? { newName } : {}),
  };
}

describe('Research Pyright language service', () => {
  afterAll(async () => {
    await service.dispose();
  });

  it('provides pandas completion from the upstream stubs', async () => {
    const response = await service.request(
      'user-a:document-a',
      request('completion', { line: 1, character: 6 }),
    );
    expect(response.action).toBe('completion');
    if (response.action === 'completion') {
      expect(response.result.items.map((item) => item.label)).toContain('merge');
    }
  }, 20_000);

  it('checks pandas method chains against the inplace overload on an SDK result', async () => {
    const response = await service.request('pandas:diagnostics', {
      version: 1,
      documentId: 'index-valuation',
      cellId: 'analysis',
      action: 'diagnostics',
      cells: [
        {
          id: 'analysis',
          source: [
            'raw = data.index_valuation("000300.SH", start="20050101", end="20261204")',
            'ordered = raw.sort_values("date").reset_index(drop=True)',
            'raw.sort_values("date", inplace=True).reset_index(drop=True)',
          ].join('\n'),
        },
      ],
    });

    expect(response).toMatchObject({
      action: 'diagnostics',
      result: [
        {
          cellId: 'analysis',
          range: { start: { line: 2 } },
          message: expect.stringContaining('None'),
        },
      ],
    });
  }, 20_000);

  it.each([
    ['import numpy as np', 'values = np.asarray([1, 2])', 'values', 'NDArray[Any]'],
    ['from matplotlib import pyplot as plt', 'figure = plt.subplots()[0]', 'figure', 'Figure'],
    [
      'from scipy import stats',
      'sample = stats.ttest_1samp([1., 2.], 0.)',
      'sample',
      'TtestResult',
    ],
  ])(
    'loads upstream result types for %s',
    async (imports, assignment, variable, expected) => {
      const response = await service.request(`upstream:${variable}`, {
        version: 1,
        documentId: 'upstream-types',
        cellId: 'analysis',
        action: 'hover',
        position: { line: 1, character: 1 },
        cells: [{ id: 'analysis', source: [imports, assignment].join('\n') }],
      });

      expect(response).toMatchObject({
        action: 'hover',
        result: { markdown: expect.stringContaining(expected) },
      });
    },
    20_000,
  );

  it('provides SciPy and statsmodels completion from their configured type sources', async () => {
    const statisticsRequest: ResearchLanguageRequestV1 = {
      version: 1,
      documentId: 'statistics-1',
      cells: [
        {
          id: 'analysis',
          source: 'from scipy import stats\nimport statsmodels.api as sm\nstats.\nsm.',
        },
      ],
      cellId: 'analysis',
      action: 'completion',
      position: { line: 2, character: 6 },
    };
    const scipyResponse = await service.request('statistics-user:scipy', statisticsRequest);
    expect(scipyResponse.action).toBe('completion');
    if (scipyResponse.action === 'completion') {
      expect(scipyResponse.result.items.map((item) => item.label)).toContain('pearsonr');
    }

    const statsmodelsResponse = await service.request('statistics-user:statsmodels', {
      ...statisticsRequest,
      position: { line: 3, character: 3 },
    });
    expect(statsmodelsResponse.action).toBe('completion');
    if (statsmodelsResponse.action === 'completion') {
      expect(statsmodelsResponse.result.items.map((item) => item.label)).toContain('OLS');
    }
  }, 20_000);

  it('maps cross-Cell definitions and renames back to their source Cells', async () => {
    const definition = await service.request(
      'user-a:document-a',
      request('definition', { line: 0, character: 42 }),
    );
    expect(definition).toMatchObject({
      action: 'definition',
      result: [{ cellId: 'cell-a', range: { start: { line: 0, character: 0 } } }],
    });

    const rename = await service.request(
      'user-a:document-a',
      request('rename', { line: 0, character: 42 }, 'lookback'),
    );
    expect(rename.action).toBe('rename');
    if (rename.action === 'rename') {
      expect(rename.result.map((edit) => edit.cellId).sort()).toEqual(['cell-a', 'cell-b']);
      expect(rename.result.every((edit) => edit.newText === 'lookback')).toBe(true);
    }
  }, 20_000);

  it('provides the generated Python Factor SDK through the same Pyright service', async () => {
    const factorRequest: ResearchLanguageRequestV1 = {
      version: 1,
      documentId: 'factor-1',
      cells: [
        {
          id: 'definition',
          source:
            'from jixie import FactorBar\ndef compute(bar: FactorBar) -> float | None:\n    return bar.\n',
        },
      ],
      cellId: 'definition',
      action: 'completion',
      position: { line: 2, character: 15 },
    };
    const response = await service.request('factor-user', factorRequest);

    expect(response.action).toBe('completion');
    if (response.action === 'completion') {
      expect(response.result.items.map((item) => item.label)).toContain('pe_ttm');
    }
  }, 20_000);

  it('types nested FactorReport result access through the generated Research SDK', async () => {
    const factorReportRequest: ResearchLanguageRequestV1 = {
      version: 1,
      documentId: 'factor-report-1',
      cells: [
        {
          id: 'analysis',
          source:
            'factor_report = results.factor_report("report-a")\nrank_ic = factor_report["report"]["ic_mean"]',
        },
      ],
      cellId: 'analysis',
      action: 'diagnostics',
    };
    const response = await service.request('factor-report-user', factorReportRequest);

    expect(response).toMatchObject({ action: 'diagnostics', result: [] });
  }, 20_000);

  it('publishes the generated financial SDK methods and rejects unknown metric names', async () => {
    const financialRequest: ResearchLanguageRequestV1 = {
      version: 1,
      documentId: 'financial-sdk-1',
      cells: [
        {
          id: 'analysis',
          source: [
            'data.',
            'frame = data.equity_financial_cross_section(',
            '    "index:000300.SH", date="20240429", metrics=["not_a_metric"]',
            ')',
          ].join('\n'),
        },
      ],
      cellId: 'analysis',
      action: 'completion',
      position: { line: 0, character: 5 },
    };
    const completion = await service.request('financial-user:completion', financialRequest);
    expect(completion.action).toBe('completion');
    if (completion.action === 'completion') {
      expect(completion.result.items.map((item) => item.label)).toContain(
        'equity_financial_cross_section',
      );
    }

    const diagnostics = await service.request('financial-user:diagnostics', {
      ...financialRequest,
      action: 'diagnostics',
    });
    expect(diagnostics.action).toBe('diagnostics');
    if (diagnostics.action === 'diagnostics') {
      expect(diagnostics.result).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ message: expect.stringContaining('not_a_metric') }),
        ]),
      );
    }
  }, 20_000);

  it('publishes static diagnostics without executing a Cell', async () => {
    const response = await service.request('user-a:document-a', request('diagnostics'));
    expect(response.action).toBe('diagnostics');
    if (response.action === 'diagnostics') {
      expect(response.result).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            cellId: 'cell-b',
            message: expect.stringContaining('missing_name'),
          }),
        ]),
      );
    }
  }, 20_000);
  it('diagnoses retired valuation helpers as an undefined namespace', async () => {
    const response = await service.request('retired-valuation:diagnostics', {
      version: 1,
      documentId: 'retired-valuation',
      cellId: 'analysis',
      action: 'diagnostics',
      cells: [
        {
          id: 'analysis',
          source:
            'valuation.fcff_scenarios(None, None, None)\nvaluation.implied_revenue_growth(None, None, None)',
        },
      ],
    });
    expect(response.action).toBe('diagnostics');
    if (response.action === 'diagnostics') {
      expect(
        response.result.filter(
          (diagnostic) =>
            diagnostic.message.includes('valuation') && diagnostic.message.includes('not defined'),
        ),
      ).toHaveLength(2);
    }
  }, 20_000);
});
