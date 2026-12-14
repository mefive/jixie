import { useMediaQuery } from '@src/styles/use-media-query';
import { editorTheme, editorTypography } from '@src/components/monaco-setup';
import Editor, { type Monaco } from '@monaco-editor/react';
import { useEffect } from 'react';
import { observer } from 'mobx-react';
import * as monaco from 'monaco-editor';
import type { DtsFactorOption, Locale, StrategyLanguage } from '@jixie/shared';
import i18n from '@src/i18n';
import { localeStore } from '@src/i18n/locale-store';
import { getFactorCatalog } from '@src/api/factor';
import { sdkDts } from './sdk-dts';
import { SDK_ENTRIES, LINKABLE_TYPES } from '@jixie/shared';

// Every SDK member name (ctx.* methods + BarRow fields) and the business-type names — the tokens the
// editor turns into clickable links → the doc page.
const MEMBER_NAMES = [...new Set(SDK_ENTRIES.map((e) => e.name))];

// Retained so a locale switch can dispose the previous ambient lib before re-adding the new-locale one.
let monacoRef: Monaco | null = null;
let sdkLibDisposable: monaco.IDisposable | null = null;
let staticSdkInstalled = false;
// The user's factor catalog (presets + own factors) → the FactorKey union members, fetched once per
// page load; only published factors expose a strategyKey.
let factorOptions: DtsFactorOption[] = [];
let factorOptionsRequested = false;

/**
 * 提供已发布因子 key、类型和说明，供策略代码补全。
 *
 * Describe published factor keys, kinds and guidance for strategy completion.
 */
interface FactorReference {
  option: DtsFactorOption;
  start: number;
  end: number;
}

// Find a catalog-backed published factor. Restricting this to known options prevents arbitrary
// strings from becoming navigation links.

/**
 * 从因子目录构造策略编辑器可引用的已发布依赖列表。
 *
 * Build published factor references for strategy editing from the catalog.
 */
