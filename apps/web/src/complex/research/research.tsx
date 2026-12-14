import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { DragEvent, KeyboardEvent, ReactNode } from 'react';
import {
  Alert,
  App,
  Button,
  Dropdown,
  Input,
  Modal,
  Popconfirm,
  Popover,
  Segmented,
  Skeleton,
  Splitter,
  Tooltip,
} from 'antd';
import type { MenuProps } from 'antd';
import { useTranslation } from 'react-i18next';
import { useBlocker, useNavigate } from 'react-router-dom';
import classNames from 'classnames';
import type {
  ResearchCellContextCellV1,
  ResearchCellKindV1,
  ResearchCellStatusV1,
  ResearchCellV1,
  ResearchDocumentListStateV1,
  ResearchDocumentSummaryV1,
} from '@jixie/shared';
import {
  researchCellContextSnapshotState,
  researchDownstreamDependencyCellIds,
} from '@jixie/shared';
import {
  faBoxArchive,
  faBoxOpen,
  faBolt,
  faArrowLeft,
  faCheck,
  faCircleExclamation,
  faClockRotateLeft,
  faCodeCompare,
  faCommentDots,
  faDatabase,
  faDiagramProject,
  faEye,
  faGripVertical,
  faEllipsisVertical,
  faMagnifyingGlass,
  faPaperclip,
  faPen,
  faPlay,
  faPlus,
  faRotate,
  faSpinner,
  faStop,
  faTrash,
  faTriangleExclamation,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AgentPending } from '@src/components/agent-pending';
import { MessageParts } from '@src/components/message-parts';
import { Markdown } from '@src/components/markdown';
import { LoadingArea } from '@src/components/loading-area';
import { complex } from './complex';
import { ResearchDataCatalogDrawer } from './research-data-catalog-drawer';
import { ResearchOutputs, isShortTable } from './research-outputs';
import type { ResearchCellSaveStatus } from './research-autosave';
import './research.css';

const researchCodeEditorModule = import('./research-code-editor');
const ResearchCodeEditor = lazy(() => researchCodeEditorModule);
const ResearchCodeDiffEditor = lazy(() =>
  researchCodeEditorModule.then((module) => ({
    default: module.ResearchCodeDiffEditor,
  })),
);

/**
 * 组合文档侧栏、研究 Cell、运行控制与 Agent 会话，恢复当前路由选择。
 *
 * Compose document navigation, cells, execution controls and agent conversation for the current route.
 */
export const Research = complex.component(() => {
  const store = complex.useStore();
  const { t } = useTranslation('research');
  const navigate = useNavigate();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [dataCatalogOpen, setDataCatalogOpen] = useState(false);
  const [agentOpen, setAgentOpen] = useState(defaultAgentOpen);
  const agentTrigger = useRef<HTMLElement>(null);

  const openAgent = (trigger?: HTMLElement) => {
    if (!agentOpen) {
      agentTrigger.current = trigger ?? null;
      setAgentOpen(true);
    }
  };
  const closeAgent = () => {
    setAgentOpen(false);
    requestAnimationFrame(() => {
      const trigger = agentTrigger.current;
      const target = trigger?.isConnected
        ? trigger
        : document.querySelector<HTMLElement>('.jx-research-agentToggle');
      target?.focus({ preventScroll: true });
    });
  };

  const [highlightedCellId, setHighlightedCellId] = useState<string | null>(null);
  const [contextSnapshotCell, setContextSnapshotCell] = useState<ResearchCellContextCellV1 | null>(
    null,
  );
  const highlightTimeoutRef = useRef<number | null>(null);
  const [panelDefaults] = useState(() => researchSplitterDefaults(320));
  useEffect(() => {
    if (store.requestedBacktestReportId && store.documentId) {
      navigate(`/research?document=${encodeURIComponent(store.documentId)}`, { replace: true });
      store.clearRequestedBacktestReport();
    }
  }, [navigate, store, store.documentId, store.requestedBacktestReportId]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      store.hasUnsavedDrafts && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== 'blocked') {
      return;
    }
    let active = true;
    void store.flushPendingChanges().then((saved) => {
      if (!active) {
        return;
      }
      if (saved) {
        blocker.proceed();
      } else {
        blocker.reset();
      }
    });
    return () => {
      active = false;
    };
  }, [blocker, store]);
  useEffect(() => {
    const mediaQuery = window.matchMedia('(width < 1280px)');
    const closeAgentOnNarrowViewport = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setAgentOpen(false);
      }
    };

    mediaQuery.addEventListener('change', closeAgentOnNarrowViewport);
    return () => mediaQuery.removeEventListener('change', closeAgentOnNarrowViewport);
  }, []);
  useEffect(() => {
    setHighlightedCellId(null);
    setContextSnapshotCell(null);
  }, [store.documentId]);
  useEffect(
    () => () => {
      if (highlightTimeoutRef.current !== null) {
        window.clearTimeout(highlightTimeoutRef.current);
      }
    },
    [],
  );

  /**
   * 根据 Cell 身份导航并聚焦编辑器，供错误与上下文链接定位。
   *
   * Navigate to and focus a cell referenced by an error or context link.
   */
  const navigateToCell = (cellId: string) => {
    if (!store.document?.cells.some((cell) => cell.id === cellId)) {
      return;
    }
    if (window.matchMedia('(width < 1280px)').matches) {
      setAgentOpen(false);
    }
    setContextSnapshotCell(null);
    setHighlightedCellId(cellId);
    if (highlightTimeoutRef.current !== null) {
      window.clearTimeout(highlightTimeoutRef.current);
    }
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const cellElement = [...document.querySelectorAll<HTMLElement>('[data-cell-id]')].find(
          (element) => element.dataset.cellId === cellId,
        );
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        cellElement?.focus({ preventScroll: true });
        cellElement?.scrollIntoView({
          behavior: reducedMotion ? 'instant' : 'smooth',
          block: 'center',
        });
      });
    });
    highlightTimeoutRef.current = window.setTimeout(() => {
      setHighlightedCellId((current) => (current === cellId ? null : current));
      highlightTimeoutRef.current = null;
    }, 2_000);
  };
  const openHistory = () => {
    setAgentOpen(false);
    setHistoryOpen(true);
  };
  return (
    <main
      className="jx-research"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) {
          return;
        }

        if (historyOpen) {
          setHistoryOpen(false);
          event.currentTarget
            .querySelector<HTMLButtonElement>('.jx-research-mobileHistory')
            ?.focus();
        } else if (agentOpen && window.matchMedia('(width < 1280px)').matches) {
          closeAgent();
        }
      }}
    >
      <ResearchSidebar mobileOpen={historyOpen} onClose={() => setHistoryOpen(false)} />
      {historyOpen && (
        <button
          className="jx-research-sidebarBackdrop"
          onClick={() => setHistoryOpen(false)}
          aria-label={t('closeHistory')}
        />
      )}
      <Splitter className="jx-research-content">
        <Splitter.Panel className="jx-research-mainPane" defaultSize={panelDefaults.main} min="42%">
          <section className="jx-research-main">
            {store.document ? (
              <ResearchWorkspace
                agentOpen={agentOpen}
                highlightedCellId={highlightedCellId}
                onOpenHistory={openHistory}
                onOpenDataCatalog={() => setDataCatalogOpen(true)}
                onOpenAgent={openAgent}
                onToggleAgent={(trigger) => (agentOpen ? setAgentOpen(false) : openAgent(trigger))}
              />
            ) : (
              <ResearchLanding onOpenHistory={openHistory} onStart={() => setAgentOpen(true)} />
            )}
          </section>
        </Splitter.Panel>
        {store.document && agentOpen && (
          <Splitter.Panel
            className="jx-research-agentPane"
            defaultSize={panelDefaults.agent}
            min={240}
            max={620}
          >
            <ResearchAgentPanel
              onClose={closeAgent}
              onNavigateToCell={navigateToCell}
              onOpenContextSnapshot={setContextSnapshotCell}
            />
          </Splitter.Panel>
        )}
      </Splitter>
      <ResearchDataCatalogDrawer open={dataCatalogOpen} onClose={() => setDataCatalogOpen(false)} />
      <ResearchCellContextSnapshotModal
        cell={contextSnapshotCell}
        currentCell={store.document?.cells.find((cell) => cell.id === contextSnapshotCell?.cellId)}
        onClose={() => setContextSnapshotCell(null)}
        onNavigateToCell={navigateToCell}
      />
    </main>
  );
}, 'Research');

