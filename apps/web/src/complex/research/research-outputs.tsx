import './research-outputs.css';
import { lazy, Suspense } from 'react';
import type { ResearchCellOutputBlockV1 } from '@jixie/shared';
import { useTranslation } from 'react-i18next';
import { researchArtifactUrl } from '@src/api/research';
import { ResearchCellTable } from './research-cell-table';

const ResearchCellChart = lazy(() => import('./research-cell-chart'));

export function ResearchOutputs({
  outputs,
  compact = false,
}: {
  outputs: ResearchCellOutputBlockV1[];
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

    if (
      !compact &&
      output.type === 'chart' &&
      next?.type === 'table' &&
      next.columns.length <= 6 &&
      next.rows.length <= 10
    ) {
      blocks.push(
        <div className="jx-research-outputPair" key={index}>
          <ResearchOutput output={output} compact={false} />
          <ResearchOutput output={next} compact />
        </div>,
      );
      index++;
      continue;
    }

    blocks.push(<ResearchOutput key={index} output={output} compact={compact} />);
  }

  return <div className="jx-research-outputs">{blocks}</div>;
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
