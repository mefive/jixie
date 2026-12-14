import { SdkNavigation } from './sdk-navigation';
import { useSearchParams } from 'react-router-dom';
import { ResearchSdk } from './research-sdk';
import { useEffect, useState, type ReactNode } from 'react';
import classNames from 'classnames';
import { localeStore } from '@src/i18n/locale-store';
import { PublicDocsHeader } from '@src/components/public-docs-header';
import { OHLC_FIELDS, LINKABLE_TYPES, TIMEFRAME_METHODS, type SdkEntry } from '@jixie/shared';
import { complex } from './complex';
import './sdk-doc.css';

/**
 * 展示策略及因子 SDK 参考与锚点导航，供作者查询契约。
 *
 * Render strategy and factor SDK references with navigable contract anchors.
 */
export const Sdk = complex.component(() => {
  const store = complex.useStore();
  const [searchParameters] = useSearchParams();
  const lang = localeStore.locale;
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en);

  const groups = store.groups;
  const active = useScrollSpy([
    'overview',
    'StrategyCtx',
    ...store.entries.map((entry) => entry.name),
    'TimeframeSeries',
    'OhlcBar',
  ]);

  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) {
      document.getElementById(id)?.scrollIntoView();
    }
  }, []);

  if (searchParameters.get('runtime') === 'research') {
    return <ResearchSdk />;
  }

  return (
    <div className="jx-docs">
      <PublicDocsHeader current="sdk" />

      <div className="jx-docs-layout">
        <SdkNavigation label={t('策略 SDK 目录', 'Strategy SDK index')}>
          <a className="jx-docs-navLink" href="?runtime=research">
            Research Python SDK
          </a>
          <a className={navCls('overview', active)} href="#overview">
            {t('概览', 'Overview')}
          </a>
          {groups.map(([group, entries]) => (
            <div className="jx-docs-navGroup" key={group}>
              <div className="jx-docs-navGroupTitle">
                {lang === 'en' ? (englishGroups[group] ?? group) : group}
              </div>
              {entries.map((e) => (
                <a
                  key={`${e.iface}.${e.name}`}
                  className={navCls(e.name, active)}
                  href={`#${e.name}`}
                >
                  {e.name}
                </a>
              ))}
            </div>
          ))}
          <div className="jx-docs-navGroup">
            <div className="jx-docs-navGroupTitle">
              {t('数据类型 TimeframeSeries', 'Type TimeframeSeries')}
            </div>
            <a className={navCls('TimeframeSeries', active)} href="#TimeframeSeries">
              TimeframeSeries
            </a>
          </div>
          <div className="jx-docs-navGroup">
            <div className="jx-docs-navGroupTitle">{t('数据类型 OhlcBar', 'Type OhlcBar')}</div>
            <a className={navCls('OhlcBar', active)} href="#OhlcBar">
              OhlcBar
            </a>
          </div>
        </SdkNavigation>

        <main className="jx-docs-main">
          <div className="jx-docs-eyebrow">{t('框架', 'Framework')}</div>
          <h1 className="jx-docs-title">{t('策略 SDK', 'Strategy SDK')}</h1>
          <p className="jx-docs-abstract">
            {t(
              '使用 TypeScript 编写策略时，回测引擎会在每个交易日调用 onBar(ctx)。ctx 提供当前回测日可用的数据。编写策略时，仍需检查数据在当时是否已经公布，避免使用未来信息。',
              'In TypeScript backtests the engine calls onBar(ctx) on each trading day. The context provides data as of the simulated date. Check when inputs became available to avoid look-ahead bias.',
            )}
          </p>

          <section id="overview" className="jx-docs-section">
            <h2 className="jx-docs-h2">{t('概览', 'Overview')}</h2>
            <p className="jx-docs-p">
              {t(
                '使用 export default defineStrategy({ onBar(ctx) {…} }) 定义策略。运行环境提供 defineStrategy 和 ctx，无需编写 import 语句。',
                'Define a strategy with export default defineStrategy({ onBar(ctx) {…} }). The runtime supplies defineStrategy and ctx. No imports are needed.',
              )}
            </p>
            <pre className="jx-docs-code">{t(QUICKSTART.zh, QUICKSTART.en)}</pre>

            <h3 className="jx-docs-h3">{t('回测引擎的交易规则', 'Enforced by the engine')}</h3>
            <dl className="jx-docs-rules">
              {ENGINE_RULES.map((r) => (
                <div className="jx-docs-rule" key={r.zh[0]}>
                  <dt className="jx-docs-ruleK">{t(r.zh[0], r.en[0])}</dt>
                  <dd className="jx-docs-ruleV">{t(r.zh[1], r.en[1])}</dd>
                </div>
              ))}
            </dl>

            <h3 className="jx-docs-h3">{t('横截面选股例子', 'Cross-sectional example')}</h3>
            <pre className="jx-docs-code">{t(XSECTION.zh, XSECTION.en)}</pre>
          </section>

          <section id="StrategyCtx" className="jx-docs-section">
            <div className="jx-docs-eyebrow">{t('数据类型', 'Type')}</div>
            <h2 className="jx-docs-h2">StrategyCtx</h2>
            <p className="jx-docs-p">
              {t(
                'StrategyCtx 是 onBar(ctx) 中 ctx 的类型。使用 ctx 读取当前回测日的行情和指标，通过 ctx.stock 查询账户和提交订单。ctx.portfolio.equity 表示现金账户总权益。',
                'The type of ctx in onBar(ctx) — the entry through which a strategy reads data and places orders each bar. Read market data through ctx, use ctx.stock for accounts and orders, and ctx.portfolio.equity for cash-account equity; ctx is always bound to "today" (no date arg).',
              )}
            </p>
          </section>

          <p className="jx-docs-p">
            {t(
              '初始资金全部计入股票和 ETF 共用的现金账户。stock.equity 表示账户权益，stock.availableCash 表示可用现金。同一交易日内，增量订单会累加，目标仓位以最后一次设置为准。两种方式不能混用。closePosition 会覆盖该标的之前的普通订单，之后再提交增量订单会报错。长期有效的条件单单独处理。旧策略如引用已停用的期货数据、交易或账户接口，重新运行时会报错，历史报告不受影响。',
              'stock.equity is cash-account equity and stock.availableCash is its spendable cash. All initial capital belongs to this account. Deltas accumulate and later targets replace earlier targets; target books conflict with deltas. closePosition replaces earlier ordinary orders for its code and rejects later deltas. Persistent conditions remain separate. Futures data, trading and account declarations are retired; old source fails when rerun. Historical reports are unchanged.',
            )}
          </p>

          {groups.map(([group, entries]) => (
            <section className="jx-docs-section" id={typeAnchor(entries[0].iface)} key={group}>
              <h2 className="jx-docs-h2">
                {lang === 'en' ? (englishGroups[group] ?? group) : group}
              </h2>
              {entries.map((e) => (
                <article id={e.name} className="jx-docs-symbol" key={`${e.iface}.${e.name}`}>
                  <div className="jx-docs-symKind">{t(kindZh(e.iface), kindEn(e.iface))}</div>
                  <h3 className="jx-docs-symName">{e.name}</h3>
                  <p className="jx-docs-symAbstract">{t(e.zh, e.en)}</p>
                  <div className="jx-docs-declLabel">{t('声明', 'Declaration')}</div>
                  <Declaration
                    prefix={
                      e.iface === 'StrategyCtx'
                        ? 'ctx.'
                        : e.iface === 'StockAccount'
                          ? 'ctx.stock.'
                          : ''
                    }
                    sig={e.sig}
                  />
                </article>
              ))}
            </section>
          ))}

          <section className="jx-docs-section" id="TimeframeSeries">
            <h2 className="jx-docs-h2">{t('数据类型 TimeframeSeries', 'Type TimeframeSeries')}</h2>
            <p className="jx-docs-p">
              {t(
                'ctx.weekly(code) / ctx.monthly(code) 返回的已完成周期序列。窗口从旧到新，指标数据不足时返回 null。',
                'The completed-period series returned by ctx.weekly(code) / ctx.monthly(code). Windows are oldest-to-newest; indicators return null when data is insufficient.',
              )}
            </p>
            {TIMEFRAME_METHODS.map((method) => (
              <article className="jx-docs-symbol" key={method.name}>
                <div className="jx-docs-symKind">{t('实例方法', 'Instance Method')}</div>
                <h3 className="jx-docs-symName">{method.name}</h3>
                <p className="jx-docs-symAbstract">{t(method.zh, method.en)}</p>
                <div className="jx-docs-declLabel">{t('声明', 'Declaration')}</div>
                <Declaration prefix="" sig={method.sig} />
              </article>
            ))}
          </section>

          <section className="jx-docs-section" id="OhlcBar">
            <h2 className="jx-docs-h2">
              {t('数据类型 OhlcBar（K 线字段）', 'Type OhlcBar (bar fields)')}
            </h2>
            <p className="jx-docs-p">
              {t(
                'ctx.bars() 返回的每根 K 线包含后复权开盘价、最高价、最低价、收盘价，以及成交量和成交额。',
                'The unit ctx.bars() returns — adjusted OHLC + volume/turnover.',
              )}
            </p>
            <dl className="jx-docs-rules">
              {OHLC_FIELDS.map((f) => (
                <div className="jx-docs-rule" key={f.name}>
                  <dt className="jx-docs-ruleK jx-docs-mono">
                    {f.name}: {f.type}
                  </dt>
                  <dd className="jx-docs-ruleV">{t(f.zh, f.en)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </main>
      </div>
    </div>
  );
}, 'Sdk');

// —— Subcomponents / helpers ——

// A signature rendered as a Declaration block — member name emphasized, types (BarRow/OhlcBar/Universe)
// rendered as links to their doc section.

/**
 * 按成员签名渲染类型引用和文档锚点。
 *
 * Render member signatures with type references and documentation anchors.
 */
function Declaration({ prefix, sig }: { prefix: string; sig: string }) {
  const paren = sig.search(/[(:]/); // method '(' or field ':'
  const name = paren < 0 ? sig : sig.slice(0, paren);
  const rest = paren < 0 ? '' : sig.slice(paren);
  return (
    <pre className="jx-docs-decl">
      <code>
        <span className="jx-docs-declMuted">{prefix}</span>
        <span className="jx-docs-declName">{name}</span>
        <span className="jx-docs-declMuted">{linkifyTypes(rest)}</span>
      </code>
    </pre>
  );
}

const TYPE_RE = new RegExp(`\\b(${LINKABLE_TYPES.join('|')})\\b`, 'g');

/**
 * 为类型引用添加文档内链接，供 SDK 阅读时跳转定义。
 *
 * Link recognized type references to their SDK documentation anchors.
 */
function linkifyTypes(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  TYPE_RE.lastIndex = 0;
  while ((m = TYPE_RE.exec(text))) {
    if (m.index > last) {
      out.push(text.slice(last, m.index));
    }
    out.push(
      <a className="jx-docs-typeLink" href={`#${m[1]}`} key={m.index}>
        {m[1]}
      </a>,
    );
    last = m.index + m[1].length;
  }
  if (last < text.length) {
    out.push(text.slice(last));
  }
  return out;
}

// A type that has its own doc section anchor (so a Declaration link / the editor can jump to it).
function typeAnchor(iface: SdkEntry['iface']): string | undefined {
  return iface === 'Universe' || iface === 'BarRow' ? iface : undefined;
}

const kindZh = (i: SdkEntry['iface']) =>
  i === 'Universe' ? '链式方法' : i === 'BarRow' ? '字段' : '实例方法';
const kindEn = (i: SdkEntry['iface']) =>
  i === 'Universe' ? 'Chain Method' : i === 'BarRow' ? 'Property' : 'Instance Method';

function navCls(id: string, active: string): string {
  return classNames('jx-docs-navLink', { 'jx-docs-navLink--on': id === active });
}

// Highlight the symbol nearest the top of the viewport as the reader scrolls (Apple-style scroll-spy).
function useScrollSpy(ids: string[]): string {
  const [active, setActive] = useState('');
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    const obs = new IntersectionObserver(
      (entries) => {
        const onscreen = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (onscreen[0]) {
          setActive(onscreen[0].target.id);
        }
      },
      { rootMargin: '-72px 0px -72% 0px' },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return active;
}

const ENGINE_RULES: { zh: [string, string]; en: [string, string] }[] = [
  {
    zh: ['整手', '买入数量以实际股数为准，按每手 100 股向下取整。'],
    en: ['Lot size', 'Buy quantities are rounded down to lots of 100 unadjusted shares.'],
  },
  {
    zh: ['涨跌停', '开盘涨停时无法买入，开盘跌停时无法卖出。之后是否再次下单取决于策略规则。'],
    en: [
      'Price limits',
      'Ordinary buys cannot fill at the upper limit on the open, nor sells at the lower limit. Further orders depend on the strategy.',
    ],
  },
  {
    zh: [
      'T+1 / 停牌',
      '当日买入的股票从下一交易日起可卖出。停牌期间无法成交。普通订单在下一交易日开盘时尝试撮合。',
    ],
    en: [
      'T+1 / suspension',
      'Stocks bought today can be sold from the next trading day. Suspended instruments cannot trade. Ordinary orders are evaluated at the next open.',
    ],
  },
  {
    zh: [
      '复权 / 成本',
      '按后复权价格计算收益。默认佣金为成交额的 0.025%，每笔最低 5 元。股票交易另收双边过户费，卖出股票时收取 0.05% 的印花税。',
    ],
    en: [
      'Adjustment / costs',
      'Returns use adjusted prices. Default commission is 0.025% with a CNY 5 minimum per trade. Stocks also incur transfer fees on both sides and 0.05% stamp duty on sales.',
    ],
  },
];

const QUICKSTART = {
  zh: `// 单只:收盘价上穿 20 日均线满仓买入、下穿清仓
export default defineStrategy({
  name: 'MA20 突破',
  watch: ['600519.SH'],
  onBar(ctx) {
    const c = '600519.SH';
    const px = ctx.price(c), ma = ctx.sma(c, 20);
    if (px == null || ma == null) return;
    if (px > ma && ctx.stock.adjustedShares(c) === 0) ctx.stock.orderAdjustedShares(c, Math.floor(ctx.stock.availableCash / px));
    else if (px < ma && ctx.stock.adjustedShares(c) > 0) ctx.stock.closePosition(c);
  },
});`,
  en: `// Single name: buy full size when the close crosses above the 20-day MA, exit when it crosses below
export default defineStrategy({
  name: 'MA20 breakout',
  watch: ['600519.SH'],
  onBar(ctx) {
    const c = '600519.SH';
    const px = ctx.price(c), ma = ctx.sma(c, 20);
    if (px == null || ma == null) return;
    if (px > ma && ctx.stock.adjustedShares(c) === 0) ctx.stock.orderAdjustedShares(c, Math.floor(ctx.stock.availableCash / px));
    else if (px < ma && ctx.stock.adjustedShares(c) > 0) ctx.stock.closePosition(c);
  },
});`,
};

const XSECTION = {
  zh: `// 每月:沪深300 里 ROE>15 且最便宜的 30 只,等权
let last = '';
export default defineStrategy({
  name: 'EP · 沪深300优质',
  async onBar(ctx) {                       // 用了 universe 必须 async
    if (ctx.period('monthly') === last) return;
    last = ctx.period('monthly');
    const picks = (await ctx.universe('000300.SH'))
      .where(b => (b.roe ?? 0) > 15 && b.peTtm != null && b.peTtm > 0)
      .rankBy(b => 1 / b.peTtm)
      .top(30);
    ctx.stock.equalWeight(picks);
  },
});`,
  en: `// Monthly: from CSI 300, the 30 cheapest names with ROE>15, equal-weighted
let last = '';
export default defineStrategy({
  name: 'EP · CSI 300 quality',
  async onBar(ctx) {                       // async is required once you use universe()
    if (ctx.period('monthly') === last) return;
    last = ctx.period('monthly');
    const picks = (await ctx.universe('000300.SH'))
      .where(b => (b.roe ?? 0) > 15 && b.peTtm != null && b.peTtm > 0)
      .rankBy(b => 1 / b.peTtm)
      .top(30);
    ctx.stock.equalWeight(picks);
  },
});`,
};

const englishGroups: Record<string, string> = {
  '选股链 Universe': 'Universe',
  '数据 / 选股': 'Data and screening',
  '行情 / 序列': 'Prices and series',
  '指标(需 K 线已加载)': 'Indicators (bars required)',
  '业务类型 BarRow(整行字段)': 'BarRow fields',
  仓位管理: 'Position sizing',
  条件单: 'Conditional orders',
  '调度 / 持仓 / 下单': 'Scheduling, positions and orders',
};