// —— Sidebar ——

/**
 * 展示活跃及归档文档并提供创建、打开与管理入口。
 *
 * Present active and archived documents with creation, opening and management actions.
 */
const ResearchSidebar = complex.component(
  ({ mobileOpen, onClose }: { mobileOpen: boolean; onClose: () => void }) => {
    const store = complex.useStore();
    const { t } = useTranslation('research');
    const [listState, setListState] = useState<ResearchDocumentListStateV1>('active');
    const [query, setQuery] = useState('');
    const loader = listState === 'active' ? store.documentsLoader : store.archivedDocumentsLoader;
    const documents = loader.result ?? [];
    const visibleDocuments = documents.filter((document) =>
      researchDocumentMatchesQuery(document, query),
    );
    const changeListState = (value: string | number) => {
      const nextState = value as ResearchDocumentListStateV1;
      setListState(nextState);
      if (nextState === 'archived') {
        store.loadArchivedDocuments();
      }
    };
    return (
      <aside
        className={classNames('jx-research-sidebar', {
          'jx-research-sidebar--open': mobileOpen,
        })}
      >
        <div className="jx-research-sidebarHead">
          <div className="jx-research-sidebarTitleRow">
            <h1 className="jx-research-sidebarTitle">{t('title')}</h1>
            <div className="jx-research-sidebarActions">
              <Tooltip title={t('workbench.newDocument')}>
                <Button
                  type="text"
                  size="small"
                  icon={<FontAwesomeIcon icon={faPlus} />}
                  aria-label={t('workbench.newDocument')}
                  onClick={() => {
                    void store.newDocument();
                    onClose();
                  }}
                />
              </Tooltip>
            </div>
          </div>
          <Segmented
            block
            className="jx-research-documentState"
            value={listState}
            options={[
              { label: t('workbench.activeDocuments'), value: 'active' },
              { label: t('workbench.archivedDocuments'), value: 'archived' },
            ]}
            onChange={changeListState}
            data-testid="research-document-state"
          />
          <Input
            allowClear
            className="jx-research-documentSearch"
            value={query}
            prefix={<FontAwesomeIcon icon={faMagnifyingGlass} />}
            placeholder={t('workbench.searchDocuments')}
            onChange={(event) => setQuery(event.target.value)}
            data-testid="research-document-search"
          />
        </div>
        <div className="jx-research-sidebarScroll">
          <LoadingArea
            loader={loader}
            isEmpty={documents.length === 0}
            showDelay={0}
            minimumVisibleDuration={200}
            loading={() => (
              <div className="jx-research-sidebarSkeleton">
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} active paragraph={{ rows: 1 }} title={false} />
                ))}
              </div>
            )}
          >
            {documents.length === 0 ? (
              <p className="jx-research-sidebarEmpty">
                {listState === 'active'
                  ? t('workbench.emptyDocuments')
                  : t('workbench.emptyArchivedDocuments')}
              </p>
            ) : visibleDocuments.length === 0 ? (
              <p className="jx-research-sidebarEmpty">{t('workbench.noDocumentMatches')}</p>
            ) : (
              visibleDocuments.map((document) => (
                <DocumentItem
                  key={document.id}
                  document={document}
                  listState={listState}
                  query={query}
                  onSelect={onClose}
                />
              ))
            )}
          </LoadingArea>
        </div>
      </aside>
    );
  },
  'ResearchSidebar',
);

/**
 * 展示单文档摘要与管理菜单，协调选择与异步操作。
 *
 * Present a document summary and management menu with selection and async actions.
 */
const DocumentItem = complex.component(
  ({
    document,
    listState,
    query,
    onSelect,
  }: {
    document: ResearchDocumentSummaryV1;
    listState: ResearchDocumentListStateV1;
    query: string;
    onSelect: () => void;
  }) => {
    const store = complex.useStore();
    const { message, modal } = App.useApp();
    const { t, i18n } = useTranslation('research');
    const isCurrentDocument = store.documentId === document.id;
    const archiveBlocked =
      store.documentManagementLoader.loading ||
      (isCurrentDocument && (store.hasActiveRun || store.sending));
    const normalizedQuery = normalizeDocumentQuery(query);
    const previewMatches =
      normalizedQuery.length > 0 &&
      !document.title.toLocaleLowerCase().includes(normalizedQuery) &&
      document.preview.toLocaleLowerCase().includes(normalizedQuery);
    const statusSummary =
      document.blockedCount > 0
        ? t('workbench.blockedSummary', { count: document.blockedCount })
        : document.staleCount > 0
          ? t('workbench.staleSummary', { count: document.staleCount })
          : t('workbench.cellSummary', { count: document.cellCount });
    const secondaryText = previewMatches
      ? document.preview
      : listState === 'archived' && document.archivedAt
        ? t('workbench.archivedSummary', {
            date: formatResearchDocumentDate(document.archivedAt, i18n.language),
            summary: statusSummary,
          })
        : document.blockedCount || document.staleCount || isCurrentDocument
          ? statusSummary
          : null;
    const archive = async () => {
      try {
        const archived = await store.archiveDocument(document.id);
        if (archived) {
          void message.success(t('workbench.archiveSuccess'));
        } else {
          void message.warning(t('workbench.archiveBlocked'));
        }
      } catch {
        void message.error(t('workbench.documentActionFailed'));
      }
    };
    const restore = async () => {
      try {
        await store.restoreDocument(document.id);
        void message.success(t('workbench.restoreSuccess'));
      } catch {
        void message.error(t('workbench.documentActionFailed'));
      }
    };
    const permanentlyDelete = () => {
      modal.confirm({
        focusable: { autoFocusButton: 'cancel' },
        title: t('workbench.permanentDeleteTitle'),
        content: t('workbench.permanentDeleteDescription'),
        okText: t('workbench.permanentDeleteConfirm'),
        okButtonProps: { danger: true },
        cancelText: t('workbench.cancel'),
        onOk: async () => {
          await store.permanentlyDeleteDocument(document.id);
          void message.success(t('workbench.permanentDeleteSuccess'));
        },
      });
    };
    const menu: MenuProps = {
      /**
       * 阻止列表项冒泡后分派归档、恢复与删除操作。
       *
       * Stop list-item propagation and dispatch archive, restore or delete actions.
       */
      onClick: ({ key, domEvent }) => {
        domEvent.stopPropagation();
        switch (key) {
          case 'archive':
            void archive();
            break;
          case 'restore':
            void restore();
            break;
          case 'delete':
            permanentlyDelete();
            break;
        }
      },
      items:
        listState === 'active'
          ? [
              {
                key: 'archive',
                icon: <FontAwesomeIcon icon={faBoxArchive} />,
                label: t('workbench.archiveDocument'),
                disabled: archiveBlocked,
              },
            ]
          : [
              {
                key: 'restore',
                icon: <FontAwesomeIcon icon={faBoxOpen} />,
                label: t('workbench.restoreDocument'),
              },
              { type: 'divider' },
              {
                key: 'delete',
                danger: true,
                icon: <FontAwesomeIcon icon={faTrash} />,
                label: t('workbench.permanentlyDeleteDocument'),
              },
            ],
    };
    return (
      <div
        className={classNames('jx-research-historyItem', {
          'jx-research-historyItem--active': isCurrentDocument,
          'jx-research-historyItem--archived': listState === 'archived',
        })}
        onClick={() => {
          if (listState === 'archived') {
            return;
          }
          void store.openDocument(document.id);
          onSelect();
        }}
        data-testid={`research-document-item-${document.id}`}
      >
        <button
          type="button"
          className="jx-research-historyText"
          disabled={listState === 'archived'}
          aria-current={isCurrentDocument ? 'page' : undefined}
        >
          <span className="jx-research-historyTitle">{document.title}</span>
          {secondaryText && <span className="jx-research-historyPreview">{secondaryText}</span>}
        </button>
        <Dropdown menu={menu} trigger={['click']}>
          <Button
            type="text"
            size="small"
            className="jx-research-historyMenu"
            icon={<FontAwesomeIcon icon={faEllipsisVertical} />}
            aria-label={t('workbench.documentActions', { title: document.title })}
            onClick={(event) => event.stopPropagation()}
            data-testid={`research-document-menu-${document.id}`}
          />
        </Dropdown>
      </div>
    );
  },
  'DocumentItem',
);

