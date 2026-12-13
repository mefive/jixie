import assert from 'node:assert/strict';
import test from 'node:test';
import {
  correlationScale,
  heatCell,
  matrixScale,
  returnScale,
  seriesByKey,
  seriesStyles,
} from './charts';
import { theme, virtualTableTheme } from './theme';
import { colors, typography } from './tokens';

test('primary states, surfaces and input borders have explicit colors', () => {
  assert.equal(theme.token.colorPrimary, '#252525');
  assert.equal(theme.token.colorPrimaryHover, '#3d3d3d');
  assert.equal(theme.token.colorPrimaryActive, '#111111');
  assert.equal(theme.components.Select.optionSelectedBg, '#e7e7e7');
  assert.equal(theme.components.Select.optionActiveBg, '#efefef');
  assert.notEqual(theme.token.colorBorder, theme.token.colorSplit);
  assert.notEqual(theme.token.colorSuccess, colors.down);
  assert.notEqual(theme.token.colorError, colors.up);
});

test('single-line table rows and the virtual scroll estimate use the same compact height', () => {
  const table = theme.components.Table;
  const line = table.cellFontSize * table.lineHeight;
  const estimate = typography.ui.lineHeight + 2 * virtualTableTheme.token.paddingXS + 1;

  assert.equal(line + table.cellPaddingBlock * 2 + 1, 36);
  assert.equal(line + table.cellPaddingBlockSM * 2 + 1, 30);
  assert.equal(estimate, 30);
});

test('chart styles survive reordering and collisions across six series', () => {
  const keys = ['a', 'g', 'm', 's', 'y', 'z'];
  const styles = seriesByKey(keys);

  const original = seriesByKey(['g', 'm']);
  const expanded = seriesByKey(['a', 'g', 'm'], original);

  assert.equal(expanded.get('g'), original.get('g'));
  assert.equal(expanded.get('m'), original.get('m'));
  assert.deepEqual(styles, seriesByKey([...keys].reverse()));
  assert.equal(new Set(styles.values()).size, 6);
  assert.deepEqual(seriesStyles[0], { color: '#202020', type: 'solid', width: 2 });
  assert.deepEqual(
    seriesStyles.slice(1).map((style) => style.color),
    ['#365f99', '#0f726d', '#6046a1', '#92560e', '#ac4772'],
  );
});

test('diverging scales are symmetric, clamp outliers and distinguish missing values from zero', () => {
  assert.equal(heatCell(-0.75, 0.5, correlationScale).background, '#6046a1');
  assert.equal(heatCell(0.75, 0.5, correlationScale).background, '#92560e');
  assert.equal(heatCell(-5, 10, returnScale).background, '#cdebdd');
  assert.equal(heatCell(5, 10, returnScale).background, '#fbd6d9');
  assert.equal(heatCell(-200, 10, returnScale).background, colors.down);
  assert.equal(heatCell(200, 10, returnScale).background, colors.up);
  assert.equal(heatCell(0, 10, returnScale).background, '#f1f1f1');
  assert.equal(heatCell(null, 10, returnScale).background, colors.card);

  const scale = matrixScale([null, -3, 1]);
  assert.equal(scale.cell(0, 0, null).label.formatter, '—');
  assert.equal(scale.cell(0, 1, 0).label.formatter, '0');
  assert.equal(scale.cell(1, 1, -3).label.color, colors.card);
});

test('regular text meets 4.5:1 and essential control borders meet 3:1', () => {
  for (const surface of [colors.card, colors.bg, colors.hover, colors.selected]) {
    assert.ok(contrast(colors.muted, surface) >= 4.5);
    assert.ok(contrast(colors.down, surface) >= 4.5);
    const selected = surface === colors.selected;

    assert.ok(contrast(selected ? colors.upSelected : colors.up, surface) >= 4.5);
    assert.ok(contrast(selected ? colors.secondary : colors.controlBorder, surface) >= 3);
  }

  assert.ok(contrast(colors.error, colors.errorBg) >= 4.5);
  assert.ok(contrast(colors.warning, colors.warningBg) >= 4.5);
  assert.ok(contrast(colors.card, colors.primary) >= 4.5);
});

function contrast(first: string, second: string) {
  const firstLight = luminance(first);
  const secondLight = luminance(second);

  return (Math.max(firstLight, secondLight) + 0.05) / (Math.min(firstLight, secondLight) + 0.05);
}

function luminance(hex: string) {
  const [red, green, blue] = hex
    .slice(1)
    .match(/../g)
    .map((component) => {
      const value = Number.parseInt(component, 16) / 255;

      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });

  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}
