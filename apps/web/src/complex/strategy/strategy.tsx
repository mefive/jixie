import { useMediaQuery } from '@src/styles/use-media-query';
import { Workbench, ReportHeader } from '@src/components/workbench';
import type { ResearchDataReferenceV1 } from '@jixie/shared';
import { EmbeddedAnalysisToolbar } from '@src/components/embedded-analysis/embedded-analysis-toolbar';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type {
  AllocationAnalysis,
  AllocationCorrelationAnalysis,
  ChatMessage,
  StrategyLanguage,
} from '@jixie/shared';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames';
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  InputNumber,
  Modal,
  Drawer,
  Segmented,
  Select,
  Splitter,
  Table,
  Tabs,
} from 'antd';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import {
  faPaperPlane,
  faCheck,
  faPlay,
  faPlus,
  faFlask,
  faSpinner,
  faUpRightFromSquare,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { LoaderButton } from '@src/components/loader-button';
import { LogView } from '@src/components/log-view';
import { MessageParts } from '@src/components/message-parts';
import { ToolTrace } from '@src/components/tool-trace';
import { AgentPending } from '@src/components/agent-pending';
import { AgentTrace } from '@src/components/agent-trace';
import type { AgentTurnStream } from '@src/components/agent-turn-stream';
import type { AgentToolTraceItem } from '@src/api/agent';
import { complex } from './complex';
import { MonthlyReturns } from './monthly-returns';
import { ParameterScanButton, ParameterScanPanel } from './parameter-scan';
import { StrategyCardView } from './strategy-card';
import { readRecents } from './recents';
import './strategy.css';

// Our dates are 'YYYYMMDD' strings; enable dayjs to parse that format for the DatePicker.
dayjs.extend(customParseFormat);
const ymd = (s: string) => (s ? dayjs(s, 'YYYYMMDD') : null);
const formatYmd = (date: string) =>
  date ? `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}` : '—';

const NavChart = lazy(() => import('./nav-chart'));
const CodeEditor = lazy(() => import('./code-editor'));
const TradeDetail = lazy(() => import('./trade-detail'));
const AllocationCorrelationCharts = lazy(() => import('./allocation-correlation-charts'));

/**
 * 组合策略编辑、Agent、回测配置及最近结果，形成策略研究工作台。
 *
 * Compose strategy editing, agent conversation, backtest settings and latest results.
 */
export const Strategy = complex.component(() => {
  const store = complex.useStore();
  const { t } = useTranslation('strategy');
  const [heroDismissed, setHeroDismissed] = useState(false); // "write code directly" escape from the new-strategy hero
  const [newModalOpen, setNewModalOpen] = useState(false); // New → prompt modal (not the full hero)
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null); // dirty → confirm before discarding
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Warn on refresh / tab-close when there are unrun edits vs. the persisted config (`edited`, not
  // `dirty` — a just-opened never-run strategy is dirty-but-not-edited and must not false-warn).
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (store.edited) {
        e.preventDefault();
        e.returnValue = ''; // required for the browser's native "leave?" prompt
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Guard an in-app action that would discard unrun edits (New / switching strategy): confirm when edited.
  const tryLeave = (action: () => void) => {
    if (store.edited) {
      setPendingLeave(() => action);
    } else {
      action();
    }
  };
  const skipFirstUrlSync = useRef(true);

  // store → URL: reflect the loaded strategy as ?id (replace — an auto-save/open shouldn't spam history).
  // This fires after run()/openSaved set savedId; a plain re-render, no remount.
  useEffect(() => {
    const savedId = store.savedId ?? '';
    if (savedId && (searchParams.get('id') ?? '') !== savedId) {
      setSearchParams({ id: savedId }, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.savedId]);

  // URL → store: external navigation (a recent-visit card, My strategies, browser back/forward) loads into the SAME
  // store instance — no remount, no flash. Skip the mount run (setup already resolved the initial URL).
  useEffect(() => {
    if (skipFirstUrlSync.current) {
      skipFirstUrlSync.current = false;
      return;
    }
    const id = searchParams.get('id') ?? '';
    const savedId = store.savedId ?? '';
    if (searchParams.has('new')) {
      if (savedId) {
        store.newStrategy();
      }
      return;
    }
    if (id) {
      if (id !== savedId) {
        void store.openSaved(id, searchParams.get('report') || undefined);
      } else if (searchParams.get('report')) {
        void store.viewBacktestReport(searchParams.get('report')!);
      }
      return;
    }
    // bare /strategy (e.g. the backtest-workbench nav): re-open the most recent, else go blank.
    const recent = readRecents()[0] ?? '';
    if (recent && recent !== savedId) {
      void store.openSaved(recent);
    } else if (!recent && savedId) {
      store.newStrategy();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // New → a prompt Modal (not the full new-strategy view). Guard unrun edits (chat saves in real time, but
  // code/params only commit on a run — New or switching away would drop them).
  const openNewModal = () => tryLeave(() => setNewModalOpen(true));
  // Open a saved strategy (from History) — same unrun-edit guard.
  const onOpenStrategy = (id: string) => tryLeave(() => navigate(`/strategy?id=${id}`));
  // From the modal: start a new strategy with a first Agent message, or a blank one to hand-write. Both
  // reset to a fresh strategy and clear the URL (?new=1 keeps the URL sync from auto-opening a recent).
  const startNew = (text: string, language: StrategyLanguage) => {
    setHeroDismissed(true);
    setNewModalOpen(false);
    store.newStrategy(language);
    void store.sendAgent(text);
    navigate('/strategy?new=1', { replace: true });
  };
  const startBlank = (language: StrategyLanguage) => {
    setHeroDismissed(true);
    setNewModalOpen(false);
    store.newStrategy(language);
    navigate('/strategy?new=1', { replace: true });
  };

  // The full-page new-strategy view (hero) shows only on a genuine first visit with nothing recent to auto-open;
  // never while the initial strategy is still loading (that async gap would flash the hero before
  // openSaved resolved). Otherwise New pops the prompt modal over the workbench.
  const showHero =
    !store.initializing && store.isFresh && !heroDismissed && readRecents().length === 0;

  // While the initial strategy loads (`initializing`) the workbench shell renders anyway — panel
  // chrome paints on the first frame and Monaco's lazy chunk starts downloading in parallel with
  // the strategy fetch. A full-page spinner here reads as a flash (spinner → shell → editor pops),
  // and it also serialized the two waits.
  return (
    <div className="jx-strategy">
      {showHero ? (
        <StrategyHero
          onSubmit={(text, language) => {
            store.newStrategy(language);
            setHeroDismissed(true);
            void store.sendAgent(text);
          }}
          onSkip={(language) => {
            store.newStrategy(language);
            setHeroDismissed(true);
          }}
        />
      ) : (
        <Workbench
          className="jx-strategy-body"
          agent={<AgentPanel onNew={openNewModal} onOpenStrategy={onOpenStrategy} />}
          editor={
            <Splitter orientation="vertical">
              <Splitter.Panel min="20%">
                <section className="jx-strategy-editor">
                  <StrategyCode />
                </section>
              </Splitter.Panel>
              <Splitter.Panel defaultSize="28%" min="6%" collapsible>
                <LogDock />
              </Splitter.Panel>
            </Splitter>
          }
          hasReport={!!store.result && !store.running}
          initialPanel="editor"
          identity={store.savedId ?? ''}
          report={(controls) => <ResultTabs controls={controls} />}
        />
      )}

      <NewStrategyModal
        open={newModalOpen}
        onSubmit={startNew}
        onBlank={startBlank}
        onCancel={() => setNewModalOpen(false)}
      />

      <Modal
        open={!!pendingLeave}
        title={t('unrunTitle')}
        onCancel={() => setPendingLeave(null)}
        okText={t('discardChanges')}
        cancelButtonProps={{ autoFocus: true }}
        okButtonProps={{ danger: true }}
        cancelText={t('cancel')}
        onOk={() => {
          const action = pendingLeave;
          setPendingLeave(null);
          action?.();
        }}
      >
        <p>{t('unrunBody')}</p>
      </Modal>
    </div>
  );
}, 'Strategy');

// —— Subcomponents ——

// New-strategy hero: the full-page new-strategy view, shown only on a first visit with no recents. Describe the
// strategy → the Agent writes it → the workbench takes over. Below the prompt, Recent visits tiles the
// last-opened strategies for one-click reopen.

/**
 * 展示初始策略工作台说明与创建入口。
 *
 * Present the initial strategy workspace guidance and creation actions.
 */
const StrategyHero = complex.component(
  ({
    onSubmit,
    onSkip,
  }: {
    onSubmit: (text: string, language: StrategyLanguage) => void;
    onSkip: (language: StrategyLanguage) => void;
  }) => {
    const store = complex.useStore();
    const { t } = useTranslation('strategy');
    const navigate = useNavigate();
    // Snapshot the recent-id order on mount; the card data (name/snapshot) comes from the saved list.
    const [recentIds, setRecentIds] = useState(() => readRecents());
    const cards = store.savedLoader.result ?? [];
    const recentCards = recentIds
      .map((id) => cards.find((card) => card.id === id))
      .filter((card): card is NonNullable<typeof card> => !!card)
      .slice(0, 6);

    return (
      <main className="jx-strategy-hero">
        <div className="jx-strategy-heroInner">
          <h1 className="jx-strategy-heroTitle">{t('heroTitle')}</h1>
          <p className="jx-strategy-heroHint">{t('heroHint')}</p>

          <NewStrategyPrompt
            onSubmit={onSubmit}
            onSkip={onSkip}
            initialText={store.nlText}
            autoFocus
          />

          {recentCards.length > 0 && (
            <div className="jx-strategy-recents">
              <span className="jx-strategy-recentsLabel">{t('recentVisits')}</span>
              <div className="jx-strategy-recentsGrid">
                {recentCards.map((card) => (
                  <StrategyCardView
                    key={card.id}
                    card={card}
                    onOpen={(id) => navigate(`/strategy?id=${id}`)}
                    onDelete={(id) => {
                      store.removeSaved(id);
                      setRecentIds((ids) => ids.filter((existing) => existing !== id));
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    );
  },
  'StrategyHero',
);

// The shared prompt block (hero + New modal): a prompt box + example chips + a "write code directly" escape.
// Local draft (not the store's chat draft) so the modal opens clean. onSubmit fires the first Agent turn.

/**
 * 收集新策略研究问题并进入持久化作者会话。
 *
 * Collect a new strategy question and start a persistent authoring conversation.
 */
const NewStrategyPrompt = complex.component(
  ({
    onSubmit,
    onSkip,
    initialText,
    autoFocus,
  }: {
    onSubmit: (text: string, language: StrategyLanguage) => void;
    onSkip: (language: StrategyLanguage) => void;
    initialText?: string;
    autoFocus?: boolean;
  }) => {
    const { t } = useTranslation('strategy');
    const [text, setText] = useState(initialText ?? '');
    const [language, setLanguage] = useState<StrategyLanguage>('typescript');
    useEffect(() => {
      if (initialText) {
        // Published-Factor prefill arrives asynchronously after the hero's first paint. Preserve any
        // text the user has already entered instead of replacing an in-progress draft.
        setText((current) => current || initialText);
      }
    }, [initialText]);
    const submit = () => {
      const trimmed = text.trim();
      if (trimmed) {
        onSubmit(trimmed, language);
      }
    };
    return (
      <>
        <div className="jx-strategy-newLanguage">
          <span>{t('strategyLanguage')}</span>
          <Segmented
            size="small"
            value={language}
            options={[
              { label: 'TypeScript', value: 'typescript' },
              { label: 'Python', value: 'python' },
            ]}
            onChange={(value) => setLanguage(value as StrategyLanguage)}
          />
        </div>
        <div className="jx-strategy-heroBox">
          <PromptBox
            className="jx-strategy-heroInput"
            value={text}
            onChange={setText}
            onSubmit={submit}
            placeholder={t('promptPlaceholder')}
            variant="borderless"
            autoFocus={autoFocus}
          />
          <Button
            type="primary"
            shape="circle"
            className="jx-strategy-heroSend"
            aria-label={t('sendPrompt')}
            title={t('sendPrompt')}
            icon={<FontAwesomeIcon icon={faPaperPlane} />}
            disabled={!text.trim()}
            onClick={submit}
          />
        </div>

        <div className="jx-strategy-examples">
          <span className="jx-strategy-examplesLabel">{t('examplesLabel')}</span>
          {EXAMPLE_PROMPTS.map((ex) => (
            <Button
              key={ex.labelKey}
              size="small"
              onClick={() => onSubmit(t(ex.promptKey), language)}
            >
              {t(ex.labelKey)}
            </Button>
          ))}
        </div>

        <div className="jx-strategy-heroLinks">
          <button type="button" className="jx-strategy-heroSkip" onClick={() => onSkip(language)}>
            {t('writeCodeDirectly')}
          </button>
        </div>
      </>
    );
  },
  'NewStrategyPrompt',
);

// New → a prompt modal (ported from the hero) over the workbench, instead of the full new-strategy view.

/**
 * 呈现策略创建入口并将用户选择交给 store。
 *
 * Present strategy creation choices and dispatch them through the store.
 */
function NewStrategyModal({
  open,
  onSubmit,
  onBlank,
  onCancel,
}: {
  open: boolean;
  onSubmit: (text: string, language: StrategyLanguage) => void;
  onBlank: (language: StrategyLanguage) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation('strategy');
  return (
    <Modal
      open={open}
      onCancel={onCancel}
      footer={null}
      title={t('heroTitle')}
      width={620}
      destroyOnHidden
    >
      <div className="jx-strategy-newModal">
        <p className="jx-strategy-heroHint">{t('newModalHint')}</p>
        <NewStrategyPrompt onSubmit={onSubmit} onSkip={onBlank} autoFocus />
      </div>
    </Modal>
  );
}

/**
 * 展示策略 Agent 会话与运行状态。
 *
 * Present strategy agent conversation and execution state.
 */
const AgentPanel = complex.component(
  ({ onNew, onOpenStrategy }: { onNew: () => void; onOpenStrategy: (id: string) => void }) => {
    const { t } = useTranslation('strategy');
    const [tab, setTab] = useState('agent');
    return (
      <div className="jx-strategy-agent">
        <Tabs
          className="jx-strategy-agentTabs"
          size="small"
          activeKey={tab}
          onChange={setTab}
          tabBarExtraContent={
            <Button
              size="small"
              type="text"
              icon={<FontAwesomeIcon icon={faPlus} />}
              onClick={onNew}
            >
              {t('newButton')}
            </Button>
          }
          items={[
            { key: 'agent', label: t('assistant'), children: <AgentChat /> },
            {
              key: 'history',
              label: t('historyTab'),
              children: <HistoryList onOpen={onOpenStrategy} />,
            },
          ]}
        />
      </div>
    );
  },
  'AgentPanel',
);

/**
 * 呈现策略对话历史、流式响应和输入控制。
 *
 * Render strategy history, streamed replies and input controls.
 */
const AgentChat = complex.component(() => {
  const store = complex.useStore();
  const { t } = useTranslation('strategy');
  const [includeReport, setIncludeReport] = useState(true);
  const [references, setReferences] = useState<ResearchDataReferenceV1[]>([]);
  useEffect(() => {
    setReferences([]);
    setIncludeReport(true);
  }, [store.savedId]);
  return (
    <div className="jx-strategy-chat">
      <div className="jx-strategy-agentName">{store.name || t('agentUnsavedName')}</div>
      <ChatLog
        currentCode={store.code}
        currentLanguage={store.language}
        onAcceptCodeChange={(proposal) => store.acceptCodeChange(proposal)}
        codeChangeBusy={store.codeChangeLoader.loading}
        codeChangeError={store.codeChangeLoader.errorObject?.message}
        messages={store.chatMessages}
        sending={store.sending}
        quiet={store.initializing}
        stream={store.turnStream}
      />
      <div className="jx-strategy-chatInput">
        <EmbeddedAnalysisToolbar
          key={store.savedId ?? 'unsaved'}
          host={store.savedId ? { type: 'strategy', id: store.savedId } : undefined}
          reportId={store.result ? store.activeBacktestReportId : undefined}
          includeReport={includeReport}
          onIncludeReportChange={setIncludeReport}
          references={references}
          onReferencesChange={setReferences}
          disabled={store.sending}
        />
        <PromptBox
          className="jx-strategy-chatBox"
          value={store.nlText}
          onChange={(v) => store.setField('nlText', v)}
          onSubmit={() => void store.sendAgent(store.nlText, includeReport, references)}
          placeholder={t('chatPlaceholder')}
          variant="borderless"
          autoSize={{ minRows: 3, maxRows: 10 }}
        />
        <Button
          className="jx-strategy-send"
          disabled={!store.nlText.trim() || store.sending}
          onClick={() => void store.sendAgent(store.nlText, includeReport, references)}
        >
          {t('sendPrompt')}
        </Button>
      </div>
    </div>
  );
}, 'AgentChat');

/**
 * 报告始终显示当次回测的区间与本金，设置抽屉保留尚未运行的改动。
 *
 * Show the report's own dates and capital while the drawer retains draft settings.
 */
const RunConfig = complex.component(
  ({ controls, onRun }: { controls: ReactNode; onRun: () => void }) => {
    const store = complex.useStore();
    const { t } = useTranslation('strategy');
    const [open, setOpen] = useState(false);
    const [logs, setLogs] = useState(false);
    const mobile = useMediaQuery('(width < 600px)');
    const result = store.result;
    const settings = result ?? store;
    const summary = t('runSummary', {
      start: formatYmd(settings.start),
      end: formatYmd(settings.end),
      capital: (settings.initialCash / 10000).toLocaleString(),
    });
    const run = () => {
      setOpen(false);
      onRun();

      return store.run();
    };

    const unchanged = !store.dirty && !store.running;
    const action = (
      <LoaderButton
        type="primary"
        className="jx-strategy-runBtn"
        icon={<FontAwesomeIcon icon={faPlay} />}
        loading={store.running}
        disabled={unchanged || store.running}
        action={run}
      >
        {t('runBacktest')}
      </LoaderButton>
    );

    return (
      <div className="jx-strategy-runConfig">
        <ReportHeader
          title={store.name || t('agentUnsavedName')}
          status={
            store.running
              ? t('runningCalc')
              : result &&
                !store.error && (
                  <>
                    <FontAwesomeIcon icon={faCheck} /> {t('reportReady')}
                  </>
                )
          }
          actions={
            <>
              {controls}
              <Button className="jx-strategy-runEditBtn" onClick={() => setOpen(true)}>
                {t('runEditParameters')}
              </Button>
              {action}
              {unchanged && <span className="jx-strategy-runHint">{t('runDisabledHint')}</span>}
            </>
          }
          summary={summary}
          onSettings={() => setOpen(true)}
          extra={
            <>
              <button type="button" className="jx-workbench-link" onClick={() => setLogs(true)}>
                {t('logTab')}
              </button>
              {store.language === 'typescript' && <ParameterScanButton />}
              {store.activeBacktestReportId && result && (
                <Button
                  type="link"
                  size="small"
                  data-testid="backtest-report-open-research"
                  disabled={store.running}
                  icon={<FontAwesomeIcon icon={faFlask} />}
                  href={`/research?backtestReport=${encodeURIComponent(store.activeBacktestReportId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t('openResultResearch')}
                </Button>
              )}
            </>
          }
        />
        <Drawer
          size={440}
          title={t('runParameters')}
          open={open}
          onClose={() => setOpen(false)}
          footer={
            <div className="jx-strategy-drawerActions">
              {unchanged && <span>{t('runDisabledHint')}</span>}
              {action}
            </div>
          }
        >
          <div className="jx-strategy-runPanel">
            <label className="jx-strategy-runPanelField">
              <span className="jx-strategy-runLabel">{t('runStart')}</span>
              <DatePicker
                size="small"
                className="jx-strategy-runPanelControl"
                value={ymd(store.start)}
                format="YYYY-MM-DD"
                allowClear={false}
                onChange={(date) => store.setField('start', date ? date.format('YYYYMMDD') : '')}
              />
            </label>
            <label className="jx-strategy-runPanelField">
              <span className="jx-strategy-runLabel">{t('runEnd')}</span>
              <DatePicker
                size="small"
                className="jx-strategy-runPanelControl"
                value={ymd(store.end)}
                format="YYYY-MM-DD"
                allowClear={false}
                onChange={(date) => store.setField('end', date ? date.format('YYYYMMDD') : '')}
              />
            </label>
            <label className="jx-strategy-runPanelField">
              <span className="jx-strategy-runLabel">{t('runCapital')}</span>
              <InputNumber
                controls={!mobile}
                size="small"
                className="jx-strategy-runPanelControl"
                addonAfter={t('unitWan')}
                value={store.initialCash / 10000}
                min={1}
                step={10}
                formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={(value) => Number((value ?? '').replace(/,/g, ''))}
                onChange={(value) => store.setField('initialCash', (value ?? 0) * 10000)}
              />
            </label>
            <label className="jx-strategy-runPanelField">
              <span className="jx-strategy-runLabel">{t('runSlippageBps')}</span>
              <InputNumber
                controls={!mobile}
                size="small"
                className="jx-strategy-runPanelControl"
                value={store.cost.slippageBps}
                min={0}
                max={10_000}
                step={1}
                addonAfter="bp"
                onChange={(value) => store.setCostField('slippageBps', value ?? 0)}
              />
            </label>
            <label className="jx-strategy-runPanelField">
              <span className="jx-strategy-runLabel">{t('runImpactCoef')}</span>
              <InputNumber
                controls={!mobile}
                size="small"
                className="jx-strategy-runPanelControl"
                value={store.cost.impactCoef}
                min={0}
                max={10}
                step={0.05}
                onChange={(value) => store.setCostField('impactCoef', value ?? 0)}
              />
            </label>
          </div>
        </Drawer>
        <Drawer size={460} open={logs} title={t('logTab')} onClose={() => setLogs(false)}>
          <LogDock />
        </Drawer>
      </div>
    );
  },
  'RunConfig',
);

// Chat bubbles, auto-scrolled to the latest; a thinking row while an Agent turn is in flight.
// `quiet` suppresses the empty-state hint while the initial strategy is still loading — the real
// messages land ~100ms later and the hint would flash-swap into them.

/**
 * 一致展示策略消息与工具产物。
 *
 * Render strategy messages and tool artifacts consistently.
 */
function ChatLog({
  currentCode,
  currentLanguage,
  onAcceptCodeChange,
  codeChangeBusy,
  codeChangeError,
  messages,
  sending,
  quiet,
  stream,
}: {
  currentCode: string;
  currentLanguage: 'typescript' | 'python';
  onAcceptCodeChange: (proposal: import('@jixie/shared').CodeChangeProposalV1) => Promise<void>;
  codeChangeBusy: boolean;
  codeChangeError?: string;
  messages: ChatMessage[];
  sending: boolean;
  quiet?: boolean;
  stream: AgentTurnStream;
}) {
  const { t } = useTranslation('strategy');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, sending]);
  return (
    <div ref={ref} className="jx-strategy-chatLog">
      {messages.length === 0 && !sending && !quiet && (
        <div className="jx-strategy-chatEmpty">{t('chatEmpty')}</div>
      )}
      {messages.map((message, index) => (
        <div
          key={index}
          className={classNames('jx-strategy-bubble', `jx-strategy-bubble--${message.role}`)}
        >
          {message.role === 'assistant' && message.turnId ? (
            <AgentTrace turnId={message.turnId} />
          ) : (
            traceOf(message) && <ToolTrace trace={traceOf(message)!} />
          )}
          <MessageParts
            message={message}
            currentCode={currentCode}
            currentCodeLanguage={currentLanguage}
            onAcceptCodeChange={onAcceptCodeChange}
            codeChangeBusy={codeChangeBusy}
            codeChangeError={codeChangeError}
          />
        </div>
      ))}
      {sending && (
        <div className="jx-strategy-bubble jx-strategy-bubble--assistant jx-strategy-bubble--thinking">
          <AgentPending stream={stream} />
        </div>
      )}
    </div>
  );
}

// History tab: this user's strategies as vertical cards — open loads the strategy + its conversation.

/**
 * 展示近期策略并提供恢复与删除入口。
 *
 * Present recent strategies with restore and delete actions.
 */
const HistoryList = complex.component(({ onOpen }: { onOpen: (id: string) => void }) => {
  const store = complex.useStore();
  const { t } = useTranslation('strategy');
  const cards = store.savedLoader.result ?? [];
  if (store.savedLoader.loading && cards.length === 0) {
    return (
      <div className="jx-strategy-placeholder">
        <FontAwesomeIcon icon={faSpinner} spin />
      </div>
    );
  }
  if (cards.length === 0) {
    return <div className="jx-strategy-placeholder">{t('historyEmpty')}</div>;
  }
  return (
    <div className="jx-strategy-history">
      {cards.map((card) => (
        <StrategyCardView
          key={card.id}
          card={card}
          active={card.id === store.savedId}
          onOpen={onOpen}
          onDelete={(id) => store.removeSaved(id)}
        />
      ))}
    </div>
  );
}, 'HistoryList');

// NL prompt textarea — Enter sends, Shift+Space / Shift+Enter newline, IME-safe (mirrors the screener page).

/**
 * 收集策略提示词并处理发送、取消与键盘操作。
 *
 * Collect strategy prompts with send, cancel and keyboard handling.
 */
function PromptBox({
  value,
  onChange,
  onSubmit,
  placeholder,
  autoFocus,
  className,
  variant,
  autoSize,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  placeholder: string;
  autoFocus?: boolean;
  className?: string;
  variant?: 'borderless' | 'outlined';
  autoSize?: { minRows: number; maxRows: number };
}) {
  /**
   * 按键盘提交规则发送提示，保留换行与输入法组合行为。
   *
   * Handle prompt submission keys while preserving newline and composition behavior.
   */
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) {
      return;
    } // mid-IME (pinyin candidates) — let Enter confirm, never send
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
      return;
    }
    if (e.shiftKey && e.code === 'Space') {
      // Shift+Space → newline at the caret (Shift+Enter falls through to the textarea's own newline).
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart ?? value.length;
      const end = el.selectionEnd ?? value.length;
      onChange(value.slice(0, start) + '\n' + value.slice(end));
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 1;
      });
    }
  };
  return (
    <Input.TextArea
      className={className}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      autoFocus={autoFocus}
      autoSize={autoSize ?? { minRows: 1, maxRows: 6 }}
      variant={variant}
    />
  );
}

// The strategy code editor — Monaco with SDK autocomplete/types, lazy-loaded into its own chunk.

/**
 * 展示策略源码编辑器及语言相关帮助。
 *
 * Render strategy source editing with language-specific guidance.
 */
const StrategyCode = complex.component(() => {
  const { modal } = App.useApp();
  const store = complex.useStore();
  const { t } = useTranslation('strategy');
  return (
    <div className="jx-strategy-codeShell">
      <div className="jx-strategy-codeToolbar">
        <Segmented
          size="small"
          value={store.language}
          options={[
            { label: 'TypeScript', value: 'typescript' },
            { label: 'Python', value: 'python' },
          ]}
          onChange={(language) => {
            modal.confirm({
              focusable: { autoFocusButton: 'cancel' },
              title: t('languageSwitchTitle'),
              content: t('languageSwitchBody'),
              okText: t('languageSwitchConfirm'),
              cancelText: t('cancel'),
              onOk: () => store.changeLanguage(language as StrategyLanguage),
            });
          }}
        />
        {store.language === 'python' && (
          <span className="jx-strategy-runtimeBadge">py-v1 · {t('pythonRuntimeHint')}</span>
        )}
      </div>
      <div className="jx-strategy-code">
        <Suspense fallback={<div className="jx-strategy-placeholder">{t('loadingEditor')}</div>}>
          <CodeEditor
            value={store.code}
            language={store.language}
            onChange={(value) => store.setField('code', value)}
          />
        </Suspense>
      </div>
    </div>
  );
}, 'StrategyCode');

/**
 * 组织最近回测的绩效、净值、交易和风险结果。
 *
 * Organize the latest backtest performance, NAV, fills and risk results.
 */
const ResultPanel = complex.component(() => {
  const store = complex.useStore();
  const { t } = useTranslation('strategy');

  if (store.running) {
    return (
      <section className="jx-strategy-running">
        <LogDock />
      </section>
    );
  }
  if (store.error) {
    return (
      <div className="jx-strategy-placeholder jx-strategy-placeholder--error">
        {t('runFailed', { error: store.error })}
      </div>
    );
  }
  const r = store.result; // a finished run, or the saved last-result loaded on reopen
  if (!r) {
    // While the initial strategy (and its saved result) is still loading, stay blank — the
    // "write your strategy" hint would flash-swap into the loaded result a few frames later.
    if (store.initializing) {
      return <div className="jx-strategy-placeholder" />;
    }
    return <div className="jx-strategy-placeholder">{t('resultEmpty')}</div>;
  }
  const optPct = (v?: number) => (v == null ? '—' : pct(v));
  const optNum = (v?: number) => (v == null ? '—' : v.toFixed(2));
  const metrics: Metric[] = [
    { label: t('metricTotalReturn'), ...returnMetric(r.totalReturn) },
    { label: t('metricAnnReturn'), ...returnMetric(r.annReturn) },
    {
      label: t('metricMaxDrawdown'),
      value: pct(r.maxDrawdown),
      tone: r.maxDrawdown === 0 ? undefined : 'down',
    },
    { label: 'Sharpe', value: r.sharpe.toFixed(2) },
    { label: t('metricExcessReturn'), ...returnMetric(r.excessReturn) },
    { label: t('metricInfoRatio'), value: optNum(r.informationRatio) },
    { label: 'Calmar', value: optNum(r.calmar) },
    { label: t('metricWinRate'), value: optPct(r.winRate) },
    {
      label: t('metricProfitFactor'),
      value:
        r.profitFactor == null ? '—' : r.profitFactor >= 99 ? '99+' : r.profitFactor.toFixed(2),
    },
    { label: t('metricTurnover'), value: r.turnover == null ? '—' : `${r.turnover.toFixed(1)}×` },
    { label: t('metricFinalValue'), value: Math.round(r.finalValue).toLocaleString() },
    { label: t('metricTrades'), value: r.trades.toLocaleString() },
  ];
  if (r.totalFees != null || r.totalSlippage != null) {
    metrics.push(
      {
        label: t('metricFees'),
        value: r.totalFees == null ? '—' : Math.round(r.totalFees).toLocaleString(),
      },
      {
        label: t('metricSlippage'),
        value: r.totalSlippage == null ? '—' : Math.round(r.totalSlippage).toLocaleString(),
      },
    );
  }
  const hasPanelFactor = r.factorDependencies?.some((factor) => factor.analysisKind === 'panel');

  return (
    <>
      {store.dirty ? <Alert type="info" showIcon title={t('resultNeedsRerun')} /> : null}
      {hasPanelFactor ? (
        <Alert
          className="jx-strategy-panelExecutionNotice"
          data-testid="panel-strategy-execution-notice"
          type="success"
          showIcon
          title={t('panelExecutionTitle')}
          description={t('panelExecutionDescription')}
        />
      ) : null}
      <section className="jx-strategy-overview">
        <PerformanceMetrics metrics={metrics.slice(0, 4)} />
        <Suspense fallback={<div className="jx-strategy-placeholder">{t('loadingChart')}</div>}>
          <NavChart
            nav={r.nav}
            benchmarks={store.benchmarkLoader.result ?? {}}
            benchmarksLoading={store.benchmarkLoader.loading}
            onRetry={() => store.retryBenchmarks()}
          />
        </Suspense>
      </section>
      <details className="jx-strategy-moreMetrics">
        <summary>{t('moreMetrics')}</summary>
        <PerformanceMetrics metrics={metrics.slice(4)} />
      </details>
      {r.factorDependencies?.length ? (
        <div className="jx-strategy-factorDependencies" data-testid="strategy-factor-dependencies">
          <div className="jx-strategy-factorDependenciesHead">
            <strong>{t('factorDependenciesTitle')}</strong>
            <span>{t('factorDependenciesFrozen')}</span>
          </div>
          <div className="jx-strategy-factorDependencyList">
            {r.factorDependencies.map((factor) => (
              <a
                key={factor.factorId}
                href={`/factors?factor=${encodeURIComponent(factor.factorId)}${factor.approvedReportId ? `&report=${encodeURIComponent(factor.approvedReportId)}` : ''}`}
                target="_blank"
                rel="noreferrer"
                className="jx-strategy-factorDependency"
              >
                <span>
                  <b>{factor.key}</b>
                  <code>{factor.codeHash.slice(0, 12)}</code>
                </span>
                <span>
                  {factor.name} · {t(`factorKind.${factor.analysisKind}`)}
                </span>
              </a>
            ))}
          </div>
        </div>
      ) : null}
      {r.allocationAnalysis ? <AllocationAnalysisPanel analysis={r.allocationAnalysis} /> : null}
      {r.monthly?.length ? <MonthlyReturns monthly={r.monthly} /> : null}
    </>
  );
}, 'ResultPanel');

function PerformanceMetrics({ metrics }: { metrics: Metric[] }) {
  return (
    <div className="jx-strategy-metrics">
      {metrics.map((metric) => (
        <div className="jx-strategy-metric" key={metric.label}>
          <div className="jx-strategy-metricLabel">{metric.label}</div>
          <div
            className={classNames('jx-strategy-metricValue', {
              'jx-strategy-metricValue--up': metric.tone === 'up',
              'jx-strategy-metricValue--down': metric.tone === 'down',
            })}
          >
            {metric.value}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * 展示配置资产贡献、调仓与费用，解释组合收益来源。
 *
 * Present allocation contributions, rebalances and costs to explain portfolio returns.
 */
const AllocationAnalysisPanel = ({ analysis }: { analysis: AllocationAnalysis }) => {
  const { t } = useTranslation('strategy');
  const money = (value: number) => Math.round(value).toLocaleString();
  const risk = (value: number | null) => (value == null ? '—' : pct(value));
  const cashAccountScope = analysis.scope === 'cash_account';

  return (
    <section className="jx-strategy-allocation" data-testid="allocation-analysis">
      <div className="jx-strategy-allocationHead">
        <div>
          <strong>{t('allocation.title')}</strong>
          <span>
            {t(cashAccountScope ? 'allocation.cashAccountScope' : 'allocation.legacyScope')}
          </span>
          <span>{t('allocation.methodology')}</span>
          {cashAccountScope && !analysis.correlations ? (
            <span>{t('allocation.classificationUnavailable')}</span>
          ) : null}
        </div>
        <span
          className={classNames('jx-strategy-allocationReconciliation', {
            'jx-strategy-allocationReconciliation--failed': !analysis.reconciliation.reconciled,
          })}
        >
          {analysis.reconciliation.reconciled
            ? t(cashAccountScope ? 'allocation.cashAccountReconciled' : 'allocation.reconciled')
            : t('allocation.notReconciled')}
        </span>
      </div>
      <div className="jx-strategy-allocationSummary">
        <div>
          <span>
            {t(cashAccountScope ? 'allocation.cashAccountPnl' : 'allocation.portfolioPnl')}
          </span>
          <b>{money(analysis.reconciliation.portfolioPnl)}</b>
        </div>
        <div>
          <span>{t('allocation.attributedPnl')}</span>
          <b>{money(analysis.reconciliation.attributedNetPnl)}</b>
        </div>
        <div>
          <span>{t('allocation.totalCosts')}</span>
          <b>{money(analysis.costs.total)}</b>
        </div>
        <div>
          <span>{t('allocation.rebalances')}</span>
          <b>{analysis.drift.length}</b>
        </div>
      </div>
      <Tabs
        size="small"
        items={[
          {
            key: 'asset-classes',
            label: t('allocation.classTab'),
            children: (
              <Table
                rowKey="assetClass"
                size="small"
                pagination={false}
                dataSource={analysis.assetClasses}
                columns={[
                  {
                    title: t('allocation.assetClass'),
                    dataIndex: 'assetClass',
                    render: (value: string) => t(`allocation.assetClasses.${value}`),
                  },
                  {
                    title: t('allocation.averageWeight'),
                    dataIndex: 'averageWeight',
                    align: 'right',
                    render: pct,
                  },
                  {
                    title: t('allocation.returnContribution'),
                    dataIndex: 'returnContribution',
                    align: 'right',
                    render: pct,
                  },
                  {
                    title: t('allocation.riskContribution'),
                    dataIndex: 'riskContribution',
                    align: 'right',
                    render: risk,
                  },
                  {
                    title: t('allocation.netPnl'),
                    dataIndex: 'netPnl',
                    align: 'right',
                    render: money,
                  },
                ]}
              />
            ),
          },
          {
            key: 'assets',
            label: t('allocation.assetTab'),
            children: (
              <Table
                rowKey="assetId"
                size="small"
                pagination={false}
                scroll={{ x: 720 }}
                dataSource={analysis.assets}
                columns={[
                  { title: t('allocation.asset'), dataIndex: 'assetId' },
                  {
                    title: t('allocation.assetClass'),
                    dataIndex: 'assetClass',
                    render: (value: string) => t(`allocation.assetClasses.${value}`),
                  },
                  {
                    title: t('allocation.averageWeight'),
                    dataIndex: 'averageWeight',
                    align: 'right',
                    render: pct,
                  },
                  {
                    title: t('allocation.returnContribution'),
                    dataIndex: 'returnContribution',
                    align: 'right',
                    render: pct,
                  },
                  {
                    title: t('allocation.riskContribution'),
                    dataIndex: 'riskContribution',
                    align: 'right',
                    render: risk,
                  },
                  {
                    title: t('allocation.costs'),
                    dataIndex: 'costs',
                    align: 'right',
                    render: money,
                  },
                  {
                    title: t('allocation.netPnl'),
                    dataIndex: 'netPnl',
                    align: 'right',
                    render: money,
                  },
                ]}
              />
            ),
          },
          ...(analysis.correlations?.windows.length
            ? [
                {
                  key: 'correlations',
                  label: t('allocation.correlationTab'),
                  children: <AllocationCorrelationPanel data={analysis.correlations} />,
                },
              ]
            : []),
          {
            key: 'drift',
            label: t('allocation.driftTab'),
            children: (
              <Table
                rowKey={(row) => `${row.decisionDate}-${row.executionDate}`}
                size="small"
                pagination={analysis.drift.length > 10 ? { pageSize: 10, size: 'small' } : false}
                dataSource={analysis.drift}
                columns={[
                  {
                    title: t('allocation.decisionDate'),
                    dataIndex: 'decisionDate',
                    render: formatYmd,
                  },
                  {
                    title: t('allocation.executionDate'),
                    dataIndex: 'executionDate',
                    render: formatYmd,
                  },
                  {
                    title: t('allocation.preTradeDrift'),
                    dataIndex: 'preTradeDistance',
                    align: 'right',
                    render: pct,
                  },
                  {
                    title: t('allocation.postTradeDrift'),
                    dataIndex: 'postTradeDistance',
                    align: 'right',
                    render: pct,
                  },
                  {
                    title: t('allocation.maxDeviation'),
                    dataIndex: 'maxPostTradeDeviation',
                    align: 'right',
                    render: pct,
                  },
                ]}
              />
            ),
          },
        ]}
      />
    </section>
  );
};

/**
 * 展示配置相关性矩阵与窗口变化，供分散化检查。
 *
 * Present allocation correlation matrices and window changes for diversification checks.
 */
const AllocationCorrelationPanel = ({ data }: { data: AllocationCorrelationAnalysis }) => {
  const { t } = useTranslation('strategy');
  const [windowDays, setWindowDays] = useState<60 | 120>(data.windows[0]?.window ?? 60);
  const selectedWindow =
    data.windows.find((candidate) => candidate.window === windowDays) ?? data.windows[0];
  const preferredPair =
    selectedWindow?.series.find(
      (series) =>
        [series.left, series.right].includes('cn_equity') &&
        [series.left, series.right].includes('fixed_income'),
    ) ?? selectedWindow?.series[0];
  const [pairKey, setPairKey] = useState(() =>
    preferredPair ? correlationPairKey(preferredPair.left, preferredPair.right) : '',
  );
  if (!selectedWindow || !preferredPair) {
    return <div className="jx-strategy-placeholder">{t('allocation.correlationEmpty')}</div>;
  }
  const pair =
    selectedWindow.series.find(
      (candidate) => correlationPairKey(candidate.left, candidate.right) === pairKey,
    ) ?? preferredPair;
  const labels = Object.fromEntries(
    selectedWindow.assetClasses.map((assetClass) => [
      assetClass,
      t(`allocation.assetClasses.${assetClass}`),
    ]),
  );
  const strongest = selectedWindow.series
    .map((series) => {
      const leftIndex = selectedWindow.assetClasses.indexOf(series.left);
      const rightIndex = selectedWindow.assetClasses.indexOf(series.right);
      return { series, value: selectedWindow.latest[leftIndex]?.[rightIndex] ?? null };
    })
    .filter((row): row is { series: (typeof selectedWindow.series)[number]; value: number } =>
      Number.isFinite(row.value),
    )
    .sort((left, right) => right.value - left.value)[0];

  return (
    <div className="jx-strategy-correlation" data-testid="allocation-correlation">
      <div className="jx-strategy-correlationControls">
        <Segmented
          size="small"
          value={selectedWindow.window}
          options={data.windows.map((row) => ({
            label: t('allocation.correlationWindow', { days: row.window }),
            value: row.window,
          }))}
          onChange={(value) => setWindowDays(Number(value) as 60 | 120)}
        />
        <Select
          className="jx-strategy-correlationPair"
          size="small"
          value={correlationPairKey(pair.left, pair.right)}
          options={selectedWindow.series.map((series) => ({
            value: correlationPairKey(series.left, series.right),
            label: `${labels[series.left]} × ${labels[series.right]}`,
          }))}
          onChange={setPairKey}
        />
      </div>
      <div className="jx-strategy-correlationMeta">
        {t('allocation.correlationMeta', {
          date: formatYmd(selectedWindow.asOfDate),
          observations: selectedWindow.minimumObservations,
        })}
      </div>
      {strongest ? (
        <Alert
          type={strongest.value >= 0.75 ? 'warning' : 'info'}
          showIcon
          title={t(
            strongest.value >= 0.75
              ? 'allocation.correlationWarning'
              : 'allocation.correlationNormal',
            { value: strongest.value.toFixed(2) },
          )}
          description={`${labels[strongest.series.left]} × ${labels[strongest.series.right]}`}
        />
      ) : null}
      <Suspense fallback={<div className="jx-strategy-placeholder">{t('loadingChart')}</div>}>
        <AllocationCorrelationCharts data={selectedWindow} pair={pair} labels={labels} />
      </Suspense>
    </div>
  );
};

function correlationPairKey(left: string, right: string): string {
  return `${left}|${right}`;
}

// The bottom dock — a collapsible IDE-style panel with streamed system + user console output.
const LogDock = complex.component(() => {
  const store = complex.useStore();
  const { t } = useTranslation('strategy');
  const emptyText = store.queuePosition
    ? t('queuePosition', { position: store.queuePosition })
    : store.running
      ? t('logStarting')
      : t('logEmpty');
  return (
    <div className="jx-strategy-dock">
      <div className="jx-strategy-dockHead">
        {store.running && <FontAwesomeIcon icon={faSpinner} spin />}
        {t('logTab')}
      </div>
      <LogView lines={store.logLines} emptyText={emptyText} />
    </div>
  );
}, 'LogDock');

// Right column: Results-overview (metrics + performance chart + monthly returns) / portfolio-level
// execution detail as tabs. Trade-detail appears only once a run has trades.

/**
 * 在绩效、净值、执行和风险视图之间切换最近回测结果。
 *
 * Switch the latest backtest results among performance, NAV, execution and risk views.
 */
const ResultTabs = complex.component(({ controls }: { controls: ReactNode }) => {
  const store = complex.useStore();
  const { t } = useTranslation('strategy');
  const [active, setActive] = useState('overview');
  const result = store.result;
  const hasTrades = (result?.tradeLog?.length ?? 0) > 0;

  const items = [
    {
      key: 'overview',
      label: t('tabOverview'),
      children: (
        <div className="jx-strategy-result">
          <ResultPanel />
        </div>
      ),
    },
  ];
  if (hasTrades && result) {
    items.push({
      key: 'trades',
      label: t('tabTradeDetail', { count: result.trades.toLocaleString() }),
      children: (
        <div className="jx-strategy-tradesTab">
          <Suspense fallback={<div className="jx-strategy-placeholder">{t('loadingTrades')}</div>}>
            <TradeDetail tradeLog={result.tradeLog ?? []} />
          </Suspense>
        </div>
      ),
    });
  }
  if (store.savedId) {
    items.push({
      key: 'scan',
      label: t('scanTab'),
      children: <ParameterScanPanel />,
    });
  }

  // A tab may vanish (a rerun with no trades) — fall back to Results-overview so the panel never blanks.
  const activeKey =
    (active === 'trades' && !hasTrades) || (active === 'scan' && !store.savedId)
      ? 'overview'
      : active;

  return (
    <div className="jx-strategy-resultTabs">
      <div className="jx-strategy-reportContent">
        <RunConfig controls={controls} onRun={() => setActive('overview')} />
        <Tabs
          className="jx-strategy-resultTabsInner"
          size="small"
          activeKey={activeKey}
          onChange={setActive}
          items={items}
          tabBarExtraContent={
            hasTrades && store.savedId ? (
              <Button
                size="small"
                type="text"
                icon={<FontAwesomeIcon icon={faUpRightFromSquare} />}
                onClick={() => window.open(`/trades?id=${store.savedId}`, '_blank')}
              >
                {t('openInPage')}
              </Button>
            ) : null
          }
        />
      </div>
    </div>
  );
}, 'ResultTabs');

// —— Helpers / config ——

/**
 * 提取仅当前显示使用的工具轨迹，重载后不再存在。
 *
 * The turn's ephemeral tool trace (display only — absent once a conversation is reloaded).
 */
function traceOf(message: ChatMessage): AgentToolTraceItem[] | undefined {
  const trace = (message as ChatMessage & { toolTrace?: AgentToolTraceItem[] }).toolTrace;
  return trace?.length ? trace : undefined;
}

// Starter prompts for the new-strategy hero — short chip label + the full sentence sent to NL→code.
// Both resolve through i18n at render time (see NewStrategyPrompt).
const EXAMPLE_PROMPTS = [
  { labelKey: 'exampleHighDivLabel', promptKey: 'exampleHighDivPrompt' },
  { labelKey: 'exampleLowValLabel', promptKey: 'exampleLowValPrompt' },
  { labelKey: 'exampleMomentumLabel', promptKey: 'exampleMomentumPrompt' },
  { labelKey: 'exampleEtfRotationLabel', promptKey: 'exampleEtfRotationPrompt' },
] as const;

/**
 * 定义绩效指标展示标签、值与格式，供结果面板。
 *
 * Describe performance metric labels, values and formatting.
 */
interface Metric {
  label: string;
  value: string;
  tone?: 'up' | 'down';
}

function returnMetric(value?: number): Omit<Metric, 'label'> {
  if (value == null) {
    return { value: '—' };
  }

  if (value === 0) {
    return { value: pct(value) };
  }

  return value > 0 ? { value: '+' + pct(value), tone: 'up' } : { value: pct(value), tone: 'down' };
}

function pct(x: number): string {
  return (x * 100).toFixed(2) + '%';
}
