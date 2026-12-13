import { colors, fonts, typography } from '@src/styles/tokens';
import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import tsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';

// Monaco shares one worker registry across editors. Register every supported language once so
// lazy editor imports cannot replace a TypeScript or JSON worker with the default editor worker.
self.MonacoEnvironment = {
  /**
   * 按语言选择 Monaco Worker，避免编辑器服务使用错误运行入口。
   *
   * Select the appropriate Monaco worker for each language service.
   */
  getWorker(_workerId, label) {
    switch (label) {
      case 'typescript':
      case 'javascript':
        return new tsWorker();
      case 'json':
        return new jsonWorker();
      default:
        return new editorWorker();
    }
  },
};
loader.config({ monaco });

export const editorTheme = 'jixie';
export const editorTypography = { ...typography.data, fontFamily: fonts.code };

// Monaco 在同一页面共享主题，普通编辑器和差异视图必须使用同一套配置。
// Monaco shares its theme across all editors and diff views on the page.
monaco.editor.defineTheme(editorTheme, {
  base: 'vs',
  inherit: true,
  rules: [],
  colors: {
    'editor.background': colors.card,
    'editor.foreground': colors.ink,
    'editor.lineHighlightBackground': colors.bg,
    'editor.selectionBackground': colors.selected,
    'editorGutter.background': colors.card,
    'editorLineNumber.foreground': colors.muted,
    'editorLineNumber.activeForeground': colors.ink,
    'editorCursor.foreground': colors.ink,
    focusBorder: colors.ink,
    'diffEditor.insertedLineBackground': colors.addedBg,
    'diffEditor.insertedTextBackground': colors.added + '22',
    'diffEditor.removedLineBackground': colors.removedBg,
    'diffEditor.removedTextBackground': colors.removed + '22',
    'diffEditorGutter.insertedLineBackground': colors.addedBg,
    'diffEditorGutter.removedLineBackground': colors.removedBg,
    'diffEditor.border': colors.line,
    'diffEditor.diagonalFill': colors.line + '33',
  },
});
