import { App, Button } from 'antd';
import classNames from 'classnames';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { StrategyCard } from '@jixie/shared';
import './strategy-card.css';

/**
 * 展示已保存策略的名称、最近净值缩略图与关键绩效。
 *
 * One saved-strategy card: name + a lightweight SVG sparkline of its last run's equity curve + headline
 * metrics. Click opens the strategy; the trash button (when onDelete is given) confirms then deletes.
 */
export function StrategyCardView({
  card,
  active,
  onOpen,
  onDelete,
}: {
  card: StrategyCard;
  active?: boolean;
  onOpen: (id: string) => void;
  onDelete?: (id: string, name: string) => void;
}) {
  const { t } = useTranslation('strategy');
  const { modal } = App.useApp();
  const askDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    modal.confirm({
      focusable: { autoFocusButton: 'cancel' },
      title: t('deleteConfirmTitle'),
      content: t('deleteConfirmContent', { name: card.name }),
      okText: t('delete'),
      okButtonProps: { danger: true },
      cancelText: t('cancel'),
      onOk: () => onDelete?.(card.id, card.name),
    });
  };
  return (
    <div
      className={classNames('jx-sp-card', { 'jx-sp-card--active': active })}
      onClick={() => onOpen(card.id)}
    >
      <div className="jx-sp-head">
        <button type="button" className="jx-sp-name" aria-current={active ? 'page' : undefined}>
          {card.name}
        </button>
        {onDelete && (
          <Button
            type="text"
            size="small"
            className="jx-sp-del"
            icon={<FontAwesomeIcon icon={faTrashCan} />}
            aria-label={t('delete')}
            onClick={askDelete}
          />
        )}
      </div>
      {card.snapshot ? (
        <>
          <Sparkline data={card.snapshot.spark} />
          <div className="jx-sp-metrics">
            <span
              className={classNames({
                'text-up': card.snapshot.totalReturn > 0,
                'text-down': card.snapshot.totalReturn < 0,
              })}
            >
              {card.snapshot.totalReturn > 0 && '+'}
              {(card.snapshot.totalReturn * 100).toFixed(1)}%
            </span>
            <span className="jx-sp-muted">SR {card.snapshot.sharpe.toFixed(2)}</span>
            <span className="jx-sp-muted">
              {t('tradesUnit', { count: card.snapshot.trades.toLocaleString() })}
            </span>
          </div>
        </>
      ) : (
        <div className="jx-sp-noRun">{t('notBacktested')}</div>
      )}
      <div className="jx-sp-date">{dayjs(card.updatedAt).format('MM-DD HH:mm')}</div>
    </div>
  );
}

/**
 * 将净值缩放到卡片范围，绘制轻量 SVG 缩略曲线。
 *
 * A lightweight equity-curve thumbnail (plain SVG polyline, scaled to the card).
 */
function Sparkline({ data }: { data: number[] }) {
  if (data.length < 2) {
    return <div className="jx-sp-spark" />;
  }
  const min = Math.min(...data);
  const max = Math.max(...data);
  const W = 240;
  const H = 48;
  const range = max - min || 1;
  const pts = data
    .map(
      (v, i) =>
        `${((i / (data.length - 1)) * W).toFixed(1)},${(H - ((v - min) / range) * H).toFixed(1)}`,
    )
    .join(' ');
  return (
    <svg className="jx-sp-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <polyline
        points={pts}
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