function normalizeDocumentQuery(query: string): string {
  return query.trim().toLocaleLowerCase();
}

function researchDocumentMatchesQuery(document: ResearchDocumentSummaryV1, query: string): boolean {
  const normalizedQuery = normalizeDocumentQuery(query);
  return (
    normalizedQuery.length === 0 ||
    document.title.toLocaleLowerCase().includes(normalizedQuery) ||
    document.preview.toLocaleLowerCase().includes(normalizedQuery)
  );
}

function formatResearchDocumentDate(value: string, language: string): string {
  return new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric' }).format(
    new Date(value),
  );
}

// —— Landing ——

/**
 * 提供问题起始入口，创建可编辑研究文档。
 *
 * Provide the prompt entry point for editable research documents.
 */
const ResearchLanding = complex.component(
  ({ onOpenHistory, onStart }: { onOpenHistory: () => void; onStart: () => void }) => {
    const store = complex.useStore();
    const { t } = useTranslation('research');
    const [prompt, setPrompt] = useState('');
    const starting = store.documentMutationLoader.loading || store.sending;
    const submit = () => {
      const text = prompt.trim();
      if (text && !starting) {
        onStart();
        void store.createDocumentFromPrompt(text);
      }
    };
    return (
      <div className="jx-research-landing">
        <Tooltip title={t('history')}>
          <Button
            type="text"
            className="jx-research-mobileHistory"
            size="small"
            icon={<FontAwesomeIcon icon={faClockRotateLeft} />}
            aria-label={t('history')}
            onClick={onOpenHistory}
          />
        </Tooltip>
        <div className="jx-research-landingIntro">
          <h2>{t('heroTitle')}</h2>
          <p>{t('heroHint')}</p>
        </div>
        <div className="jx-research-startBox">
          <ResearchPromptBox
            className="jx-research-startInput"
            value={prompt}
            placeholder={t('composerPlaceholder')}
            autoFocus
            autoSize={{ minRows: 2, maxRows: 6 }}
            disabled={starting}
            onChange={setPrompt}
            onSubmit={submit}
          />
          <Button
            type="primary"
            className="jx-research-startSend"
            loading={starting}
            disabled={!prompt.trim()}
            onClick={submit}
          >
            {t('workbench.startResearch')}
          </Button>
        </div>
        <section className="jx-research-examples">
          <h3>{t('examplesLabel')}</h3>
          {(['correlation', 'drawdown', 'turnover'] as const).map((key) => (
            <button
              key={key}
              type="button"
              disabled={starting}
              className="jx-research-example"
              onClick={(event) => {
                setPrompt(t(`examples.${key}`));
                event.currentTarget
                  .closest('.jx-research-landing')
                  ?.querySelector('textarea')
                  ?.focus();
              }}
            >
              {t(`examples.${key}`)}
            </button>
          ))}
          <Button disabled={starting} onClick={() => void store.createBlankDocument()}>
            {t('blankDocument')}
          </Button>
        </section>
        {store.documentMutationLoader.error && (
          <Alert
            className="jx-research-landingAlert"
            type="error"
            showIcon
            title={store.documentMutationLoader.errorObject?.message}
          />
        )}
      </div>
    );
  },
  'ResearchLanding',
);

// —— Document workspace ——

/**
 * 展示文档 Cell 和运行工具栏，协调数据插入与执行控制。
 *
 * Render document cells and the toolbar with data insertion and execution controls.
 */
