import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Select, Table } from 'antd';
import { compareTableValues } from '@src/components/table-values';
import type { TradeRecord } from '@jixie/shared';
import { fetchInstrumentNames } from '@src/api/market';
import './trade-detail.css';

type AssetType = NonNullable<TradeRecord['assetType']>;
type Side = TradeRecord['side'];

/**
 * 以组合执行为中心展示成交详情，证券、方向与资产类型用于辅助筛选。
 *
 * Portfolio-level execution detail. Instrument, side, and asset type are deliberately secondary
 * table filters. Instrument price charts belong to a single-fill drill-down rather than this view.
 */
export default function TradeDetail({ tradeLog }: { tradeLog: TradeRecord[] }) {
  const { t } = useTranslation('strategy');
  const [instrument, setInstrument] = useState<string>();
  const [side, setSide] = useState<Side>();
  const [assetType, setAssetType] = useState<AssetType>();
  const [names, setNames] = useState<Record<string, string>>({});

  const instrumentCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const trade of tradeLog) {
      counts.set(trade.code, (counts.get(trade.code) ?? 0) + 1);
    }
    return [...counts.entries()].sort(
      ([leftCode, leftCount], [rightCode, rightCount]) =>
        rightCount - leftCount || leftCode.localeCompare(rightCode),
    );
  }, [tradeLog]);

  useEffect(() => {
    const codes = [...new Set(tradeLog.map((trade) => trade.code))];
    if (!codes.length) {
      return;
    }

    fetchInstrumentNames(codes)
      .then(setNames)
      .catch(() => {});
  }, [tradeLog]);

  useEffect(() => {
    if (instrument && !instrumentCounts.some(([code]) => code === instrument)) {
      setInstrument(undefined);
    }
  }, [instrument, instrumentCounts]);

  const filteredTrades = useMemo(
    () =>
      tradeLog.filter(
        (trade) =>
          (!instrument || trade.code === instrument) &&
          (!side || trade.side === side) &&
          (!assetType || normalizedAssetType(trade) === assetType),
      ),
    [tradeLog, instrument, side, assetType],
  );

  const missingSlippage = filteredTrades.filter((trade) => trade.slippageCost == null).length;
  const metrics = useMemo(() => {
    const instrumentCount = new Set(filteredTrades.map((trade) => trade.code)).size;
    const buyCount = filteredTrades.filter((trade) => trade.side === 'buy').length;
    const sellCount = filteredTrades.length - buyCount;
    const turnover = filteredTrades.reduce((sum, trade) => sum + trade.amount, 0);
    const fees = filteredTrades.reduce((sum, trade) => sum + trade.fee, 0);
    const slippage =
      missingSlippage || !filteredTrades.length
        ? null
        : filteredTrades.reduce((sum, trade) => sum + trade.slippageCost, 0);

    return [
      { label: t('tdMetricInstruments'), value: instrumentCount.toLocaleString() },
      {
        label: t('tdMetricBuySell'),
        value: t('tdMetricBuySellValue', { buy: buyCount, sell: sellCount }),
      },
      { label: t('tdMetricTurnover'), value: formatYuan(turnover) },
      { label: t('tdMetricFees'), value: formatYuan(fees) },
      { label: t('tdMetricSlippage'), value: slippage == null ? '—' : formatYuan(slippage) },
      {
        label: t('tdMetricAverage'),
        value: filteredTrades.length ? formatYuan(turnover / filteredTrades.length) : '—',
      },
    ];
  }, [filteredTrades, missingSlippage, t]);

  const filtersActive = instrument != null || side != null || assetType != null;

  return (
    <div className="jx-td">
      <div className="jx-td-metrics">
        {metrics.map((metric) => (
          <div className="jx-td-metric" key={metric.label}>
            <span className="jx-td-metricLabel">{metric.label}</span>
            <span className="jx-td-metricValue">{metric.value}</span>
          </div>
        ))}
      </div>

      {missingSlippage > 0 && (
        <span className="jx-td-sectionMeta">
          {t('tdMissingSlippage', { count: missingSlippage })}
        </span>
      )}
      <section className="jx-td-ledger">
        <div className="jx-td-toolbar">
          <div className="jx-td-ledgerTitle">
            <span className="jx-td-sectionTitle">{t('tdLedgerTitle')}</span>
            <span className="jx-td-sectionMeta">
              {t('tdFilteredCount', { count: filteredTrades.length })}
            </span>
          </div>
          <div className="jx-td-filters">
            <Select
              className="jx-td-instrumentFilter"
              allowClear
              showSearch
              size="small"
              value={instrument}
              placeholder={t('tdFilterInstrument')}
              optionFilterProp="label"
              onChange={setInstrument}
              options={instrumentCounts.map(([code, count]) => ({
                value: code,
                label: `${names[code] ?? code} · ${code} (${count})`,
              }))}
            />
            <Select
              className="jx-td-compactFilter"
              allowClear
              size="small"
              value={side}
              placeholder={t('tdFilterSide')}
              onChange={setSide}
              options={[
                { value: 'buy', label: t('sideBuy') },
                { value: 'sell', label: t('sideSell') },
              ]}
            />
            <Select
              className="jx-td-compactFilter"
              allowClear
              size="small"
              value={assetType}
              placeholder={t('tdFilterAsset')}
              onChange={setAssetType}
              options={[
                { value: 'stock', label: t('assetStock') },
                { value: 'etf', label: t('assetEtf') },
              ]}
            />
            {filtersActive && (
              <Button
                size="small"
                type="text"
                onClick={() => {
                  setInstrument(undefined);
                  setSide(undefined);
                  setAssetType(undefined);
                }}
              >
                {t('tdClearFilters')}
              </Button>
            )}
          </div>
        </div>

        <Table<TradeRecord>
          className="jx-td-list"
          rowClassName="jx-td-row"
          size="small"
          rowKey={(_trade, index) => String(index)}
          dataSource={filteredTrades}
          scroll={{ x: 1080, y: 'clamp(180px, 44dvh, 420px)' }}
          pagination={
            filteredTrades.length > 50 ? { defaultPageSize: 50, hideOnSinglePage: true } : false
          }
          locale={{ emptyText: t('tdNoMatchingTrades') }}
          columns={[
            {
              title: t('tdColInstrument'),
              key: 'instrument',
              width: 156,
              fixed: 'start',
              sorter: (left, right) =>
                compareTableValues(names[left.code] ?? left.code, names[right.code] ?? right.code),
              render: (_, trade) => (
                <span className="jx-td-inst">
                  <span className="jx-td-instName" title={names[trade.code]}>
                    {names[trade.code] ?? trade.code}
                  </span>
                  <span className="jx-td-instMeta">
                    {names[trade.code] && <span className="jx-td-instCode">{trade.code}</span>}
                    <span className="jx-td-instType">
                      {t(assetTypeKey(normalizedAssetType(trade)))}
                    </span>
                  </span>
                </span>
              ),
            },
            {
              title: t('tdColDate'),
              dataIndex: 'date',
              width: 124,
              sorter: (left, right) => left.date.localeCompare(right.date),
              render: formatDate,
            },
            {
              title: t('tdColSide'),
              dataIndex: 'side',
              width: 86,
              sorter: (left, right) => left.side.localeCompare(right.side),
              render: (side) => t(side === 'buy' ? 'sideBuy' : 'sideSell'),
            },
            ...[
              {
                key: 'quantity',
                title: t('tdColQuantity'),
                value: (trade: TradeRecord) => trade.realShares ?? trade.shares,
              },
              {
                key: 'price',
                title: t('tdColPrice'),
                value: (trade: TradeRecord) => trade.realPrice ?? trade.price,
              },
              {
                key: 'amount',
                title: t('tdColAmount'),
                value: (trade: TradeRecord) => trade.amount,
              },
              { key: 'fee', title: t('tdColFee'), value: (trade: TradeRecord) => trade.fee },
              {
                key: 'slippage',
                title: t('tdColSlippage'),
                value: (trade: TradeRecord) => trade.slippageCost,
              },
            ].map(({ key, title, value }) => ({
              key,
              title,
              align: 'right' as const,
              width: key === 'amount' ? 170 : 136,
              sorter: (left: TradeRecord, right: TradeRecord, order?: string) =>
                compareTableValues(value(left), value(right), order),
              render: (_: unknown, trade: TradeRecord) => {
                const number = value(trade);
                if (number == null) {
                  return '—';
                }

                return key === 'quantity'
                  ? Math.round(number).toLocaleString()
                  : formatAmount(number);
              },
            })),
          ]}
        />
      </section>
    </div>
  );
}

function normalizedAssetType(trade: TradeRecord): AssetType {
  return trade.assetType ?? 'stock';
}

/**
 * 将成交资产种类映射为本地化标签键。
 *
 * Map a fill's asset type to its localized label key.
 */
function assetTypeKey(assetType: AssetType): 'assetStock' | 'assetEtf' {
  switch (assetType) {
    case 'stock':
      return 'assetStock';
    case 'etf':
      return 'assetEtf';
  }
}

function formatDate(date: string): string {
  return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
}

function formatAmount(value: number) {
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatYuan(value: number) {
  return '¥' + formatAmount(value);
}
