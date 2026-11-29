import { createContext, useContext } from 'react';
import type { ChartElement, DrawingElement, IconElement, TableElement } from '../model/types';

/** Which slide is being rendered, so {{page}} / {{total}} tokens can show live page numbers. */
export const SlideNumberContext = createContext<{ index: number; total: number } | null>(null);

export function usePageTokens() {
  const ctx = useContext(SlideNumberContext);
  return (html: string) =>
    ctx && html.includes('{{') ? html.replaceAll('{{page}}', String(ctx.index + 1)).replaceAll('{{total}}', String(ctx.total)) : html;
}

export const CHART_COLORS = ['#7c3aed', '#06b6d4', '#f59e0b', '#ef4444', '#22c55e', '#ec4899', '#3b82f6', '#84cc16'];

// ------------------------------------------------------------------ Tables
/** Remembers the cell the user last typed in, for "add row/column here". */
export const activeCell: { elementId: string | null; r: number; c: number } = { elementId: null, r: 0, c: 0 };

export function TableContent({
  el,
  editing,
  onCellChange,
}: {
  el: TableElement;
  editing?: boolean;
  onCellChange?: (r: number, c: number, html: string) => void;
}) {
  const tokens = usePageTokens();
  const st = el.style;
  const fontSize = st?.fontSize ?? 28;
  const rows = el.rows;
  return (
    <table
      className={`sc-table ${editing ? 'sc-table-editing' : ''}`}
      style={{
        fontFamily: st ? `"${st.fontFamily}", system-ui, sans-serif` : undefined,
        fontSize,
        color: st?.color ?? '#1f2937',
        textAlign: st?.align ?? 'left',
        lineHeight: st?.lineHeight ?? 1.25,
        background: el.fill ?? 'transparent',
      }}
    >
      <colgroup>
        {el.colWidths.map((w, i) => (
          <col key={i} style={{ width: `${w * 100}%` }} />
        ))}
      </colgroup>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r} style={{ height: `${100 / rows.length}%` }}>
            {row.map((cell, c) => {
              const header = el.headerRow && r === 0;
              const band = el.banded && !header && (r - (el.headerRow ? 1 : 0)) % 2 === 1;
              return (
                <td
                  key={c}
                  colSpan={cell.colSpan}
                  rowSpan={cell.rowSpan}
                  style={{
                    borderColor: el.borderColor,
                    background: cell.fill ?? (header ? el.headerFill ?? '#7c3aed' : band ? el.bandFill ?? '#f5f3ff' : undefined),
                    color: header ? el.headerColor ?? '#ffffff' : undefined,
                    fontWeight: header ? 700 : undefined,
                  }}
                >
                  {editing ? (
                    <div
                      className="sc-cell"
                      contentEditable
                      suppressContentEditableWarning
                      spellCheck
                      dangerouslySetInnerHTML={{ __html: cell.html }}
                      onFocus={() => Object.assign(activeCell, { elementId: el.id, r, c })}
                      onBlur={(e) => onCellChange?.(r, c, e.currentTarget.innerHTML)}
                      onKeyDown={(e) => {
                        if (e.key === 'Tab') {
                          // Tab / Shift+Tab move between cells, like PowerPoint.
                          e.preventDefault();
                          const cells = Array.from(e.currentTarget.closest('table')!.querySelectorAll<HTMLElement>('.sc-cell'));
                          const i = cells.indexOf(e.currentTarget);
                          cells[(i + (e.shiftKey ? -1 : 1) + cells.length) % cells.length]?.focus();
                        }
                      }}
                    />
                  ) : (
                    <div className="sc-cell" dangerouslySetInnerHTML={{ __html: tokens(cell.html) }} />
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ------------------------------------------------------------------ Charts
const fmt = (v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 100) / 10}k` : String(Math.round(v * 100) / 100));

/** Charts drawn as SVG at the element's real size, so text stays crisp. */
export function ChartContent({ el }: { el: ChartElement }) {
  const W = Math.max(50, el.w);
  const H = Math.max(50, el.h);
  const base = Math.max(12, Math.min(W, H) * 0.045);
  const color = el.textColor ?? '#374151';
  const font = el.fontFamily ? `"${el.fontFamily}", system-ui, sans-serif` : 'system-ui, sans-serif';
  const series = el.series.length ? el.series : [{ name: 'Series 1', values: [] }];
  const colorOf = (i: number) => series[i]?.color ?? CHART_COLORS[i % CHART_COLORS.length];
  const isPie = el.chartType === 'pie' || el.chartType === 'doughnut';
  const legendItems = isPie ? el.labels.map((l, i) => ({ name: l, color: CHART_COLORS[i % CHART_COLORS.length] })) : series.map((s, i) => ({ name: s.name, color: colorOf(i) }));
  const showLegend = el.showLegend ?? (isPie || series.length > 1);
  const titleH = el.title ? base * 1.9 : 0;
  const legendH = showLegend ? base * 1.8 : 0;
  const top = titleH + legendH + base * 0.4;

  const legend = showLegend && (
    <g transform={`translate(0, ${titleH})`}>
      {(() => {
        let x = 0;
        const items = legendItems.map((it, i) => {
          const w = base * 1.4 + it.name.length * base * 0.58 + base;
          const g = (
            <g key={i} transform={`translate(${x}, 0)`}>
              <rect width={base} height={base} rx={base * 0.2} fill={it.color} />
              <text x={base * 1.4} y={base * 0.85} fontSize={base * 0.9} fill={color}>
                {it.name}
              </text>
            </g>
          );
          x += w;
          return g;
        });
        return <g transform={`translate(${Math.max(0, (W - x) / 2)}, 0)`}>{items}</g>;
      })()}
    </g>
  );

  let body: React.ReactNode;
  if (isPie) {
    const values = (series[0]?.values ?? []).map((v) => Math.max(0, v || 0));
    const total = values.reduce((a, b) => a + b, 0) || 1;
    const r = Math.max(10, Math.min(W, H - top) / 2 - base);
    const cx = W / 2;
    const cy = top + (H - top) / 2;
    let a0 = -Math.PI / 2;
    body = (
      <g>
        {values.map((v, i) => {
          const a1 = a0 + (v / total) * Math.PI * 2;
          const large = a1 - a0 > Math.PI ? 1 : 0;
          const path =
            values.filter((x) => x > 0).length === 1 && v > 0
              ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
              : `M ${cx} ${cy} L ${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A ${r} ${r} 0 ${large} 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)} Z`;
          const mid = (a0 + a1) / 2;
          const label = el.showValues !== false && v / total > 0.04 && (
            <text x={cx + r * 0.68 * Math.cos(mid)} y={cy + r * 0.68 * Math.sin(mid)} fontSize={base * 0.9} fill="#fff" fontWeight={700} textAnchor="middle" dominantBaseline="middle">
              {Math.round((v / total) * 100)}%
            </text>
          );
          a0 = a1;
          return (
            <g key={i}>
              <path d={path} fill={CHART_COLORS[i % CHART_COLORS.length]} stroke="#fff" strokeWidth={2} />
              {label}
            </g>
          );
        })}
        {el.chartType === 'doughnut' && <circle cx={cx} cy={cy} r={r * 0.55} fill="#fff" />}
      </g>
    );
  } else {
    const all = series.flatMap((s) => s.values.map((v) => v || 0));
    const max = Math.max(1, ...all);
    const nice = (() => {
      const p = Math.pow(10, Math.floor(Math.log10(max)));
      const n = max / p;
      return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
    })();
    const horizontal = el.chartType === 'bar';
    const axisW = base * 3;
    const labelH = base * 1.8;
    const x0 = horizontal ? Math.min(W * 0.3, Math.max(...el.labels.map((l) => l.length), 3) * base * 0.6) : axisW;
    const y0 = top;
    const pw = W - x0 - base * 0.5;
    const ph = H - y0 - labelH;
    const n = Math.max(1, el.labels.length);
    const grid = [0, 0.25, 0.5, 0.75, 1];
    const gridLines = grid.map((g) =>
      horizontal ? (
        <g key={g}>
          <line x1={x0 + pw * g} x2={x0 + pw * g} y1={y0} y2={y0 + ph} stroke="#e5e7eb" />
          <text x={x0 + pw * g} y={y0 + ph + base * 1.2} fontSize={base * 0.8} fill={color} textAnchor="middle">
            {fmt(nice * g)}
          </text>
        </g>
      ) : (
        <g key={g}>
          <line x1={x0} x2={x0 + pw} y1={y0 + ph * (1 - g)} y2={y0 + ph * (1 - g)} stroke="#e5e7eb" />
          <text x={x0 - base * 0.4} y={y0 + ph * (1 - g) + base * 0.3} fontSize={base * 0.8} fill={color} textAnchor="end">
            {fmt(nice * g)}
          </text>
        </g>
      ),
    );
    const slot = (horizontal ? ph : pw) / n;
    let marks: React.ReactNode;
    if (el.chartType === 'line' || el.chartType === 'area') {
      marks = series.map((s, si) => {
        const pts = el.labels.map((_, i) => [x0 + slot * (i + 0.5), y0 + ph * (1 - (s.values[i] || 0) / nice)] as const);
        const d = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
        return (
          <g key={si}>
            {el.chartType === 'area' && pts.length > 1 && <path d={`${d} L ${pts[pts.length - 1][0]} ${y0 + ph} L ${pts[0][0]} ${y0 + ph} Z`} fill={colorOf(si)} opacity={0.25} />}
            <path d={d} fill="none" stroke={colorOf(si)} strokeWidth={Math.max(2, base * 0.22)} strokeLinejoin="round" strokeLinecap="round" />
            {pts.map((p, i) => (
              <g key={i}>
                <circle cx={p[0]} cy={p[1]} r={base * 0.3} fill="#fff" stroke={colorOf(si)} strokeWidth={Math.max(2, base * 0.15)} />
                {el.showValues && (
                  <text x={p[0]} y={p[1] - base * 0.6} fontSize={base * 0.8} fill={color} textAnchor="middle">
                    {fmt(s.values[i] || 0)}
                  </text>
                )}
              </g>
            ))}
          </g>
        );
      });
    } else {
      const groupW = slot * 0.7;
      const bw = groupW / series.length;
      marks = el.labels.map((_, i) =>
        series.map((s, si) => {
          const v = Math.max(0, s.values[i] || 0);
          const len = (v / nice) * (horizontal ? pw : ph);
          const off = slot * i + (slot - groupW) / 2 + bw * si;
          const rect = horizontal ? { x: x0, y: y0 + off, width: len, height: bw * 0.9 } : { x: x0 + off, y: y0 + ph - len, width: bw * 0.9, height: len };
          return (
            <g key={`${i}-${si}`}>
              <rect {...rect} rx={Math.min(6, bw * 0.15)} fill={colorOf(si)} />
              {el.showValues && (
                <text
                  x={horizontal ? rect.x + rect.width + base * 0.3 : rect.x + rect.width / 2}
                  y={horizontal ? rect.y + rect.height / 2 + base * 0.3 : rect.y - base * 0.3}
                  fontSize={base * 0.8}
                  fill={color}
                  textAnchor={horizontal ? 'start' : 'middle'}
                >
                  {fmt(v)}
                </text>
              )}
            </g>
          );
        }),
      );
    }
    const labels = el.labels.map((l, i) =>
      horizontal ? (
        <text key={i} x={x0 - base * 0.4} y={y0 + slot * (i + 0.5) + base * 0.3} fontSize={base * 0.85} fill={color} textAnchor="end">
          {l}
        </text>
      ) : (
        <text key={i} x={x0 + slot * (i + 0.5)} y={y0 + ph + base * 1.2} fontSize={base * 0.85} fill={color} textAnchor="middle">
          {l}
        </text>
      ),
    );
    body = (
      <g>
        {gridLines}
        {marks}
        {labels}
        <line x1={x0} x2={horizontal ? x0 : x0 + pw} y1={horizontal ? y0 : y0 + ph} y2={y0 + ph} stroke="#9ca3af" />
      </g>
    );
  }

  return (
    <svg className="sc-chart" width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ fontFamily: font }}>
      {el.title && (
        <text x={W / 2} y={base * 1.3} fontSize={base * 1.25} fontWeight={700} fill={color} textAnchor="middle">
          {el.title}
        </text>
      )}
      {legend}
      {body}
    </svg>
  );
}

// ------------------------------------------------------------------ Icons & drawings
export function iconDataUrl(el: Pick<IconElement, 'svg' | 'color'>): string {
  const svg = el.color ? el.svg.replaceAll('currentColor', el.color) : el.svg;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Icons render through <img>, so a downloaded SVG can never run scripts. */
export function IconContent({ el }: { el: IconElement }) {
  return <img className="sc-icon" src={iconDataUrl(el)} alt={el.name} draggable={false} />;
}

/** Smooth a freehand stroke: quadratic curves through the midpoints of the samples. */
export function strokePath(p: number[]): string {
  if (p.length < 2) return '';
  if (p.length <= 4) return `M ${p[0]} ${p[1]} L ${p[2] ?? p[0] + 0.1} ${p[3] ?? p[1]}`;
  let d = `M ${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  for (let i = 2; i < p.length - 2; i += 2) {
    const mx = (p[i] + p[i + 2]) / 2;
    const my = (p[i + 1] + p[i + 3]) / 2;
    d += ` Q ${p[i].toFixed(1)} ${p[i + 1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  d += ` L ${p[p.length - 2].toFixed(1)} ${p[p.length - 1].toFixed(1)}`;
  return d;
}

export function drawingSvg(el: DrawingElement): string {
  const paths = el.strokes
    .map((s) => `<path d="${strokePath(s.points)}" fill="none" stroke="${s.color}" stroke-width="${s.width}" stroke-opacity="${s.opacity}" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${el.viewW} ${el.viewH}" width="${el.w}" height="${el.h}" preserveAspectRatio="none">${paths}</svg>`;
}

export function DrawingContent({ el }: { el: DrawingElement }) {
  return (
    <svg className="sc-drawing" width="100%" height="100%" viewBox={`0 0 ${el.viewW} ${el.viewH}`} preserveAspectRatio="none" overflow="visible">
      {el.strokes.map((s, i) => (
        <path key={i} d={strokePath(s.points)} fill="none" stroke={s.color} strokeWidth={s.width} strokeOpacity={s.opacity} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
