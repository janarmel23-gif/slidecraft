import { create } from 'zustand';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { Modal } from '../../ui/Modal';
import { ChartContent } from '../../render/objects';
import type { ChartElement } from '../../model/types';
import { Icon } from '../../ui/Icon';

const useChartEditor = create<{ id: string | null }>(() => ({ id: null }));
export const openChartEditor = (id: string) => useChartEditor.setState({ id });

const TYPES: { id: ChartElement['chartType']; label: string }[] = [
  { id: 'column', label: 'Column' },
  { id: 'bar', label: 'Bar' },
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
  { id: 'pie', label: 'Pie' },
  { id: 'doughnut', label: 'Doughnut' },
];

/** Spreadsheet-style data editor for charts, with a live preview. */
export function ChartEditorHost() {
  const id = useChartEditor((s) => s.id);
  const chart = useEditor((s) => getCurrentSlide(s)?.elements.find((e) => e.id === id)) as ChartElement | undefined;
  if (!id || !chart) return null;
  const close = () => useChartEditor.setState({ id: null });
  const edit = (fn: (c: ChartElement) => void) =>
    useEditor.getState().updateElements(
      [chart.id],
      (el) => {
        if (el.type === 'chart') fn(el as ChartElement);
      },
      `chart-${chart.id}`,
    );
  const isPie = chart.chartType === 'pie' || chart.chartType === 'doughnut';

  return (
    <Modal title="Edit chart" onClose={close} wide>
      <div className="chart-editor">
        <div className="chart-side">
          <div className="seg chart-types">
            {TYPES.map((t) => (
              <button key={t.id} className={chart.chartType === t.id ? 'active' : ''} onClick={() => edit((c) => void (c.chartType = t.id))}>
                {t.label}
              </button>
            ))}
          </div>
          <label className="field">
            <span>Title</span>
            <input value={chart.title ?? ''} placeholder="Optional chart title" onChange={(e) => edit((c) => void (c.title = e.target.value))} />
          </label>
          <div className="row gap wrap">
            <label className="check">
              <input type="checkbox" checked={chart.showLegend ?? (isPie || chart.series.length > 1)} onChange={(e) => edit((c) => void (c.showLegend = e.target.checked))} /> Legend
            </label>
            <label className="check">
              <input type="checkbox" checked={!!chart.showValues} onChange={(e) => edit((c) => void (c.showValues = e.target.checked))} /> Data labels
            </label>
          </div>
          <div className="data-grid-wrap">
            <table className="data-grid">
              <thead>
                <tr>
                  <th>Label</th>
                  {chart.series.map((s, si) => (
                    <th key={si}>
                      <div className="row">
                        <input type="color" value={/^#[0-9a-f]{6}$/i.test(s.color ?? '') ? s.color : '#7c3aed'} title="Series colour" onChange={(e) => edit((c) => void (c.series[si].color = e.target.value))} />
                        <input className="series-name" value={s.name} onChange={(e) => edit((c) => void (c.series[si].name = e.target.value))} />
                        {chart.series.length > 1 && (
                          <button className="icon-btn tiny" title="Remove series" onClick={() => edit((c) => void c.series.splice(si, 1))}>
                            <Icon name="x" size={12} />
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {chart.labels.map((label, li) => (
                  <tr key={li}>
                    <td>
                      <input value={label} onChange={(e) => edit((c) => void (c.labels[li] = e.target.value))} />
                    </td>
                    {chart.series.map((s, si) => (
                      <td key={si}>
                        <input
                          type="number"
                          value={Number.isFinite(s.values[li]) ? s.values[li] : 0}
                          onChange={(e) => edit((c) => void (c.series[si].values[li] = Number(e.target.value)))}
                        />
                      </td>
                    ))}
                    <td>
                      {chart.labels.length > 1 && (
                        <button className="icon-btn tiny" title="Remove row" onClick={() => edit((c) => { c.labels.splice(li, 1); c.series.forEach((x) => x.values.splice(li, 1)); })}>
                          <Icon name="x" size={12} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row gap">
            <button className="btn small" onClick={() => edit((c) => { c.labels.push(`Item ${c.labels.length + 1}`); c.series.forEach((x) => x.values.push(0)); })}>
              <Icon name="plus" size={14} /> Row
            </button>
            {!isPie && (
              <button className="btn small" onClick={() => edit((c) => void c.series.push({ name: `Series ${c.series.length + 1}`, values: c.labels.map(() => 0) }))}>
                <Icon name="plus" size={14} /> Series
              </button>
            )}
          </div>
        </div>
        <div className="chart-preview">
          <div style={{ width: 520, height: Math.round((520 * chart.h) / chart.w) }}>
            <ChartContent el={{ ...chart, w: chart.w, h: chart.h }} />
          </div>
          <button className="btn primary" onClick={close}>
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