function factorReferences(text: string): FactorReference[] {
  const optionsByKey = new Map(factorOptions.map((option) => [option.key, option]));
  const references: FactorReference[] = [];
  const literal = /(['"`])([a-z][a-z0-9_]{0,31})\1/g;
  let match: RegExpExecArray | null;
  while ((match = literal.exec(text)) !== null) {
    const option = optionsByKey.get(match[2]);
    if (option) {
      references.push({ option, start: match.index + 1, end: match.index + 1 + match[2].length });
    }
  }
  return references;
}

function factorUrl(option: DtsFactorOption): string {
  const query = new URLSearchParams({ factor: option.factorId });
  if (option.reportId) {
    query.set('report', option.reportId);
  }
  return `${location.origin}/factors?${query}`;
}

function escapeMarkdown(value: string): string {
  return value.replace(/[\\`*_{}[\]()#+.!|>-]/g, '\\$&');
}

/**
 * 识别策略源码中的因子引用上下文，供已发布因子补全。
 *
 * Resolve factor-reference context in strategy source for published-factor completion.
 */
function factorCompletionContext(
  m: Monaco,
  model: monaco.editor.ITextModel,
  position: monaco.Position,
): { partial: string; range: monaco.IRange } | null {
  const beforeCursor = model.getValueInRange(
    new m.Range(1, 1, position.lineNumber, position.column),
  );
  const call = beforeCursor.match(/\bctx\s*\.\s*factor\s*\(\s*(['"])([^'"]*)$/);
  const declaration = beforeCursor.match(/\bfactors\s*:\s*\[[^\]]*(['"])([^'"]*)$/);
  const match = call ?? declaration;
  if (!match) {
    return null;
  }
  const partial = match[2];
  return {
    partial,
    range: new m.Range(
      position.lineNumber,
      Math.max(1, position.column - partial.length),
      position.lineNumber,
      position.column,
    ),
  };
}

// (Re)register the ambient SDK .d.ts in the given locale — only the doc-comment language changes, so the
// signatures (and thus type-checking) stay identical. Disposing first avoids a duplicate-lib for the path.
function applySdkDts(m: Monaco, locale: Locale) {
  sdkLibDisposable?.dispose();
  sdkLibDisposable = m.languages.typescript.typescriptDefaults.addExtraLib(
    sdkDts(locale, factorOptions),
    'file:///jixie-sdk.d.ts',
  );
}

// ctx.factor autocomplete uses immutable keys from published factors.
function loadFactorOptions(m: Monaco) {
  if (factorOptionsRequested) {
    return;
  }
  factorOptionsRequested = true;
  getFactorCatalog()
    .then((catalog) => {
      factorOptions = catalog.flatMap((meta) =>
        meta.strategyKey
          ? [
              {
                key: meta.strategyKey,
                factorId: meta.key,
                label: `${meta.strategyKey} · ${meta.label}`,
                description: meta.description,
              },
            ]
          : [],
      );
      applySdkDts(m, localeStore.locale);
    })
    .catch(() => {}); // no catalog → only the static engine factors remain available
}

// Teach Monaco the SDK: the locale-independent bits (compiler options + doc link provider) once, then the
// ambient defineStrategy + ctx types in the active locale (re-registered on language switch, see effect).

/**
 * 向 Monaco 注册策略 SDK 类型及已发布因子，保持公开契约一致。
 *
 * Install strategy SDK declarations and published factors into Monaco.
 */
function installSdk(m: Monaco) {
  monacoRef = m;
  if (import.meta.env.DEV) {
    // Debug hook for e2e/devtools probing of the TS worker (never shipped in prod builds).
    (window as unknown as Record<string, unknown>).__monaco = m;
  }
  applySdkDts(m, localeStore.locale);
  loadFactorOptions(m);
  if (staticSdkInstalled) {
    return;
  }
  staticSdkInstalled = true;
  const ts = m.languages.typescript;
  ts.typescriptDefaults.setCompilerOptions({
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.NodeJs,
    allowNonTsExtensions: true,
    noEmit: true,
    strict: false,
    lib: ['es2020'],
  });

  // Cmd+click links only for catalog-backed published factor keys.
  // SDK members/types deliberately do NOT become links: a link's tooltip REPLACES the TypeScript
  // QuickInfo in the hover widget, which used to reduce every ctx.*/BarRow hover to a one-line
  // "cmd+click" hint — the localized JSDoc never showed. Their doc links ride the hover instead.
  m.languages.registerLinkProvider('typescript', {
    provideLinks(model: monaco.editor.ITextModel) {
      const links: monaco.languages.ILink[] = [];
      for (const reference of factorReferences(model.getValue())) {
        const s = model.getPositionAt(reference.start);
        const e = model.getPositionAt(reference.end);
        links.push({
          range: {
            startLineNumber: s.lineNumber,
            startColumn: s.column,
            endLineNumber: e.lineNumber,
            endColumn: e.column,
          },
          url: factorUrl(reference.option),
          tooltip: i18n.t('strategy:factorLinkTooltip', { name: reference.option.label }),
        });
      }
      return { links };
    },
  });

  // Hover: published-factor reference cards and a doc link appended under the TS
  // QuickInfo for SDK members/types (hover-provider results merge with the TS hover, unlike links).
  const sdkNames = new Set<string>([...MEMBER_NAMES, ...LINKABLE_TYPES]);
  m.languages.registerHoverProvider('typescript', {
    /**
     * 解析 SDK 方法或因子身份并返回编辑器 hover 说明。
     *
     * Resolve SDK or factor references into editor hover information.
     */
    provideHover(model: monaco.editor.ITextModel, position: monaco.Position) {
      const offset = model.getOffsetAt(position);
      const reference = factorReferences(model.getValue()).find(
        (candidate) => offset >= candidate.start && offset <= candidate.end,
      );
      if (reference) {
        const s = model.getPositionAt(reference.start);
        const e = model.getPositionAt(reference.end);
        const contents: monaco.IMarkdownString[] = [
          { value: `**${escapeMarkdown(reference.option.label)}**` },
          { value: `\`${reference.option.key}\`` },
        ];
        if (reference.option.description) {
          contents.push({ value: escapeMarkdown(reference.option.description) });
        }
        contents.push({
          value: `[${i18n.t('strategy:factorImplementationLink')}](${factorUrl(reference.option)})`,
        });
        return {
          range: new m.Range(s.lineNumber, s.column, e.lineNumber, e.column),
          contents,
        };
      }

      const word = model.getWordAtPosition(position);
      if (!word) {
        return null;
      }
      const prefix = model.getLineContent(position.lineNumber).slice(0, word.startColumn - 1);
      const account = prefix.match(/\b(stock)\s*\.\s*$/)?.[1];
      const anchor = account ? `${account}.${word.word}` : word.word;
      if (!sdkNames.has(anchor)) {
        return null;
      }
      return {
        range: new m.Range(
          position.lineNumber,
          word.startColumn,
          position.lineNumber,
          word.endColumn,
        ),
        contents: [
          {
            value: `[📖 ${i18n.t('strategy:sdkDocTooltip', { name: anchor })}](${location.origin}/docs/sdk#${anchor})`,
          },
        ],
      };
    },
  });

  // TypeScript's literal-union completion proves a key is valid but renders it as an anonymous
  // string. This product completion keeps identity understandable: search by key or display name,
  // show both, and insert only the immutable raw key used by the runtime.
  m.languages.registerCompletionItemProvider('typescript', {
    triggerCharacters: ["'", '"'],
    provideCompletionItems(model: monaco.editor.ITextModel, position: monaco.Position) {
      const context = factorCompletionContext(m, model, position);
      if (!context) {
        return { suggestions: [] };
      }
      return {
        suggestions: factorOptions.map((option) => ({
          label: {
            label: option.key,
            description: option.label.replace(`${option.key} · `, ''),
          },
          kind: m.languages.CompletionItemKind.Value,
          detail: option.description,
          documentation: {
            value: `**${escapeMarkdown(option.label)}**${option.description ? `\n\n${escapeMarkdown(option.description)}` : ''}\n\n[${i18n.t('strategy:factorImplementationLink')}](${factorUrl(option)})`,
          },
          filterText: `${option.key} ${option.label}`,
          insertText: option.key,
          range: context.range,
          sortText: `0_${option.key}`,
        })),
      };
    },
  });
}

