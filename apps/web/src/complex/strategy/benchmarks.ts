import { seriesStyles } from '@src/styles/charts';

export const BENCHMARKS = [
  { code: 'H00300.CSI', nameKey: 'benchmarkCsi300', lineStyle: seriesStyles[1] },
  { code: '000905.SH', nameKey: 'benchmarkCsi500', lineStyle: seriesStyles[2] },
  { code: '000852.SH', nameKey: 'benchmarkCsi1000', lineStyle: seriesStyles[3] },
  { code: '399006.SZ', nameKey: 'benchmarkChiNext', lineStyle: seriesStyles[4] },
] as const;

export type BenchmarkCode = (typeof BENCHMARKS)[number]['code'];
// 空数组表示接口返回了空序列，null 表示加载失败。
// An empty series is a successful response. Null signals a request failure.
export type BenchmarkSeries = Partial<
  Record<BenchmarkCode, { date: string; close: number }[] | null>
>;
