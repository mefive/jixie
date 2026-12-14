import './research-outputs.css';
import { lazy, Suspense, type ReactNode } from 'react';
import type { ResearchCellOutputBlockV1 } from '@jixie/shared';
import { useTranslation } from 'react-i18next';
import { researchArtifactUrl } from '@src/api/research';
import { ResearchCellTable } from './research-cell-table';

const ResearchCellChart = lazy(() => import('./research-cell-chart'));

export function ResearchOutputs({
  outputs,
  explanation,
  compact = false,
}: {
  outputs: ResearchCellOutputBlockV1[];
  explanation?: ReactNode;
  compact?: boolean;
}) {
  if (outputs.length === 0) {
    return null;
  }

  // 只组合相邻的图表和统计表，保持代码输出顺序，长表独占一行。
  // Pair adjacent charts and short tables without reordering output or constraining large tables.
  const blocks = [];

  for (let index = 0; index < outputs.length; index++) {
    const output = outputs[index];
    const next = outputs[index + 1];

    const chartFirst = output.type === 'chart';
    const chart = chartFirst ? output : next;
    const table = chartFirst ? next : output;
    if (!compact && chart?.type === 'chart' && isShortTable(table)) {
      const note = outputs[index + 2];
      const includeNote =
        note?.type === 'text' && (!note.level || note.level === 'info') && note.text.length <= 320;
      const chartBlock = <ResearchOutput output={chart} compact={false} />;
      blocks.push(
        <div className="jx-research-outputPair" key={index}>
          {chartFirst && chartBlock}
          <div className="jx-research-resultDetails">
            <ResearchCellTable output={table} compact />
            {chartFirst && includeNote && <ResearchOutput output={note} compact />}
            {index === 0 && explanation}
          </div>
          {!chartFirst && chartBlock}
        </div>,
      );
      index += chartFirst && includeNote ? 2 : 1;
      continue;
    }

    blocks.push(<ResearchOutput key={index} output={output} compact={compact} />);
  }

  return <div className="jx-research-outputs">{blocks}</div>;
}

export function isShortTable(
  output?: ResearchCellOutputBlockV1,
): output is Extract<ResearchCellOutputBlockV1, { type: 'table' }> {
  return output?.type === 'table' && output.columns.length <= 6 && output.rows.length <= 10;
}

/**
 * 按研究输出种类选择文本、表格、图表或图片渲染。
 *
 * Dispatch research output rendering by text, table, chart or image kind.
 */
function ResearchOutput({
  output,
  compact,
}: {
  output: ResearchCellOutputBlockV1;
  compact: boolean;
}) {
  const { t } = useTranslation('research');
  switch (output.type) {
    case 'text':
      return (
        <pre className={`jx-research-textOutput jx-research-textOutput--${output.level ?? 'info'}`}>
          {output.text}
        </pre>
      );
    case 'value':
      return <pre className="jx-research-valueOutput">{JSON.stringify(output.value, null, 2)}</pre>;
    case 'table':
      return <ResearchCellTable output={output} compact={compact} />;
    case 'chart':
      return (
        <section className="jx-research-chartOutput" data-testid="research-interactive-chart">
          {output.title && <h3 className="jx-research-chartHeading">{output.title}</h3>}
          <Suspense fallback={<div className="jx-research-chartPending" />}>
            <ResearchCellChart chart={output} />
          </Suspense>
        </section>
      );
    case 'image': {
      const source = output.artifactId ? researchArtifactUrl(output.artifactId) : output.dataUrl;
      return source ? (
        <figure className="jx-research-imageOutput" data-testid="research-image-output">
          <img
            src={source}
            alt={output.alt ?? t('workbench.pythonFigure')}
            loading="lazy"
            decoding="async"
            {...(output.width ? { width: output.width } : {})}
            {...(output.height ? { height: output.height } : {})}
          />
        </figure>
      ) : null;
    }
  }
}