/**
 * 加载公开 SDK 声明以提供策略代码补全、类型检查与上下文帮助。
 *
 * The strategy code editor — Monaco with the SDK types loaded, so the user gets autocomplete on `ctx`
 * and type errors against the real API. Lazy-loaded (Monaco is heavy → its own chunk). `observer` so the
 * hover docs re-register live when the global locale switches.
 */
function CodeEditor({
  value,
  language,
  onChange,
}: {
  value: string;
  language: StrategyLanguage;
  onChange: (v: string) => void;
}) {
  const mobile = useMediaQuery('(width < 600px)');
  const locale = localeStore.locale;

  // Re-register the ambient SDK .d.ts whenever the UI locale changes so hover docs switch language live
  // (Monaco is a module-global TS worker; installSdk sets monacoRef once the editor has mounted).
  useEffect(() => {
    if (monacoRef) {
      applySdkDts(monacoRef, locale);
    }
  }, [locale]);

  return (
    <Editor
      theme={editorTheme}
      height="100%"
      language={language}
      path={language === 'python' ? 'file:///strategy.py' : 'file:///strategy.ts'}
      value={value}
      onChange={(v) => onChange(v ?? '')}
      beforeMount={installSdk}
      onMount={(editor) => {
        // Jump to the SDK doc for the symbol under the cursor (right-click menu + ⌘/Ctrl+I) — a keyboard
        // alternative to Cmd+clicking the symbol (the link provider points to /docs/sdk#name).
        editor.addAction({
          id: 'jixie.openSdkDoc',
          label: i18n.t('strategy:sdkDocMenuLabel'),
          contextMenuGroupId: 'navigation',
          contextMenuOrder: 1.5,
          keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyI],

          /**
           * 根据光标方法和账户命名空间打开精确 SDK 文档锚点。
           *
           * Open the SDK documentation anchor for the method and account namespace under the cursor.
           */
          run(ed) {
            const pos = ed.getPosition();
            const model = ed.getModel();
            const word = pos ? model?.getWordAtPosition(pos) : undefined;
            const prefix =
              pos && word
                ? model?.getLineContent(pos.lineNumber).slice(0, word.startColumn - 1)
                : '';
            const account = prefix?.match(/\b(stock)\s*\.\s*$/)?.[1];
            const anchor = word ? (account ? `${account}.${word.word}` : word.word) : undefined;
            window.open(anchor ? `/docs/sdk#${anchor}` : '/docs/sdk', '_blank');
          },
        });
      }}
      options={{
        ...editorTypography,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        tabSize: 2,
        automaticLayout: true,
        wordWrap: mobile ? 'on' : 'off',
        lineNumbersMinChars: mobile ? 2 : 5,
        padding: { top: 12, bottom: 12 },
        renderLineHighlight: 'none',
        overviewRulerLanes: 0,
        // Render hover / suggest / etc. in a fixed root container so they escape the editor wrapper's
        // overflow:hidden clipping (like VS Code) — a hover above the editor's top edge no longer gets cut.
        fixedOverflowWidgets: true,
      }}
    />
  );
}

export default observer(CodeEditor);
