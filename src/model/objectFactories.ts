import { uid, textStyle } from './factories';
import type { ChartElement, IconElement, ShapeElement, Size, TableElement, TextElement, Theme } from './types';

const centered = (size: Size, w: number, h: number) => ({ x: Math.round((size.w - w) / 2), y: Math.round((size.h - h) / 2), w, h });

export function createTable(theme: Theme, size: Size, rows = 3, cols = 3): TableElement {
  const k = size.h / 1080;
  const w = Math.round(Math.min(size.w * 0.7, cols * 320 * k));
  const h = Math.round(rows * 90 * k);
  return {
    id: uid(),
    type: 'table',
    name: `Table ${rows}×${cols}`,
    ...centered(size, w, h),
    rotation: 0,
    opacity: 1,
    rows: Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => ({ html: r === 0 ? `<p>Heading ${c + 1}</p>` : '<p></p>' })),
    ),
    colWidths: Array.from({ length: cols }, () => 1 / cols),
    headerRow: true,
    banded: true,
    borderColor: '#d4d4d8',
    headerFill: theme.colors.accent1,
    headerColor: '#ffffff',
    bandFill: '#f4f4f5',
    fill: '#ffffff',
    style: textStyle(theme, { fontSize: Math.round(28 * k), verticalAlign: 'middle' }),
  };
}

export const CHART_SAMPLE: Record<ChartElement['chartType'], Pick<ChartElement, 'labels' | 'series'>> = {
  column: { labels: ['Q1', 'Q2', 'Q3', 'Q4'], series: [{ name: '2025', values: [12, 19, 15, 24] }, { name: '2026', values: [16, 22, 21, 30] }] },
  bar: { labels: ['Apples', 'Bananas', 'Mangoes', 'Oranges'], series: [{ name: 'Votes', values: [8, 5, 11, 4] }] },
  line: { labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'], series: [{ name: 'Visitors', values: [120, 180, 160, 240, 290, 340] }] },
  area: { labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], series: [{ name: 'Hours', values: [3, 5, 4, 6, 7] }] },
  pie: { labels: ['Social', 'Search', 'Email', 'Events'], series: [{ name: 'Budget', values: [40, 25, 15, 20] }] },
  doughnut: { labels: ['Done', 'In progress', 'To do'], series: [{ name: 'Tasks', values: [18, 7, 5] }] },
};

export function createChart(theme: Theme, size: Size, chartType: ChartElement['chartType']): ChartElement {
  const k = size.h / 1080;
  const w = Math.round(900 * k);
  const h = Math.round(560 * k);
  const sample = structuredClone(CHART_SAMPLE[chartType]);
  const palette = [theme.colors.accent1, theme.colors.accent2, theme.colors.accent3, theme.colors.accent4];
  sample.series.forEach((s, i) => (s.color = palette[i % palette.length]));
  return {
    id: uid(),
    type: 'chart',
    name: `${chartType[0].toUpperCase()}${chartType.slice(1)} chart`,
    ...centered(size, w, h),
    rotation: 0,
    opacity: 1,
    chartType,
    ...sample,
    showValues: chartType !== 'line',
    textColor: theme.colors.text,
    fontFamily: theme.fonts.body,
  };
}

export const STICKY_COLORS = ['#fde68a', '#fbcfe8', '#bae6fd', '#bbf7d0', '#ddd6fe', '#fed7aa'];

export function createStickyNote(theme: Theme, size: Size, color = STICKY_COLORS[0]): ShapeElement {
  const k = size.h / 1080;
  const s = Math.round(360 * k);
  return {
    id: uid(),
    type: 'shape',
    name: 'Sticky note',
    shape: 'rect',
    ...centered(size, s, s),
    rotation: -2,
    opacity: 1,
    fill: color,
    stroke: 'transparent',
    strokeWidth: 0,
    effects: { shadow: { x: 0, y: Math.round(10 * k), blur: Math.round(22 * k), color: 'rgba(0,0,0,0.22)' } },
    html: '<p>Write a note…</p>',
    style: textStyle(theme, { fontFamily: 'Patrick Hand', fontSize: Math.round(44 * k), color: '#1f2937', align: 'center', verticalAlign: 'middle' }),
  };
}

export function createIcon(svg: string, name: string, size: Size, color: string): IconElement {
  const s = Math.round(240 * (size.h / 1080));
  return { id: uid(), type: 'icon', name, ...centered(size, s, s), rotation: 0, opacity: 1, svg, color };
}

/** "3" or "3 / 12" in the corner, updating on every slide. */
export function createPageNumber(theme: Theme, size: Size, withTotal = false): TextElement {
  const k = size.h / 1080;
  const w = Math.round(220 * k);
  const h = Math.round(56 * k);
  return {
    id: uid(),
    type: 'text',
    name: 'Page number',
    x: size.w - w - Math.round(48 * k),
    y: size.h - h - Math.round(36 * k),
    w,
    h,
    rotation: 0,
    opacity: 1,
    html: withTotal ? '<p>{{page}} / {{total}}</p>' : '<p>{{page}}</p>',
    style: textStyle(theme, { fontSize: Math.round(26 * k), color: theme.colors.text, align: 'right', verticalAlign: 'middle' }),
  };
}
