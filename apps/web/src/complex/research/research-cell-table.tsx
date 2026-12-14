import {
  columnDecimals,
  compareTableValues,
  formatTableNumber,
} from '@src/components/table-values';
import { virtualTableTheme } from '@src/styles/theme';
import { ConfigProvider, Table, Tooltip } from 'antd';
import type { ResearchTableOutputV1 } from '@jixie/shared';
import { faTable, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useTranslation } from 'react-i18next';

const DEFAULT_PAGE_SIZE = 50;

/**
 * 将研究长表渲染为可浏览表格，按列类型格式化并处理截断说明。
 *
 * Render research tables with type-aware formatting and truncation information.
 */
export function ResearchCellTable({
  output,
  compact = false,
}: {
  output: ResearchTableOutputV1;
  compact?: boolean;
}) {
  const { t } = useTranslation('research');
  const shownRows = output.rows.length;
  const shownColumns = output.columns.length;
  const columnCount = output.columnCount ?? shownColumns;
  const bounded =
    output.truncated || output.truncatedColumns || output.truncatedCells || output.truncatedBytes;
  const virtual = shownRows > DEFAULT_PAGE_SIZE;
  const columnWidth = compact ? 88 : 148;
  const first = output.columns[0];
  const grouped =
    compact &&
    first &&
    output.rows.length > 1 &&
    output.rows.every((row) => typeof row[first] === 'string') &&
    new Set(output.rows.map((row) => row[first])).size === shownRows;
  const hasMissing = output.rows.some((row) =>
    output.columns.some((column) => row[column] == null),
  );
  const limitDescription = output.limits
    ? output.limits.bytes
      ? t('workbench.tableLimitsWithBytes', {
          rows: output.limits.rows,
          columns: output.limits.columns,
          characters: output.limits.cellCharacters,
          kibibytes: Math.round(output.limits.bytes / 1024),
        })
      : t('workbench.tableLimits', {
          rows: output.limits.rows,
          columns: output.limits.columns,
          characters: output.limits.cellCharacters,
        })
    : t('workbench.tableBoundedPreview');

  return (
    <section className="jx-research-tableOutput" data-testid="research-table-output">
      {compact && (
        <h3 className="jx-research-tableHeading">
          {grouped ? t('workbench.tableCompare', { column: first }) : t('workbench.tableData')}
        </h3>
      )}
      {(!compact || bounded) && (
        <div className="jx-research-outputMeta">
          <FontAwesomeIcon icon={faTable} />
          <span>
            {shownRows === output.rowCount
              ? t('workbench.tableRowsExact', { count: output.rowCount })
              : t('workbench.tableRowsPreview', { shown: shownRows, count: output.rowCount })}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {shownColumns === columnCount
              ? t('workbench.tableColumnsExact', { count: columnCount })
              : t('workbench.tableColumnsPreview', {
                  shown: shownColumns,
                  count: columnCount,
                })}
          </span>
          {output.truncatedCells && (
            <span className="jx-research-outputMetaWarning">
              {t('workbench.tableCellsTruncated')}
            </span>
          )}
          {output.truncatedBytes && (
            <span className="jx-research-outputMetaWarning">
              {t('workbench.tableBytesTruncated')}
            </span>
          )}
          {bounded && (
            <Tooltip title={limitDescription}>
              <span
                className="jx-research-outputLimit"
                aria-label={t('workbench.tableBoundedPreview')}
              >
                <FontAwesomeIcon icon={faTriangleExclamation} />
              </span>
            </Tooltip>
          )}
        </div>
      )}
      <ConfigProvider theme={virtual ? virtualTableTheme : undefined}>
        <Table
          size="small"
          virtual={virtual}
          pagination={
            shownRows > DEFAULT_PAGE_SIZE
              ? {
                  defaultPageSize: DEFAULT_PAGE_SIZE,
                  pageSizeOptions: [25, 50, 100],
                  showSizeChanger: true,
                  showTotal: (total, range) =>
                    t('workbench.tablePageRange', {
                      from: range[0],
                      to: range[1],
                      total,
                    }),
                }
              : false
          }
          scroll={{
            x: Math.max(compact ? 240 : 720, shownColumns * columnWidth),
            ...(virtual ? { y: 320 } : {}),
          }}
          rowKey={(_row, index) => String(index)}
          dataSource={output.rows}
          columns={output.columns.map((column, index) => {
            const values = output.rows.map((row) => row[column]).filter((value) => value != null);
            const numeric = values.length > 0 && values.every((value) => typeof value === 'number');
            const decimals = numeric ? columnDecimals(values as number[]) : undefined;

            return {
              title: column,
              dataIndex: column,
              sorter: (left, right, order) =>
                compareTableValues(left[column], right[column], order),
              key: column,
              width: columnWidth,
              fixed: index === 0 && shownColumns > 1 ? 'start' : undefined,
              align: numeric ? 'right' : 'left',
              ellipsis: { showTitle: true },
              render: (value: unknown) => formatTableValue(value, decimals),
            };
          })}
        />
      </ConfigProvider>
      {hasMissing && <div className="jx-research-tableNote">{t('workbench.tableMissing')}</div>}
    </section>
  );
}

/**
 * 按研究表格单元类型格式化数值、空值和复杂对象。
 *
 * Format research table cells by numeric, missing and structured value types.
 */
function formatTableValue(value: unknown, decimals?: number): string {
  if (typeof value === 'number') {
    return decimals == null ? String(value) : formatTableNumber(value, decimals);
  }
  const text = String(value ?? '—');
  return /^\d{4}-\d{2}-\d{2}T/.test(text) ? text.slice(0, 10) : text;
}
