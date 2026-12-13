import { Button, Segmented, Splitter } from 'antd';
import { useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import './workbench.css';

interface WorkbenchProps {
  className: string;
  agent: ReactNode;
  editor: ReactNode;
  report: ReactNode;
}

/**
 * 切换屏宽和面板时保留三个子树，避免丢失编辑器选区、对话草稿和报告滚动位置。
 *
 * Keep all three panels mounted across breakpoints to retain editor selection, drafts and scroll.
 */
export function Workbench({ className, agent, editor, report }: WorkbenchProps) {
  const { t } = useTranslation('common');
  const width = useSyncExternalStore(subscribeToResize, () => document.documentElement.clientWidth);
  const narrow = width < 960;
  const wide = width >= 1280;
  const [panel, setPanel] = useState('report');
  const [agentOpen, setAgentOpen] = useState(false);
  const [agentSize, setAgentSize] = useState(340);
  const [editorFraction, setEditorFraction] = useState(0.5);
  const trigger = useRef<HTMLButtonElement>(null);
  const overlay = !narrow && !wide && agentOpen;

  // 拖动后缩小窗口时，先给编辑器和报告预留最小宽度。中屏助手不占分栏宽度。
  // Reserve both minimum widths after resizing. The medium-screen overlay uses no split space.
  const sidebar = wide ? Math.min(agentSize, width - 420 - 440) : 0;
  const remaining = width - sidebar;
  const code = Math.max(420, Math.min(remaining - 440, remaining * editorFraction));

  function panelSize(name: string, pixels: number) {
    if (narrow) {
      return name === panel ? '100%' : '0%';
    }

    return `${(pixels / width) * 100}%`;
  }

  const agentWidth = panelSize('agent', sidebar);
  const editorWidth = panelSize('editor', code);
  const reportWidth = panelSize('report', remaining - code);

  function closeAgent() {
    setAgentOpen(false);
    trigger.current?.focus();
  }

  return (
    <section
      className="jx-workbench"
      onKeyDown={(event) => {
        if (overlay && event.key === 'Escape' && !event.defaultPrevented) {
          closeAgent();
        }
      }}
    >
      {!wide && (
        <div className="jx-workbench-toolbar">
          {narrow ? (
            <Segmented
              block
              value={panel}
              onChange={setPanel}
              options={[
                { label: t('workbench.report'), value: 'report' },
                { label: t('workbench.editor'), value: 'editor' },
                { label: t('workbench.agent'), value: 'agent' },
              ]}
            />
          ) : (
            <Button
              ref={trigger}
              type="text"
              aria-expanded={overlay}
              onClick={() => setAgentOpen(!overlay)}
            >
              {t(overlay ? 'workbench.hideAgent' : 'workbench.agent')}
            </Button>
          )}
        </div>
      )}
      <Splitter
        className={className}
        onResize={([assistant, editor, report]) => {
          if (wide) {
            setAgentSize(assistant);
          }

          if (!narrow && editor + report > 0) {
            setEditorFraction(editor / (editor + report));
          }
        }}
      >
        <Splitter.Panel
          min={wide ? 240 : 0}
          max={wide ? 520 : undefined}
          collapsible={wide}
          resizable={wide}
          size={agentWidth}
          className="jx-workbench-agent"
          style={{ display: agentWidth === '0%' && !overlay ? 'none' : undefined }}
        >
          {agent}
        </Splitter.Panel>
        <Splitter.Panel
          min={narrow ? 0 : 420}
          resizable={!narrow}
          size={editorWidth}
          style={{ display: editorWidth === '0%' ? 'none' : undefined }}
        >
          <div className="jx-workbench-panel" inert={overlay}>
            {editor}
          </div>
        </Splitter.Panel>
        <Splitter.Panel
          min={narrow ? 0 : 440}
          resizable={!narrow}
          size={reportWidth}
          style={{ display: reportWidth === '0%' ? 'none' : undefined }}
        >
          <div className="jx-workbench-panel" inert={overlay}>
            {report}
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

function subscribeToResize(notify: () => void) {
  window.addEventListener('resize', notify);

  return () => window.removeEventListener('resize', notify);
}
