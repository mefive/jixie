import { editorTheme, editorTypography } from '@src/components/monaco-setup';
import { DiffEditor } from '@monaco-editor/react';
import type { ResearchCellChangeOperationV1 } from '@jixie/shared';

/**
 * 提供只读前后源码及语言，供提案 Diff 展示。
 *
 * Supply read-only original and proposed source for diff rendering.
 */
interface ResearchCellChangeDiffProps {
  proposalId: string;
  operation: ResearchCellChangeOperationV1;
}

/**
 * 只读展示 Monaco 差异；应用提案始终由独立明确动作触发。
 *
 * Read-only Monaco diff; applying the proposal always remains a separate explicit action.
 */
export default function ResearchCellChangeDiff({
  proposalId,
  operation,
}: ResearchCellChangeDiffProps) {
  const language = operation.cellKind;
  const modelBase = `file:///research-proposals/${encodeURIComponent(proposalId)}/${encodeURIComponent(operation.operationId)}`;
  return (
    <DiffEditor
      theme={editorTheme}
      height="min(64vh, 620px)"
      original={operation.beforeSource}
      modified={operation.afterSource}
      originalLanguage={language}
      modifiedLanguage={language}
      originalModelPath={`${modelBase}.before.${extension(operation.cellKind)}`}
      modifiedModelPath={`${modelBase}.after.${extension(operation.cellKind)}`}
      options={{
        readOnly: true,
        originalEditable: false,
        automaticLayout: true,
        ...editorTypography,
        minimap: { enabled: false },
        overviewRulerLanes: 0,
        renderOverviewRuler: false,
        renderSideBySide: false,
        scrollBeyondLastLine: false,
        wordWrap: 'on',
        diffWordWrap: 'on',
        padding: { top: 12, bottom: 12 },
        renderIndicators: true,
        enableSplitViewResizing: true,
      }}
    />
  );
}

function extension(kind: ResearchCellChangeOperationV1['cellKind']): string {
  switch (kind) {
    case 'markdown':
      return 'md';
    case 'python':
      return 'py';
  }
}
