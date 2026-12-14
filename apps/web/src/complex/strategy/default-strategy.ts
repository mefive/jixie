import type { StrategyLanguage } from '@jixie/shared';
import i18n from '@src/i18n';

/**
 * 只在新建或切换策略语言时生成模板。切换界面语言不改写已打开的源码。
 *
 * Localize starter comments at creation time. A UI language change never rewrites open code.
 */
export function starterCode(language: StrategyLanguage): string {
  const t = i18n.getFixedT(null, 'strategy', 'starter');
  if (language === 'python') {
    return `# ${t('intro')}
from jixie import Strategy

strategy = Strategy(
    name="New strategy",
    params={},
    watch=[],
)

@strategy.on_bar
def handle_bar(ctx):
    # ${t('pyBar')}
    pass
`;
  }

  return `// ${t('intro')}
export default defineStrategy({
  name: 'New strategy',
  // ${t('params')}
  params: {},
  onBar(ctx) {
    // ${t('tsBar')}
  },
});

// ${t('example')}
`;
}
