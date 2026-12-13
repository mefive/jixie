/**
 * 同一套颜色供网页、图表和编辑器使用。运行状态、涨跌和代码增删分别定义。
 *
 * Share colors across the DOM, charts and editors. Keep task, market and diff semantics separate.
 */
export const colors = {
  card: '#ffffff',
  bg: '#f6f6f6',
  hover: '#efefef',
  selected: '#e7e7e7',
  line: '#e4e4e4',
  controlBorder: '#878787',
  muted: '#656565',
  secondary: '#494949',
  ink: '#202020',
  primary: '#252525',
  primaryHover: '#3d3d3d',
  primaryActive: '#111111',
  stale: '#f4f4f4',
  warning: '#855109',
  warningBg: '#fff4de',
  error: '#9f2944',
  errorBg: '#fcebf0',
  up: '#bf353d',
  upSelected: '#b43139',
  down: '#13734f',
  added: '#197044',
  addedBg: '#eaf5ee',
  removed: '#b42318',
  removedBg: '#fcebec',
} as const;

export const fonts = {
  ui: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
  code: 'Menlo, Consolas, monospace',
};

export const typography = {
  page: { fontSize: 28, lineHeight: 38 },
  section: { fontSize: 20, lineHeight: 28 },
  document: { fontSize: 16, lineHeight: 26 },
  ui: { fontSize: 14, lineHeight: 22 },
  data: { fontSize: 13, lineHeight: 20 },
  caption: { fontSize: 12, lineHeight: 18 },
  metric: { fontSize: 24, lineHeight: 32 },
};

export const sizes = {
  unit: 4,
  controlHeight: 32,
  toolbar: 40,
  header: 48,
  touch: 44,
  row: 36,
  compactRow: 30,
  controlRadius: 6,
  panelRadius: 8,
  dialogRadius: 12,
  focus: 2,
};

export const motion = { hover: '0.12s', sidebar: '0.18s' };
export const overlayShadow = '0 8px 24px rgb(0 0 0 / 14%)';

/**
 * 在首屏渲染前设置根变量，挂载到 body 的弹层也可直接使用。
 *
 * Set root properties before rendering so portals mounted on body inherit them too.
 */
export function installDesignTokens() {
  const root = document.documentElement.style;

  for (const [name, value] of Object.entries(colors)) {
    root.setProperty(`--jx-${name}`, value);
  }

  for (const [name, value] of Object.entries(sizes)) {
    root.setProperty(`--jx-${name}`, `${value}px`);
  }

  for (const [name, { fontSize, lineHeight }] of Object.entries(typography)) {
    root.setProperty(`--jx-${name}-size`, `${fontSize}px`);
    root.setProperty(`--jx-${name}-height`, `${lineHeight}px`);
  }

  root.setProperty('--jx-font', fonts.ui);
  root.setProperty('--jx-mono', fonts.code);
  root.setProperty('--jx-hover-duration', motion.hover);
  root.setProperty('--jx-sidebar-duration', motion.sidebar);
  root.setProperty('--jx-overlay-shadow', overlayShadow);
}