const ResearchWorkspace = complex.component(
  ({
    agentOpen,
    highlightedCellId,
    onOpenHistory,
    onOpenDataCatalog,
    onOpenAgent,
    onToggleAgent,
  }: {
    agentOpen: boolean;
    highlightedCellId: string | null;
    onOpenHistory: () => void;
    onOpenDataCatalog: () => void;
    onOpenAgent: (trigger: HTMLElement) => void;
    onToggleAgent: (trigger: HTMLElement) => void;
  }) => {
    const store = complex.useStore();
    const { t } = useTranslation('research');
    const [editingTitle, setEditingTitle] = useState(false);
    const [title, setTitle] = useState('');
    const document = store.document!;
    // 编辑期间固定说明的位置，避免自动保存标题后重建输入框。
    // Keep the editor mounted when autosave changes a Markdown heading.
    const [editingNotes, setEditingNotes] = useState(new Map<string, boolean>());
    const editNote = (id: string, inline?: boolean) => {
      setEditingNotes((current) => {
        const next = new Map(current);
        if (inline === undefined) {
          next.delete(id);
        } else {
          next.set(id, inline);
        }

        return next;
      });
    };
    const blockedCount = document.cells.filter((cell) => cell.status === 'blocked').length;
    const commitTitle = () => {
      setEditingTitle(false);
      void store.renameConversation(title);
    };
    const addMenu = {
      items: (['markdown', 'python'] as ResearchCellKindV1[]).map((kind) => ({
        key: kind,
        label: t(`workbench.cellKind.${kind}`),
        onClick: (): void => {
          void store.addCell(kind);
        },
      })),
    };
    const mobileActionsMenu: MenuProps = {
      items: [
        {
          key: 'data_catalog',
          icon: <FontAwesomeIcon icon={faDatabase} />,
          label: t('dataCatalog.open'),
        },
        {
          key: 'reset_runtime',
          icon: <FontAwesomeIcon icon={faRotate} />,
          label: t('workbench.reset'),
          title: t('workbench.resetHint'),
          disabled: store.hasActiveRun || store.hasOpenCellChangeReview,
        },
        {
          key: 'run_document',
          icon: <FontAwesomeIcon icon={store.hasActiveRun ? faStop : faBolt} />,
          label: store.hasActiveRun ? t('workbench.interruptRun') : t('workbench.cleanRun'),
          danger: store.hasActiveRun,
          disabled:
            store.interrupting ||
            store.hasOpenCellChangeReview ||
            (!store.hasActiveRun && blockedCount > 0),
        },
      ],

      /**
       * 分派目录、执行历史、运行及重置动作，复用文档 store 的执行控制。
       *
       * Dispatch catalog, history, run and reset actions through document execution controls.
       */
      onClick: ({ key }) => {
        switch (key) {
          case 'data_catalog':
            onOpenDataCatalog();
            break;
          case 'reset_runtime':
            void store.resetRuntime();
            break;
          case 'run_document':
            void (store.hasActiveRun ? store.interruptRun() : store.runAll(true));
            break;
        }
      },
    };
    return (
      <div className="jx-research-workspace">
        <header className="jx-research-header">
          <Tooltip title={t('history')}>
            <Button
              type="text"
              className="jx-research-mobileHistory"
              size="small"
              icon={<FontAwesomeIcon icon={faClockRotateLeft} />}
              aria-label={t('history')}
              onClick={onOpenHistory}
            />
          </Tooltip>
          <div className="jx-research-titleBlock">
            {editingTitle ? (
              <Input
                className="jx-research-titleInput"
                value={title}
                autoFocus
                onChange={(event) => setTitle(event.target.value)}
                onBlur={commitTitle}
                onPressEnter={commitTitle}
              />
            ) : (
              <span className="jx-research-chatTitle">
                <span className="jx-research-titleText" title={document.title}>
                  {document.title || t('chatTitleFallback')}
                </span>
                <Tooltip title={t('workbench.rename')}>
                  <Button
                    type="text"
                    size="small"
                    className="jx-research-titleEdit"
                    icon={<FontAwesomeIcon icon={faPen} />}
                    onClick={() => {
                      setTitle(document.title);
                      setEditingTitle(true);
                    }}
                    aria-label={t('workbench.rename')}
                  />
                </Tooltip>
              </span>
            )}
            {(store.hasOpenCellChangeReview || blockedCount > 0) && (
              <span className="jx-research-runtimeMeta">
                {store.hasOpenCellChangeReview
                  ? t('workbench.cellChange.resolveBeforeRun')
                  : t('workbench.blockedRunHint')}
              </span>
            )}
          </div>
          <div className="jx-research-toolbar">
            <Dropdown menu={mobileActionsMenu} trigger={['click']}>
              <Button
                type="text"
                size="small"
                className="jx-research-mobileActions"
                icon={<FontAwesomeIcon icon={faEllipsisVertical} />}
                aria-label={t('workbench.moreActions')}
                data-testid="research-mobile-actions"
              />
            </Dropdown>
            <Tooltip title={t('dataCatalog.open')}>
              <Button
                type="text"
                size="small"
                aria-label={t('dataCatalog.open')}
                data-testid="research-open-data-catalog"
                onClick={onOpenDataCatalog}
              >
                {t('dataCatalog.title')}
              </Button>
            </Tooltip>
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  {
                    key: 'reset',
                    label: t('workbench.reset'),
                    disabled: store.hasActiveRun || store.hasOpenCellChangeReview,
                    onClick: () => void store.resetRuntime(),
                  },
                ],
              }}
            >
              <Button
                type="text"
                className="jx-research-more"
                aria-label={t('workbench.moreActions')}
                icon={<FontAwesomeIcon icon={faEllipsisVertical} />}
              />
            </Dropdown>
            <Tooltip
              title={
                store.hasOpenCellChangeReview
                  ? t('workbench.cellChange.resolveBeforeRun')
                  : store.hasActiveRun
                    ? t('workbench.interruptRun')
                    : blockedCount > 0
                      ? t('workbench.blockedRunHint')
                      : t('workbench.cleanRunHint')
              }
            >
              <Button
                type="primary"
                danger={store.hasActiveRun}
                className="jx-research-runAll"
                data-testid={store.hasActiveRun ? 'research-interrupt' : 'research-run-all'}
                disabled={
                  store.interrupting ||
                  store.hasOpenCellChangeReview ||
                  (!store.hasActiveRun && blockedCount > 0)
                }
                aria-label={
                  store.hasActiveRun ? t('workbench.interruptRun') : t('workbench.cleanRun')
                }
                onClick={() =>
                  void (store.hasActiveRun ? store.interruptRun() : store.runAll(true))
                }
              >
                {t(store.hasActiveRun ? 'workbench.interruptRun' : 'workbench.cleanRun')}
              </Button>
            </Tooltip>
            <Tooltip title={agentOpen ? t('workbench.hideAgent') : t('workbench.showAgent')}>
              <Button
                type="text"
                size="small"
                className="jx-research-agentToggle"
                icon={<FontAwesomeIcon icon={faCommentDots} />}
                aria-label={agentOpen ? t('workbench.hideAgent') : t('workbench.showAgent')}
                onClick={(event) => onToggleAgent(event.currentTarget)}
              />
            </Tooltip>
          </div>
        </header>
        {(store.documentMutationLoader.error ||
          store.documentRunLoader.error ||
          store.affectedRunLoader.error ||
          store.interruptLoader.error ||
          store.cellChangeResolutionLoader.error ||
          store.cellChangeReviewResolutionLoader.error ||
          store.cellChangeRunLoader.error) && (
          <Alert
            className="jx-research-workspaceAlert"
            type="error"
            showIcon
            title={
              store.documentMutationLoader.errorObject?.message ??
              store.documentRunLoader.errorObject?.message ??
              store.affectedRunLoader.errorObject?.message ??
              store.interruptLoader.errorObject?.message ??
              store.cellChangeResolutionLoader.errorObject?.message ??
              store.cellChangeReviewResolutionLoader.errorObject?.message ??
              store.cellChangeRunLoader.errorObject?.message
            }
          />
        )}
        {store.runInterrupted && (
          <Alert
            className="jx-research-workspaceAlert"
            type="info"
            showIcon
            closable
            title={t('workbench.runInterrupted')}
            onClose={() => store.clearRunInterrupted()}
          />
        )}
        <div className="jx-research-documentScroll">
          <div className="jx-research-document" data-testid="research-document">
            {document.cells.map((cell, index) => {
              const previous = document.cells[index - 1];
              if (isResultNote(previous, cell, editingNotes)) {
                return null;
              }

              const next = document.cells[index + 1];
              const explanation = isResultNote(cell, next, editingNotes) && (
                <ResearchCell
                  key={next.id}
                  cell={next}
                  ordinal={index + 2}
                  onEditNote={editNote}
                  inline
                  highlighted={highlightedCellId === next.id}
                  onOpenAgent={onOpenAgent}
                />
              );

              return (
                <ResearchCell
                  key={cell.id}
                  cell={cell}
                  ordinal={index + 1}
                  explanation={explanation}
                  onEditNote={editNote}
                  highlighted={highlightedCellId === cell.id}
                  onOpenAgent={onOpenAgent}
                />
              );
            })}
            <Tooltip title={t('workbench.addCell')}>
              <Dropdown menu={addMenu} trigger={['click']}>
                <Button
                  type="text"
                  className="jx-research-addCell"
                  disabled={store.hasActiveRun || store.hasOpenCellChangeReview}
                  icon={<FontAwesomeIcon icon={faPlus} />}
                  aria-label={t('workbench.addCell')}
                >
                  {t('workbench.addCell')}
                </Button>
              </Dropdown>
            </Tooltip>
          </div>
        </div>
      </div>
    );
  },
  'ResearchWorkspace',
);

/**
 * 图表和短表后的 Markdown 小节或公式随表显示。保留原单元、编号和编辑操作。
 *
 * Place a following Markdown subsection or formula alongside a chart and short table.
 * Keep the original cell identity, ordinal and editing controls.
 */
