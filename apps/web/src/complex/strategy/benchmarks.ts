import { seriesStyles } from '@src/styles/charts';

export const BENCHMARKS = [
  { code: 'H00300.CSI', nameKey: 'benchmarkCsi300', lineStyle: seriesStyles[1] },
  { code: '000905.SH', nameKey: 'benchmarkCsi500', lineStyle: seriesStyles[2] },
  { code: '000852.SH', nameKey: 'benchmarkCsi1000', lineStyle: seriesStyles[3] },
  { code: '399006.SZ', nameKey: 'benchmarkChiNext', lineStyle: seriesStyles[4] },
] as const;

export type BenchmarkCode = (typeof BENCHMARKS)[number]['code'];
export type BenchmarkSeries = Partial<Record<BenchmarkCode, { date: string; close: number }[]>>;
