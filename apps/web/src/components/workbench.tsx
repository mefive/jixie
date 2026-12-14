import { useMediaQuery } from '@src/styles/use-media-query';
import { Button, Segmented, Splitter } from 'antd';
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import './workbench.css';

interface WorkbenchProps {
  className: string;
  agent: ReactNode;
  editor: ReactNode;
  report: (controls: ReactNode) => ReactNode;
  hasReport: boolean;
  identity: string;
  initialPanel: 'editor' | 'agent';
}

type View = 'split' | 'report' | 'discussion';

/**
 * 首次打开报告时占满内容区。切换视图只改变分栏宽度，保留编辑器、草稿和滚动位置。
 *
 * Open reports at full width. Resize mounted panels to preserve editors, drafts and scroll.
 */
export function Workbench({
  className,
  agent,
  editor,
  report,
  hasReport,
  identity,
  initialPanel,
}: WorkbenchProps) {
  const { t } = useTranslation('common');
  const width = useSyncExternalStore(subscribeToResize, () => document.documentElement.clientWidth);
  const narrow = width < 960;
  const wide = width >= 1280;
  const [mobile, setMobile] = useState<{ identity: string; panel: string }>();
  const defaultPanel = identity ? 'report' : initialPanel;
  const panel = mobile?.identity === identity ? mobile.panel : defaultPanel;
  const [choice, setChoice] = useState<{ identity: string; view: View; previous?: View }>();
  const [agentSize, setAgentSize] = useState(320);
  const [editorFraction, setEditorFraction] = useState(0.46);
  const trigger = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const defaultView = hasReport ? 'report' : 'split';
  const view = choice?.identity === identity ? choice.view : defaultView;
  const discussion = view === 'discussion';
  const split = view === 'split' || (discussion && !wide && choice.previous === 'split');
  const overlay = !wide && !narrow && discussion;
  const sidebar = wide && view !== 'report' ? Math.min(agentSize, width - 860) : 0;
  const remaining = width - sidebar;
  const code = split ? Math.max(420, Math.min(remaining - 440, remaining * editorFraction)) : 0;

  function panelSize(name: string, pixels: number) {
    if (narrow) {
      return name === panel ? '100%' : '0%';
    }

    return `${(pixels / width) * 100}%`;
  }

  const agentWidth = panelSize('agent', sidebar);
  const editorWidth = panelSize('editor', code);
  const reportWidth = panelSize('report', remaining - code);

  function switchView(next: View) {
    if (next === 'discussion' && agentSize === 0) {
      setAgentSize(320);
    }
    setChoice({ identity, view: next, previous: next === 'discussion' ? view : undefined });
  }

  function closeAgent() {
    switchView(choice?.previous ?? defaultView);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  useLayoutEffect(() => {
    if (overlay) {
      sidebarRef.current?.focus({ preventScroll: true });
    }
  }, [overlay]);

  const controls = !narrow && (
    <>
      {(!wide || !split || !sidebar) && (
        <Button
          ref={trigger}
          data-testid="workbench-assistant"
          type="text"
          aria-expanded={discussion}
          onClick={() => (discussion ? closeAgent() : switchView('discussion'))}
        >
          {t(discussion ? 'workbench.hideAgent' : 'workbench.agent')}
        </Button>
      )}
      <Button
        data-testid="workbench-toggle-code"
        aria-expanded={split}
        onClick={() => switchView(split ? 'report' : 'split')}
      >
        {t(split ? 'workbench.expandReport' : 'workbench.showCode')}
      </Button>
    </>
  );

  return (
    <section
      className="jx-workbench"
      onKeyDown={(event) => {
        if (overlay && event.key === 'Escape' && !event.defaultPrevented) {
          closeAgent();
        }
      }}
    >
      {narrow && (
        <div className="jx-workbench-toolbar">
          <Segmented
            block
            value={panel}
            onChange={(value) => setMobile({ identity, panel: value })}
            options={[
              { label: t('workbench.report'), value: 'report' },
              { label: t('workbench.editor'), value: 'editor' },
              { label: t('workbench.agent'), value: 'agent' },
            ]}
          />
        </div>
      )}
      <Splitter
        className={className}
        onResize={([assistant, editorWidth, reportWidth]) => {
          if (wide) {
            setAgentSize(assistant);
          }

          if (!narrow && split && editorWidth + reportWidth > 0) {
            setEditorFraction(editorWidth / (editorWidth + reportWidth));
          }
        }}
      >
        <Splitter.Panel
          min={wide && split ? 240 : 0}
          max={520}
          collapsible={wide && split}
          resizable={wide && split}
          size={agentWidth}
          className="jx-workbench-agent"
          style={{ display: agentWidth === '0%' && !overlay ? 'none' : undefined }}
        >
          <div
            ref={sidebarRef}
            tabIndex={overlay ? -1 : undefined}
            className="jx-workbench-sideContent"
          >
            {agent}
          </div>
        </Splitter.Panel>
        <Splitter.Panel
          min={narrow || !split ? 0 : 420}
          resizable={!narrow && split}
          size={editorWidth}
          style={{ display: editorWidth === '0%' ? 'none' : undefined }}
        >
          <div className="jx-workbench-panel" inert={overlay}>
            {editor}
          </div>
        </Splitter.Panel>
        <Splitter.Panel
          min={narrow ? 0 : 440}
          resizable={!narrow && split}
          size={reportWidth}
          style={{ display: reportWidth === '0%' ? 'none' : undefined }}
        >
          <div className="jx-workbench-panel" inert={overlay}>
            {report(controls)}
          </div>
        </Splitter.Panel>
      </Splitter>
      {overlay && (
        <button
          className="jx-workbench-mask"
          aria-label={t('workbench.hideAgent')}
          onClick={closeAgent}
        />
      )}
    </section>
  );
}

/**
 * 移动端用独立按钮收起日志，避免触控分隔条时误操作。切换时保留编辑器。
 *
 * Use a separate touch target for logs on small screens without remounting the editor.
 */
export function EditorWithLog({ children, log }: { children: ReactNode; log: ReactNode }) {
  const { t } = useTranslation('common');
  const mobile = useMediaQuery('(width < 600px)');
  const [closed, setClosed] = useState(false);

  return (
    <Splitter orientation="vertical">
      <Splitter.Panel min="20%" resizable={!mobile}>
        <div className="jx-workbench-codePanel">
          <div className="jx-workbench-codeContent">{children}</div>
          {mobile && (
            <Button
              type="text"
              className="jx-workbench-logToggle"
              aria-expanded={!closed}
              onClick={() => setClosed(!closed)}
            >
              {t(closed ? 'workbench.openLog' : 'workbench.closeLog')}
            </Button>
          )}
        </div>
      </Splitter.Panel>
      <Splitter.Panel
        defaultSize="28%"
        min={mobile ? 0 : '6%'}
        size={mobile ? (closed ? 0 : '28%') : undefined}
        resizable={!mobile}
        collapsible={!mobile}
      >
        {log}
      </Splitter.Panel>
    </Splitter>
  );
}

// —— 报告标题和操作 / Report heading and actions ——

interface ReportHeaderProps {
  title: string;
  status: ReactNode;
  actions: ReactNode;
  summary: string;
  onSettings: () => void;
  extra?: ReactNode;
}

export function ReportHeader({
  title,
  status,
  actions,
  summary,
  onSettings,
  extra,
}: ReportHeaderProps) {
  return (
    <header className="jx-workbench-heading">
      <div className="jx-workbench-title">
        <h1>{title}</h1>
        <span role="status">{status}</span>
      </div>
      <div className="jx-workbench-actions">{actions}</div>
      <div className="jx-workbench-meta">
        <button type="button" className="jx-workbench-summary" onClick={onSettings}>
          {summary}
        </button>
        {extra}
      </div>
    </header>
  );
}

function subscribeToResize(notify: () => void) {
  window.addEventListener('resize', notify);

  return () => window.removeEventListener('resize', notify);
}