function isResultNote(
  previous: ResearchCellV1,
  next: ResearchCellV1,
  editing: Map<string, boolean>,
) {
  return (
    previous?.kind === 'python' &&
    previous.outputs.length === 2 &&
    previous.outputs[0].type === 'chart' &&
    isShortTable(previous.outputs[1]) &&
    next?.kind === 'markdown' &&
    !next.outputs.length &&
    (editing.get(next.id) ??
      (next.source.length <= 400 && /^(?:#{3,6}\s|\$\$)/.test(next.source.trimStart())))
  );
}

/**
 * 按 Cell 类型装配编辑器、输出和依赖提示，并连接自动保存及提案审阅。
 *
 * Compose cell editing, output and dependency indicators with autosave and proposal review.
 */
const ResearchCell = complex.component(
  ({
    cell,
    ordinal,
    explanation,
    inline = false,
    onEditNote,
    highlighted,
    onOpenAgent,
  }: {
    cell: ResearchCellV1;
    explanation?: ReactNode;
    inline?: boolean;
    onEditNote: (id: string, inline?: boolean) => void;
    ordinal: number;
    highlighted: boolean;
    onOpenAgent: (trigger: HTMLElement) => void;
  }) => {
    const store = complex.useStore();
    const { t } = useTranslation('research');
    const [markdownEditing, setMarkdownEditing] = useState(false);
    const draftState = store.cellDraft(cell.id);
    const draft = draftState?.draft ?? cell.source;
    const saveStatus = draftState?.status ?? 'saved';
    const [moreOpen, setMoreOpen] = useState(false);
    const [recentlySaved, setRecentlySaved] = useState(false);

    useEffect(() => {
      if (saveStatus !== 'saved') {
        setRecentlySaved(true);
        return;
      }
      if (!recentlySaved) {
        return;
      }

      const timer = window.setTimeout(() => setRecentlySaved(false), 3000);
      return () => window.clearTimeout(timer);
    }, [saveStatus, recentlySaved]);

    const showSave = recentlySaved || saveStatus !== 'saved';
    const hasStaleOutput = cell.status === 'stale' && cell.outputs.length > 0;
    const plainMarkdown =
      cell.kind === 'markdown' &&
      !cell.outputs.length &&
      (cell.status === 'idle' || cell.status === 'success');
    const showStatus =
      !plainMarkdown && !hasStaleOutput && !(cell.status === 'success' && showSave);
    const changeReview = store.cellChangeReview(cell.id);
    const activeReview = store.document?.activeCellChangeReview;
    const busy = store.busyCellId === cell.id || cell.status === 'running';
    const affectedBusy = store.affectedRunningCellId === cell.id;
    const cellRunActive = store.busyCellId === cell.id || affectedBusy;
    const attachedToAgent = store.agentContextCellIds.includes(cell.id);
    const documentCells = store.document?.cells ?? [];
    const downstreamCellIdSet = new Set(
      researchDownstreamDependencyCellIds(documentCells, [cell.id]),
    );
    const downstreamCells = documentCells.filter((candidate) =>
      downstreamCellIdSet.has(candidate.id),
    );
    const affectedBranchBlocked = [cell, ...downstreamCells].some(
      (candidate) => candidate.status === 'blocked',
    );
    const ordinalByCellId = new Map(
      documentCells.map((candidate, index) => [candidate.id, index + 1]),
    );
    const hasUnsavedCells = documentCells.some((candidate) => {
      const status = store.cellDraft(candidate.id)?.status;
      return status !== undefined && status !== 'saved';
    });
    const anotherRunActive =
      store.documentRunning ||
      (store.busyCellId !== null && store.busyCellId !== cell.id) ||
      (store.affectedRunningCellId !== null && store.affectedRunningCellId !== cell.id);
    const run = (): void => {
      void store.runCell(cell.id);
    };
    const save = (): void => {
      void store.flushCellDraft(cell.id);
    };
    const runAffected = (): void => {
      void store.runAffected(cell.id);
    };
    const toggleAgentContext = (trigger: HTMLElement): void => {
      if (attachedToAgent) {
        store.detachAgentContextCell(cell.id);
      } else {
        store.attachAgentContextCell(cell.id);
      }
      onOpenAgent(trigger);
    };
    const dragToAgent = (event: DragEvent<HTMLSpanElement>): void => {
      event.dataTransfer.effectAllowed = 'copy';
      event.dataTransfer.setData(RESEARCH_CELL_DRAG_TYPE, cell.id);
      onOpenAgent(event.currentTarget);
    };
    useEffect(() => {
      setMarkdownEditing(false);
    }, [cell.documentId, cell.id]);
    return (
      <article
        className={classNames('jx-research-cell', `jx-research-cell--${cell.status}`, {
          'jx-research-cell--agentReview': changeReview,
          'jx-research-cell--python': cell.kind === 'python',
          'jx-research-cell--prose': cell.kind === 'markdown' && !markdownEditing && !changeReview,
          'jx-research-cell--referenced': attachedToAgent,
          'jx-research-cell--contextTarget': highlighted,
        })}
        tabIndex={0}
        aria-label={t('workbench.agentCellContext.label', {
          ordinal,
          kind: t(`workbench.cellKind.${cell.kind}`),
        })}
        data-testid={`research-cell-${cell.kind}`}
        data-cell-id={cell.id}
      >
        <header className="jx-research-cellHead">
          <div className="jx-research-cellIdentity">
            <Tooltip title={t('workbench.agentCellContext.drag')}>
              <span
                className="jx-research-cellDragHandle"
                draggable
                data-testid="research-cell-drag-source"
                aria-label={t('workbench.agentCellContext.drag')}
                onDragStart={dragToAgent}
              >
                <FontAwesomeIcon icon={faGripVertical} />
              </span>
            </Tooltip>
            <span className="jx-research-cellOrdinal">{ordinal.toString().padStart(2, '0')}</span>
            <span className="jx-research-cellKind">{t(`workbench.cellKind.${cell.kind}`)}</span>
            {showStatus && <CellStatus status={cell.status} />}
            {showSave && (
              <CellSaveState
                status={saveStatus}
                onRetry={() => void store.flushCellDraft(cell.id)}
              />
            )}
            {changeReview && (
              <span className="jx-research-cellReview" data-testid="research-cell-agent-review">
                <FontAwesomeIcon icon={faCodeCompare} />
                {t('workbench.cellChange.reviewing')}
              </span>
            )}
          </div>
          <div className="jx-research-cellActions">
            <Tooltip
              title={
                attachedToAgent
                  ? t('workbench.agentCellContext.detach')
                  : t('workbench.agentCellContext.attach')
              }
            >
              <Button
                type="text"
                size="small"
                className={classNames('jx-research-cellAgentContext', {
                  'jx-research-cellAgentContext--attached': attachedToAgent,
                })}
                data-testid="research-cell-attach-agent"
                icon={<FontAwesomeIcon icon={faPaperclip} />}
                aria-label={
                  attachedToAgent
                    ? t('workbench.agentCellContext.detach')
                    : t('workbench.agentCellContext.attach')
                }
                aria-pressed={attachedToAgent}
                onClick={(event) => toggleAgentContext(event.currentTarget)}
              >
                {attachedToAgent ? t('workbench.referenced') : null}
              </Button>
            </Tooltip>
            {cell.kind === 'markdown' && !changeReview && (
              <Tooltip title={markdownEditing ? t('workbench.preview') : t('workbench.edit')}>
                <Button
                  type="text"
                  size="small"
                  icon={<FontAwesomeIcon icon={markdownEditing ? faEye : faPen} />}
                  aria-label={markdownEditing ? t('workbench.preview') : t('workbench.edit')}
                  onClick={() => {
                    onEditNote(cell.id, markdownEditing ? undefined : inline);
                    setMarkdownEditing(!markdownEditing);
                  }}
                />
              </Tooltip>
            )}
            <Tooltip
              title={
                store.hasOpenCellChangeReview
                  ? t('workbench.cellChange.resolveBeforeRun')
                  : cell.status === 'blocked'
                    ? t('workbench.blockedRunHint')
                    : cell.kind === 'python' && cellRunActive
                      ? t('workbench.interruptRun')
                      : t('workbench.runShortcut')
              }
            >
              <Button
                type="text"
                size="small"
                className={classNames({
                  'jx-research-interruptAction': cell.kind === 'python' && cellRunActive,
                })}
                loading={busy && !(cell.kind === 'python' && cellRunActive)}
                disabled={
                  store.hasOpenCellChangeReview ||
                  store.interrupting ||
                  cell.status === 'blocked' ||
                  (!cellRunActive && anotherRunActive)
                }
                icon={
                  <FontAwesomeIcon
                    icon={cell.kind === 'python' && cellRunActive ? faStop : faPlay}
                  />
                }
                aria-label={
                  cell.kind === 'python' && cellRunActive
                    ? t('workbench.interruptRun')
                    : t('workbench.runCell')
                }
                onClick={() =>
                  void (cell.kind === 'python' && cellRunActive ? store.interruptRun() : run())
                }
              >
                {cell.kind === 'python' &&
                  t(cellRunActive ? 'workbench.interruptRun' : 'workbench.runCell')}
              </Button>
            </Tooltip>
            <Popover
              destroyOnHidden
              trigger="click"
              placement="bottomRight"
              open={moreOpen}
              onOpenChange={setMoreOpen}
              getPopupContainer={(trigger) => trigger.parentElement}
              content={
                <div
                  className="jx-research-moreOptions"
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      event.currentTarget
                        .closest('.jx-research-cellActions')
                        ?.querySelector<HTMLButtonElement>('[data-testid="research-cell-more"]')
                        ?.focus();
                      setMoreOpen(false);
                    }
                  }}
                >
                  {cell.kind === 'python' && !affectedBusy && (
                    <Button
                      type="text"
                      size="small"
                      disabled={
                        store.hasOpenCellChangeReview ||
                        store.interrupting ||
                        affectedBranchBlocked ||
                        busy ||
                        anotherRunActive
                      }
                      data-testid="research-run-affected"
                      icon={<FontAwesomeIcon icon={faDiagramProject} />}
                      onClick={() => {
                        setMoreOpen(false);
                        runAffected();
                      }}
                    >
                      {t('workbench.runAffected')}
                    </Button>
                  )}
                  <Popconfirm
                    title={t('workbench.deleteCellTitle', {
                      ordinal: String(ordinal).padStart(2, '0'),
                    })}
                    description={
                      downstreamCells.length > 0 ? (
                        <div
                          className="jx-research-deleteImpact"
                          data-testid="research-cell-delete-impact"
                        >
                          <strong className="jx-research-deleteImpactTitle">
                            {t('workbench.deleteCellImpact', { count: downstreamCells.length })}
                          </strong>
                          <ul className="jx-research-deleteImpactList">
                            {downstreamCells.map((downstreamCell) => (
                              <li key={downstreamCell.id}>
                                {t('workbench.agentCellContext.label', {
                                  ordinal: String(
                                    ordinalByCellId.get(downstreamCell.id) ??
                                      downstreamCell.position + 1,
                                  ).padStart(2, '0'),
                                  kind: t(`workbench.cellKind.${downstreamCell.kind}`),
                                })}
                              </li>
                            ))}
                          </ul>
                          <span className="jx-research-deleteImpactHint">
                            {t('workbench.deleteCellImpactHint')}
                          </span>
                        </div>
                      ) : undefined
                    }
                    okText={
                      downstreamCells.length > 0
                        ? t('workbench.deleteCellConfirmImpacted')
                        : t('workbench.deleteCellConfirm')
                    }
                    cancelText={t('workbench.cancel')}
                    cancelButtonProps={{ autoFocus: true }}
                    okButtonProps={{ danger: true }}
                    onConfirm={() => {
                      setMoreOpen(false);
                      return store.deleteCell(cell.id);
                    }}
                  >
                    <Button
                      type="text"
                      size="small"
                      className="jx-research-destructiveAction"
                      disabled={
                        store.hasActiveRun || store.hasOpenCellChangeReview || hasUnsavedCells
                      }
                      icon={<FontAwesomeIcon icon={faTrash} />}
                      aria-label={t('workbench.deleteAction')}
                    >
                      {t('workbench.deleteAction')}
                    </Button>
                  </Popconfirm>
                  {hasUnsavedCells && <span>{t('workbench.saveBeforeDelete')}</span>}
                  {cell.kind === 'python' && affectedBranchBlocked && (
                    <span>{t('workbench.blockedAffectedRunHint')}</span>
                  )}
                </div>
              }
            >
              <Button
                type="text"
                size="small"
                data-testid="research-cell-more"
                aria-label={t('workbench.cellActions')}
                aria-expanded={moreOpen}
                icon={<FontAwesomeIcon icon={faEllipsisVertical} />}
              />
            </Popover>
          </div>
        </header>
        {(saveStatus === 'error' || saveStatus === 'conflict') && (
          <div className="jx-research-saveIssue" role="alert">
            {t(
              saveStatus === 'conflict' ? 'workbench.saveConflictHint' : 'workbench.saveErrorHint',
            )}
          </div>
        )}
        <div className="jx-research-cellBody">
          {changeReview && activeReview ? (
            <Suspense fallback={<div className="jx-research-editorPending" />}>
              <ResearchCodeDiffEditor
                documentId={cell.documentId}
                reviewId={activeReview.id}
                cellId={cell.id}
                cells={(store.document?.cells ?? [])
                  .filter((candidate) => candidate.kind === 'python')
                  .map((candidate) => ({
                    id: candidate.id,
                    source: store.cellDraft(candidate.id)?.draft ?? candidate.source,
                  }))}
                original={changeReview.beforeSource}
                value={draft}
                language={cell.kind === 'markdown' ? 'markdown' : 'python'}
                onChange={(source) => store.changeCellDraft(cell.id, source)}
                onBlur={save}
                onRun={run}
              />
            </Suspense>
          ) : cell.kind === 'markdown' ? (
            markdownEditing ? (
              <Input.TextArea
                className="jx-research-markdownEditor"
                autoSize={{ minRows: 5, maxRows: 18 }}
                value={draft}
                onChange={(event) => store.changeCellDraft(cell.id, event.target.value)}
                onBlur={save}
              />
            ) : (
              <div className="jx-research-markdownPreview">
                <Markdown text={draft} />
              </div>
            )
          ) : (
            <Suspense fallback={<div className="jx-research-editorPending" />}>
              <ResearchCodeEditor
                documentId={cell.documentId}
                cellId={cell.id}
                cells={(store.document?.cells ?? [])
                  .filter((candidate) => candidate.kind === 'python')
                  .map((candidate) => ({
                    id: candidate.id,
                    source: store.cellDraft(candidate.id)?.draft ?? candidate.source,
                  }))}
                value={draft}
                language="python"
                onChange={(source) => store.changeCellDraft(cell.id, source)}
                onBlur={save}
                onRun={run}
              />
            </Suspense>
          )}
          {hasStaleOutput && (
            <div className="jx-research-staleNotice">
              <FontAwesomeIcon icon={faTriangleExclamation} />
              <div className="jx-research-staleText">
                <strong>{t('workbench.status.stale')}</strong>
                <span>{t('workbench.staleNotice')}</span>
              </div>
              <Button
                type="link"
                disabled={store.hasOpenCellChangeReview || store.hasActiveRun}
                onClick={run}
              >
                {t('workbench.recalculate')}
              </Button>
            </div>
          )}
          {cell.status === 'blocked' && (
            <div className="jx-research-blockedNotice" data-testid="research-cell-blocked-notice">
              <FontAwesomeIcon icon={faTriangleExclamation} />
              <div className="jx-research-blockedNoticeBody">
                <strong>{t('workbench.blockedNoticeTitle')}</strong>
                <span>{t('workbench.blockedNoticeHint')}</span>
                {cell.dependencyIssues.map((issue) => (
                  <code key={issue.sourceCellId}>
                    {t('workbench.blockedNoticeIssue', {
                      ordinal: String(issue.sourceCellPosition + 1).padStart(2, '0'),
                      definitions: issue.missingDefinitions.join(', '),
                    })}
                  </code>
                ))}
              </div>
            </div>
          )}
          <ResearchOutputs outputs={cell.outputs} explanation={explanation} />
        </div>
        {cell.kind === 'python' && (cell.definitions.length > 0 || cell.references.length > 0) && (
          <footer className="jx-research-cellDeps">
            {cell.definitions.length > 0 && (
              <span>
                {t('workbench.defines')} <code>{cell.definitions.join(', ')}</code>
              </span>
            )}
            {cell.references.length > 0 && (
              <span>
                {t('workbench.uses')} <code>{cell.references.join(', ')}</code>
              </span>
            )}
          </footer>
        )}
      </article>
    );
  },
  'ResearchCell',
);

function CellStatus({ status }: { status: ResearchCellStatusV1 }) {
  const { t } = useTranslation('research');
  return (
    <span className={`jx-research-cellStatus jx-research-cellStatus--${status}`}>
      <FontAwesomeIcon icon={statusIcon(status)} />
      {t(`workbench.status.${status}`)}
    </span>
  );
}

/**
 * 展示草稿保存、冲突与失败状态，供用户判断输入是否已持久化。
 *
 * Present draft saving, conflict and failure states so users can judge persistence.
 */
function CellSaveState({
  status,
  onRetry,
}: {
  status: ResearchCellSaveStatus;
  onRetry: () => void;
}) {
  const { t } = useTranslation('research');
  const icon =
    status === 'saved'
      ? faCheck
      : status === 'dirty'
        ? faClockRotateLeft
        : status === 'saving'
          ? faSpinner
          : faCircleExclamation;
  return (
    <span
      className={`jx-research-cellSave jx-research-cellSave--${status}`}
      data-testid="research-cell-save-status"
      data-save-status={status}
      title={status === 'conflict' ? t('workbench.saveConflictHint') : undefined}
    >
      <FontAwesomeIcon icon={icon} spin={status === 'saving'} />
      {t(`workbench.saveStatus.${status}`)}
      {status === 'error' && (
        <Tooltip title={t('workbench.retrySave')}>
          <Button
            type="text"
            size="small"
            className="jx-research-cellSaveRetry"
            icon={<FontAwesomeIcon icon={faRotate} />}
            aria-label={t('workbench.retrySave')}
            onClick={onRetry}
          />
        </Tooltip>
      )}
    </span>
  );
}

// —— Agent panel ——

/**
 * 呈现研究消息、上下文、澄清与提案，连接轮次发送和取消。
 *
 * Present research messages, context, clarification and proposals with turn controls.
 */
const ResearchAgentPanel = complex.component(
  ({
    onClose,
    onNavigateToCell,
    onOpenContextSnapshot,
  }: {
    onClose: () => void;
    onNavigateToCell: (cellId: string) => void;
    onOpenContextSnapshot: (cell: ResearchCellContextCellV1) => void;
  }) => {
    const store = complex.useStore();
    const { t } = useTranslation('research');
    const messagesRef = useRef<HTMLDivElement>(null);
    const [contextDragActive, setContextDragActive] = useState(false);
    const backButton = useRef<HTMLButtonElement>(null);

    useLayoutEffect(() => {
      if (window.matchMedia('(width < 1280px)').matches) {
        backButton.current?.focus({ preventScroll: true });
      }
    }, []);

    useLayoutEffect(() => {
      const messages = messagesRef.current;
      if (messages) {
        messages.scrollTop = messages.scrollHeight;
      }
    }, [store.documentId, store.chatMessages.length]);
    const agentBusy = store.sending || store.turnStream.streaming;
    const contextCells = store.agentContextCells;
    const dependencyCells = store.agentContextDependencyCells;
    const canSubmit = Boolean(store.prompt.trim()) && !store.hasPendingClarification && !agentBusy;
    const acceptsCellDrag = (event: DragEvent<HTMLElement>): boolean =>
      Array.from(event.dataTransfer.types).includes(RESEARCH_CELL_DRAG_TYPE);
    return (
      <aside className="jx-research-agentPanel">
        <header className="jx-research-agentHead">
          <Button
            type="text"
            size="small"
            ref={backButton}
            className="jx-research-agentClose"
            icon={<FontAwesomeIcon icon={faArrowLeft} />}
            aria-label={t('workbench.backToDocument')}
            data-testid="research-mobile-agent-close"
            onClick={onClose}
          />
          <div>
            <strong>{t('workbench.agentTitle')}</strong>
            <span>
              {contextCells.length > 0
                ? dependencyCells.length > 0
                  ? t('workbench.agentCellContext.attachedDependencyCount', {
                      attached: contextCells.length,
                      dependencies: dependencyCells.length,
                    })
                  : t('workbench.agentCellContext.attachedCount', { count: contextCells.length })
                : t('workbench.agentContext')}
            </span>
          </div>
        </header>
        <div ref={messagesRef} className="jx-research-agentMessages">
          {store.chatMessages.length === 0 && !agentBusy && (
            <div className="jx-research-agentEmpty">
              <strong>{t('workbench.agentEmptyTitle')}</strong>
              <p>{t('workbench.agentEmptyHint')}</p>
            </div>
          )}
          {store.chatMessages.map((message, index) => (
            <div
              key={message.id ?? index}
              className={classNames(
                'jx-research-agentMessage',
                `jx-research-agentMessage--${message.role}`,
              )}
            >
              <MessageParts
                message={message}
                busyResearchCellChangeId={store.resolvingProposalId}
                busyResearchCellChangeRunId={store.runningProposalId}
                busyResearchCellChangeExplanationId={store.explainingAttemptId}
                researchCellChangeAttempts={store.document?.cellChangeAttempts}
                researchDocumentContentRevision={store.document?.contentRevision}
                busyResearchClarificationId={store.answeringClarificationId}
                researchCells={store.document?.cells}
                onNavigateResearchCellContext={onNavigateToCell}
                onOpenResearchCellContextSnapshot={onOpenContextSnapshot}
                onAnswerResearchClarification={(clarification, selections) =>
                  store.answerClarification(clarification, selections)
                }
                onApplyResearchCellChange={(proposalId) =>
                  store.applyCellChangeProposal(proposalId)
                }
                onRejectResearchCellChange={(proposalId) =>
                  store.rejectCellChangeProposal(proposalId)
                }
                onAcceptResearchCellChangeReview={(proposalId) =>
                  store.acceptCellChangeReview(proposalId)
                }
                onRevertResearchCellChangeReview={(proposalId) =>
                  store.revertCellChangeReview(proposalId)
                }
                onRunResearchCellChange={(proposalId) => store.runCellChangeProposal(proposalId)}
                onExplainResearchCellChangeAttempt={(attempt) =>
                  store.explainCellChangeAttempt(attempt)
                }
              />
            </div>
          ))}
          {agentBusy && <AgentPending stream={store.turnStream} />}
        </div>
        <div
          className={classNames('jx-research-agentComposer', {
            'jx-research-agentComposer--dragActive': contextDragActive,
          })}
          onDragOver={(event) => {
            if (!acceptsCellDrag(event)) {
              return;
            }
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
            setContextDragActive(true);
          }}
          onDragLeave={(event) => {
            if (event.relatedTarget && event.currentTarget.contains(event.relatedTarget as Node)) {
              return;
            }
            setContextDragActive(false);
          }}
          onDrop={(event) => {
            if (!acceptsCellDrag(event)) {
              return;
            }
            event.preventDefault();
            const cellId = event.dataTransfer.getData(RESEARCH_CELL_DRAG_TYPE);
            if (cellId) {
              store.attachAgentContextCell(cellId);
            }
            setContextDragActive(false);
          }}
          onMouseDown={(event) => {
            const target = event.target as HTMLElement;
            if (!target.closest('button, textarea')) {
              event.currentTarget.querySelector('textarea')?.focus();
            }
          }}
        >
          {contextCells.length > 0 && (
            <div className="jx-research-agentContext" data-testid="research-agent-cell-context">
              {contextCells.map((cell) => (
                <span
                  key={cell.id}
                  className="jx-research-agentContextChip"
                  data-testid={`research-agent-context-${cell.id}`}
                >
                  <Button
                    type="text"
                    size="small"
                    className="jx-research-agentContextLink"
                    icon={<FontAwesomeIcon icon={faPaperclip} />}
                    aria-label={t('workbench.agentCellContext.navigate', {
                      ordinal: String(cell.position + 1).padStart(2, '0'),
                    })}
                    onClick={() => onNavigateToCell(cell.id)}
                  >
                    {t('workbench.agentCellContext.label', {
                      ordinal: String(cell.position + 1).padStart(2, '0'),
                      kind: t(`workbench.cellKind.${cell.kind}`),
                    })}
                  </Button>
                  <Button
                    type="text"
                    size="small"
                    icon={<FontAwesomeIcon icon={faXmark} />}
                    aria-label={t('workbench.agentCellContext.remove', {
                      ordinal: String(cell.position + 1).padStart(2, '0'),
                    })}
                    onClick={() => store.detachAgentContextCell(cell.id)}
                  />
                </span>
              ))}
              {dependencyCells.map((cell) => (
                <Button
                  key={cell.id}
                  type="text"
                  size="small"
                  className="jx-research-agentContextChip jx-research-agentContextChip--dependency"
                  data-testid={`research-agent-dependency-${cell.id}`}
                  icon={<FontAwesomeIcon icon={faDiagramProject} />}
                  aria-label={t('workbench.agentCellContext.navigateDependency', {
                    ordinal: String(cell.position + 1).padStart(2, '0'),
                  })}
                  onClick={() => onNavigateToCell(cell.id)}
                >
                  {t('workbench.agentCellContext.dependencyLabel', {
                    ordinal: String(cell.position + 1).padStart(2, '0'),
                    kind: t(`workbench.cellKind.${cell.kind}`),
                  })}
                </Button>
              ))}
            </div>
          )}
          <div className="jx-research-agentInputRow">
            <ResearchPromptBox
              className="jx-research-agentPrompt"
              value={store.prompt}
              placeholder={
                store.hasPendingClarification
                  ? t('workbench.clarification.answerBeforeContinuing')
                  : t('workbench.agentPlaceholder')
              }
              autoSize={{ minRows: 3, maxRows: 10 }}
              disabled={store.hasPendingClarification || agentBusy}
              onChange={(value) => store.setPrompt(value)}
              onSubmit={() => void store.send(store.prompt)}
            />
            <Button
              className="jx-research-agentSend"
              loading={agentBusy}
              disabled={!canSubmit}
              aria-label={t('workbench.sendAgent')}
              onClick={() => void store.send(store.prompt)}
            >
              {t('workbench.sendAgent')}
            </Button>
          </div>
        </div>
      </aside>
    );
  },
  'ResearchAgentPanel',
);

/**
 * 只读展示发送给 Agent 的 Cell 源码快照，支持核对当时上下文。
 *
 * Render the exact cell source snapshot sent to the agent for context review.
 */
function ResearchCellContextSnapshotModal({
  cell,
  currentCell,
  onClose,
  onNavigateToCell,
}: {
  cell: ResearchCellContextCellV1 | null;
  currentCell?: ResearchCellV1;
  onClose: () => void;
  onNavigateToCell: (cellId: string) => void;
}) {
  const { t } = useTranslation('research');
  const state = cell ? researchCellContextSnapshotState(cell, currentCell) : 'deleted';
  return (
    <Modal
      open={Boolean(cell)}
      className="jx-research-contextSnapshotModal"
      title={t('workbench.agentCellContext.snapshot.title')}
      width={760}
      footer={[
        <Button key="close" onClick={onClose}>
          {t('workbench.agentCellContext.snapshot.close')}
        </Button>,
        ...(cell && currentCell
          ? [
              <Button key="navigate" type="primary" onClick={() => onNavigateToCell(cell.cellId)}>
                {t('workbench.agentCellContext.snapshot.navigateCurrent')}
              </Button>,
            ]
          : []),
      ]}
      onCancel={onClose}
    >
      {cell && (
        <div className="jx-research-contextSnapshot" data-testid="research-context-snapshot">
          <div className="jx-research-contextSnapshotMeta">
            <strong>
              {t(
                (cell.role ?? 'attached') === 'dependency'
                  ? 'workbench.agentCellContext.dependencyLabel'
                  : 'workbench.agentCellContext.label',
                {
                  ordinal: String(cell.position + 1).padStart(2, '0'),
                  kind: t(`workbench.cellKind.${cell.kind}`),
                },
              )}
            </strong>
            <span>{t(`workbench.agentCellContext.snapshot.state.${state}`)}</span>
            <span>
              {t('workbench.agentCellContext.snapshot.revision', {
                revision: cell.revision ?? t('workbench.agentCellContext.snapshot.unknownRevision'),
              })}
            </span>
            {cell.sourceHash && <code>{cell.sourceHash}</code>}
          </div>
          <strong>{t('workbench.agentCellContext.snapshot.source')}</strong>
          {typeof cell.source === 'string' ? (
            <pre>{cell.source}</pre>
          ) : (
            <Alert
              type="info"
              showIcon
              title={t('workbench.agentCellContext.snapshot.legacyUnavailable')}
            />
          )}
        </div>
      )}
    </Modal>
  );
}

/**
 * 收集研究问题并显示选定上下文与发送状态。
 *
 * Collect a research question with selected context and submission state.
 */
function ResearchPromptBox({
  className,
  value,
  onChange,
  onSubmit,
  placeholder,
  autoFocus,
  autoSize,
  disabled,
}: {
  className: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder: string;
  autoFocus?: boolean;
  autoSize: { minRows: number; maxRows: number };
  disabled?: boolean;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      onSubmit();
    }
  };

  return (
    <Input.TextArea
      className={className}
      value={value}
      autoFocus={autoFocus}
      autoSize={autoSize}
      disabled={disabled}
      variant="borderless"
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={onKeyDown}
    />
  );
}

// —— Helpers ——

/**
 * 根据 Cell 状态选择可解释执行图标。
 *
 * Select an execution icon for the cell state.
 */
function statusIcon(status: ResearchCellStatusV1) {
  switch (status) {
    case 'success':
      return faCheck;
    case 'stale':
      return faTriangleExclamation;
    case 'error':
      return faCircleExclamation;
    case 'running':
      return faBolt;
    case 'idle':
      return faClockRotateLeft;
  }
}

const RESEARCH_CELL_DRAG_TYPE = 'application/x-jixie-research-cell';

/**
 * 按视口计算研究侧栏、Cell 与对话分栏宽度。
 *
 * Derive research sidebar, cell and conversation splitter sizes.
 */
function researchSplitterDefaults(agentWidth: number): { main: string; agent: string } {
  const viewportWidth = document.documentElement.clientWidth || 1440;
  const contentWidth = Math.max(viewportWidth - 240, agentWidth);
  const agentFraction = Math.min(agentWidth / contentWidth, 0.45);

  return {
    main: `${((1 - agentFraction) * 100).toFixed(4)}%`,
    agent: `${(agentFraction * 100).toFixed(4)}%`,
  };
}

function defaultAgentOpen(): boolean {
  return !window.matchMedia('(width < 1280px)').matches;
}
