// Created by Jan Armel Java Ajeno. Copyright (c) 2026. All rights reserved.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, FileSpreadsheet, MapPin, Plus, Trash2, TrendingDown, TrendingUp, Minus, UserCheck } from 'lucide-react';
import { combinePeriods, computeDar, errorTotal, hotspots, isDarSheet, isDarWorkbook, isNotCounted, MULTI_SELECT, pickPeriods, readDarWorkbook, SECTION_TITLES, sumDist, type DarItem, type DarPeriod, type SectionId } from '../core/dar';
import { chooseSources, stackSources, type SourceTable } from '../core/mswdSources';
import { caseloadMonth, compareMonths, DEFAULT_PERFORMANCE, ratio, type Level, type PerformanceOptions, type Verdict, type WorkerTrend } from '../core/mswPerformance';
import { ACCEPT, readFileWithGrids } from '../ingest';
import { useStore } from '../state/store';
import { rankedBarsOption } from './analystChart';
import { Modal } from './common';
import { EChart } from './EChart';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const n = (v: number | null | undefined) => (v === null || v === undefined ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: 2 }));
const pct = (v: number | null | undefined, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(d)}%`);
const tick = () => new Promise((r) => setTimeout(r, 30));

/** Reads one file: a report workbook gives its periods, anything else its tables of patient responses. */
export async function readDarFile(f: File, onProgress: (m: string) => void): Promise<DarItem> {
  const { tables, grids } = await readFileWithGrids(f, (m) => onProgress(m), isDarSheet);
  const key = `${f.name}:${f.size}:${f.lastModified}`;
  if (isDarWorkbook(grids)) return { key, fileName: f.name, periods: readDarWorkbook(f.name, grids) };
  return { key, fileName: f.name, tables };
}

type Tab = 'performance' | 'compare' | 'overview' | 'geography' | 'demographics' | 'services' | 'quality';
const TABS: { id: Tab; label: string }[] = [
  { id: 'performance', label: 'MSW Performance' }, { id: 'compare', label: 'Monthly Comparison' }, { id: 'overview', label: 'Overview' },
  { id: 'geography', label: 'Geography' }, { id: 'demographics', label: 'Demographics' }, { id: 'services', label: 'Services & Financial' }, { id: 'quality', label: 'Encoding & Data Quality' },
];

const LEVEL_CLASS: Record<Level, string> = { 'Above team average': 'good', 'At team average': 'good', 'Below team average': 'warn', 'Low caseload': 'bad' };
const VERDICT_CLASS: Record<Verdict, string> = { 'Working properly': 'good', 'Needs improvement': 'warn', 'Needs close supervision': 'bad' };
/** Patients as a share of the team average: 80% or more is working properly, under 50% is a low caseload. */
const vsClass = (v: number) => (v >= 0.8 ? 'good' : v >= 0.5 ? 'warn' : 'bad');
const fixed = (v: number | null | undefined, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toFixed(d));

/** A counted table with bars. Blank and N/A are never in `rows`; shares are of the counted entries (or of patients, for multiple answers). */
function DistTable({ p, id, limit = 12, title }: { p: DarPeriod; id: SectionId; limit?: number; title?: string }) {
  const [all, setAll] = useState(false);
  const s = p.sections[id];
  if (!s || !s.rows.length) return null;
  const multi = MULTI_SELECT.has(id);
  const total = sumDist(s.rows);
  const base = multi ? p.kpis.records : total;
  const shown = all ? s.rows : s.rows.slice(0, limit);
  const notCounted = !multi && p.kpis.records > total && ['sex', 'age3', 'age8', 'patientType', 'classification', 'patientStatus', 'region', 'province', 'municipality', 'service', 'civil', 'philhealth', 'payment'].includes(id) ? p.kpis.records - total : 0;
  return (
    <section className="dar-dist">
      <h4>{title ?? SECTION_TITLES[id]}</h4>
      <table>
        <thead><tr><th>Category</th><th className="num">Count</th><th className="num">{multi ? '% of patients' : '%'}</th><th aria-hidden="true" /></tr></thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.label}><td title={r.label}>{r.label}</td><td className="num">{n(r.count)}</td><td className="num">{pct(base ? r.count / base : null)}</td>
              <td className="bar"><i style={{ width: `${Math.min(100, base ? (r.count / base) * 100 : 0)}%` }} /></td></tr>
          ))}
          {!multi && <tr className="total"><td>TOTAL</td><td className="num">{n(total)}</td><td className="num">100%</td><td /></tr>}
        </tbody>
      </table>
      {s.rows.length > limit && <button className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${s.rows.length}`}</button>}
      {notCounted > 0 && <small className="hint">{n(notCounted)} blank or N/A {notCounted === 1 ? 'entry is' : 'entries are'} not counted.</small>}
    </section>
  );
}

function trendOption(months: string[], patients: number[], average: number[], dark: boolean) {
  const ink = dark ? '#c9d3e0' : '#52606f';
  return {
    grid: { left: 52, right: 52, top: 30, bottom: 40 },
    tooltip: { trigger: 'axis' },
    legend: { bottom: 0, textStyle: { color: ink, fontSize: 11 } },
    xAxis: { type: 'category', data: months, axisLabel: { color: ink, fontSize: 10 } },
    yAxis: [
      { type: 'value', name: 'Patients catered', nameTextStyle: { color: ink }, axisLabel: { color: ink, fontSize: 10 }, splitLine: { lineStyle: { color: dark ? '#2a3442' : '#e3e6ea' } } },
      { type: 'value', name: 'Per MSW', nameTextStyle: { color: ink }, axisLabel: { color: ink, fontSize: 10 }, splitLine: { show: false } },
    ],
    series: [
      { name: 'Patients catered (team)', type: 'bar', data: patients, itemStyle: { color: '#1c5cab', borderRadius: [5, 5, 0, 0] }, barMaxWidth: 38 },
      { name: 'Team average per MSW', type: 'line', yAxisIndex: 1, data: average.map((v) => Math.round(v * 10) / 10), smooth: true, symbolSize: 7, lineStyle: { width: 2.5, color: '#b8860b' }, itemStyle: { color: '#b8860b' } },
    ],
  };
}

function TrendIcon({ w }: { w: WorkerTrend }) {
  if (w.trend === 'Increasing') return <TrendingUp size={15} className="good" aria-label="Increasing" />;
  if (w.trend === 'Decreasing') return <TrendingDown size={15} className="bad" aria-label="Decreasing" />;
  return <Minus size={15} aria-label={w.trend} />;
}

export default function DarReports({ onClose, initial }: { onClose: () => void; initial?: DarItem[] }) {
  const [items, setItems] = useState<DarItem[]>(initial ?? []);
  const [view, setView] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('performance');
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [opts, setOpts] = useState<PerformanceOptions>(DEFAULT_PERFORMANCE);
  const openMswd = useStore((s) => s.openMswd);
  const input = useRef<HTMLInputElement>(null);
  const status = useRef<HTMLDivElement>(null);
  useEffect(() => { if (busy || error || done) status.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [busy, error, done]);
  const dark = document.documentElement.dataset.theme === 'dark';

  // Patient responses from every file are stacked and counted together, so files of the same month become one month.
  const data = useMemo(() => {
    const list: SourceTable[] = items.filter((it) => it.tables).flatMap((it) => it.tables!.map((t) => ({ label: `${it.fileName.replace(/\.[^.]+$/, '')} · ${t.name}`, table: t })));
    if (!list.length) return { periods: [] as DarPeriod[], used: 0, skipped: [] as string[] };
    const choice = chooseSources(list);
    const use = choice.map((c) => c.use);
    const stacked = stackSources(list, use);
    const sources = [...new Set(items.filter((it) => it.tables).map((it) => it.fileName))];
    const periods = stacked.rows.length ? computeDar(stacked.headers, stacked.rows, sources) : [];
    const skipped = list.flatMap((s, i) => (!use[i] && choice[i].reason && choice[i].reason !== 'No Medical Social Worker column' ? [`${s.label}: ${choice[i].reason}`] : []));
    return { periods, used: use.filter(Boolean).length, skipped };
  }, [items]);

  const picked = useMemo(() => pickPeriods([...items.flatMap((it) => it.periods ?? []), ...data.periods]), [items, data.periods]);
  const whole = useMemo(() => (picked.months.length > 1 ? combinePeriods(picked.months) : null), [picked.months]);
  const views = useMemo(() => [...picked.months, ...(whole ? [whole] : []), ...picked.aggregates], [picked, whole]);
  const current = views.find((v) => v.id === view) ?? picked.months[picked.months.length - 1] ?? views[0] ?? null;
  const comparison = useMemo(() => (picked.months.length ? compareMonths(picked.months, opts) : null), [picked.months, opts]);
  const scored = useMemo(() => (current ? caseloadMonth(current, opts) : null), [current, opts]);
  const setOpt = (key: keyof PerformanceOptions, v: string) => { const x = Number(v); if (Number.isFinite(x) && x > 0) setOpts({ ...opts, [key]: x }); };
  const noData = items.length > 0 && !views.length;

  const addFiles = async (files: FileList | File[] | null) => {
    if (!files || !files.length) return;
    setError(null); setDone(null);
    const next = [...items];
    const problems: string[] = [];
    for (const f of [...files]) {
      const key = `${f.name}:${f.size}:${f.lastModified}`;
      if (next.some((x) => x.key === key)) continue;
      try {
        setBusy(`Reading ${f.name}`);
        await tick();
        next.push(await readDarFile(f, (m) => setBusy(m)));
      } catch (e) { problems.push((e as Error).message); }
    }
    setBusy(null);
    setItems(next);
    setView(null);
    if (problems.length) setError(problems.join(' '));
  };

  const download = async () => {
    if (!current) return;
    setError(null); setDone(null);
    setBusy('Building the Excel report');
    await tick();
    try {
      const [{ download: save }, book] = await Promise.all([import('../export/reportExports'), import('../export/darWorkbook')]);
      const buf = book.buildDarWorkbook(current, comparison, opts);
      save(buf, `${book.darFileName(current)}.xlsx`, XLSX_MIME);
      setDone(`Downloaded ${book.darFileName(current)}.xlsx.`);
    } catch (e) { setError(`${(e as Error).message} Nothing was downloaded.`); }
    setBusy(null);
  };

  const kindOf = (it: DarItem) => (it.periods ? `Report · ${it.periods.filter((p) => !p.aggregate).map((p) => p.label).join(', ') || it.periods[0]?.label || 'month not found'}` : `Patient data · ${it.tables!.reduce((s, t) => s + t.rows.length, 0).toLocaleString('en-US')} rows`);
  const verdicts = comparison ? (['Working properly', 'Needs improvement', 'Needs close supervision'] as Verdict[]).map((v) => ({ v, count: comparison.workers.filter((w) => w.verdict === v).length })) : [];

  return (
    <Modal wide title="MSW Statistical Reports" onClose={onClose} footer={current ? <>
      {items.some((it) => it.tables) && <button className="btn" disabled={Boolean(busy)} onClick={() => openMswd(items.flatMap((it) => it.tables ?? []))} title="The MSWD PERFORMANCE workbook with DASHBOARD, DATA CHECKS, WORKER REPORT and MASTER DATA sheets">MSWD performance workbook</button>}
      <button className="btn primary" disabled={Boolean(busy)} onClick={() => void download()}><FileSpreadsheet size={15} /> Download Excel report ({current.label})</button>
    </> : undefined}>
      <div className={`combine-drop ${drag ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); void addFiles(e.dataTransfer.files); }}>
        <p>Drop several Excel files at once: finished statistical report workbooks, or the NEW and OLD patient responses. Files of the same month are combined into one month, reports are made automatically, and each Medical Social Worker is compared month by month. Blank and N/A entries are not counted. Addresses are checked against the official list of Philippine places (PSGC): typing slips are corrected, and a place that matches none is not counted.</p>
        <button className="btn sm" disabled={Boolean(busy)} onClick={() => input.current?.click()}><Plus size={14} /> Add Excel files</button>
        <input ref={input} type="file" multiple hidden accept={ACCEPT} aria-label="Choose report or patient data files" onChange={(e) => { void addFiles(e.target.files); e.target.value = ''; }} />
      </div>

      {items.length > 0 && (
        <section className="mswd-sources">
          <h3>Files ({items.length})</h3>
          <div className="mswd-files">{items.map((it, k) => (
            <span key={it.key} title={kindOf(it)}>{it.fileName} <small>· {kindOf(it)}</small>
              <button className="icon-btn sm" aria-label={`Remove ${it.fileName}`} onClick={() => { setItems(items.filter((_, j) => j !== k)); setView(null); }}><Trash2 size={13} /></button></span>
          ))}</div>
          {picked.combined.map((c) => <p key={c.label} className="hint"><CheckCircle2 size={13} className="good" /> {c.label}: {c.sources.length} files combined into one month ({c.sources.join(', ')}).</p>)}
          {data.periods.length > 0 && data.used > 1 && <p className="hint">Patient responses from {data.used} sheets were stacked and counted together.</p>}
          {data.skipped.length > 0 && <p className="hint">Not counted again: {data.skipped.join('; ')}.</p>}
        </section>
      )}

      {noData && <p className="notice bad"><AlertTriangle size={16} /> No Medical Social Worker data or statistical report was found in these files.</p>}

      {current && scored && <>
        <div className="dar-head">
          <label className="field compact">Period
            <select value={current.id} onChange={(e) => setView(e.target.value)}>
              {views.map((v) => <option key={v.id} value={v.id}>{v.id === 'all' ? `All months combined (${v.label})` : `${v.label}${v.sources.length > 1 ? ` · ${v.sources.length} files combined` : ''}${v.aggregate ? ' · whole report' : ''}`}</option>)}
            </select>
          </label>
          <small>{current.facility ? `${current.facility} · ` : ''}{current.kind === 'data' ? 'Counted from patient responses' : 'Read from report workbook'} · {current.sources.join(', ')}</small>
        </div>
        {current.notes.map((t) => <p key={t} className="hint">{t}</p>)}

        <nav className="dar-tabs" role="tablist">
          {TABS.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>)}
        </nav>

        {tab === 'performance' && (
          <section className="dar-panel">
            <dl className="combine-stats">
              <div><dt>MSW workers</dt><dd>{scored.team.workers}</dd></div>
              <div><dt>Patients catered</dt><dd>{n(scored.team.patients)}</dd></div>
              <div><dt>Team average per MSW</dt><dd>{fixed(scored.team.average)}</dd></div>
              <div><dt>Caseload ratio (per MSW per day)</dt><dd className={scored.team.ofStandard > 1 ? 'bad' : undefined}>{ratio(scored.team.perDay)}</dd></div>
              <div><dt>Standard ratio</dt><dd>1:{opts.standard}</dd></div>
              {scored.team.types && <div><dt>OP / ER / IP</dt><dd>{n(scored.team.types.op)} / {n(scored.team.types.er)} / {n(scored.team.types.ip)}</dd></div>}
            </dl>
            <div className="dar-head">
              <label className="field compact">Working days a month
                <input type="number" min={1} max={31} value={opts.workingDays} onChange={(e) => setOpt('workingDays', e.target.value)} />
              </label>
              <label className="field compact">Standard patients per MSW per day
                <input type="number" min={1} max={200} value={opts.standard} onChange={(e) => setOpt('standard', e.target.value)} />
              </label>
              <small>Manual for Medical Social Workers, 6th ed.: caseload = patients catered from the Daily Activity Report census; caseload ratio = census ÷ {opts.workingDays} working days ÷ number of MSWs; standard ratio 1:25.</small>
            </div>
            <div className="dar-grid">
              <div className="analyst-chart" style={{ height: Math.max(180, scored.workers.length * 22 + 20) }}>
                <EChart option={rankedBarsOption([...scored.workers].sort((a, b) => b.patients - a.patients).map((w) => ({ label: w.name, value: w.patients })), dark)} label={`Patients per MSW, ${current.label}`} patterns={false} />
              </div>
            </div>
            <div className="mini-table dar-table">
              <table>
                <thead><tr><th>Rank</th><th>MSW name</th><th className="num">Patients catered</th><th className="num">Share</th>{scored.team.types && <><th className="num">OP</th><th className="num">ER</th><th className="num">IP</th></>}<th className="num">New</th><th className="num">Old</th><th className="num">Days with entries</th><th className="num">Per day (÷{scored.team.days})</th><th className="num">Per day with entries</th><th className="num">vs team average</th><th className="num">vs 1:{opts.standard}</th><th>Caseload</th><th>Notes</th></tr></thead>
                <tbody>{scored.workers.map((s) => (
                  <tr key={s.name}>
                    <td>{s.rank}</td><td>{s.name}</td><td className="num"><b>{n(s.patients)}</b></td><td className="num">{pct(s.share)}</td>
                    {s.types && <><td className="num">{n(s.types.op)}</td><td className="num">{n(s.types.er)}</td><td className="num">{n(s.types.ip)}</td></>}
                    <td className="num">{n(s.newPatients)}</td><td className="num">{n(s.oldPatients)}</td><td className="num">{n(s.activeDays)}</td>
                    <td className="num">{ratio(s.perDay)}</td><td className="num">{fixed(s.perActiveDay)}</td>
                    <td className={`num ${vsClass(s.vsTeam)}`}>{pct(s.vsTeam, 0)}</td><td className={`num ${s.ofStandard > 1 ? 'bad' : ''}`}>{pct(s.ofStandard, 0)}</td>
                    <td><span className={`dar-pill ${LEVEL_CLASS[s.level]}`}>{s.level}</span></td>
                    <td className="dar-why">{[...s.reasons, ...s.notes].join('; ') || (s.strengths.length ? `✓ ${s.strengths.join('; ')}` : '—')}</td>
                  </tr>
                ))}</tbody>
                <tfoot><tr className="total"><td /><td>TEAM ({scored.team.workers} MSWs)</td><td className="num"><b>{n(scored.team.patients)}</b></td><td className="num">100%</td>
                  {scored.team.types && <><td className="num">{n(scored.team.types.op)}</td><td className="num">{n(scored.team.types.er)}</td><td className="num">{n(scored.team.types.ip)}</td></>}
                  <td className="num">{n(current.kpis.newPatients)}</td><td className="num">{n(current.kpis.oldPatients)}</td><td />
                  <td className="num">{ratio(scored.team.perDay)}</td><td /><td className="num">100%</td><td className={`num ${scored.team.ofStandard > 1 ? 'bad' : ''}`}>{pct(scored.team.ofStandard, 0)}</td><td colSpan={2}>Average {fixed(scored.team.average)} patients per MSW</td></tr></tfoot>
              </table>
            </div>
            <p className="hint">Performance is based only on patients catered (the caseload), as the Manual for Medical Social Workers measures it. Per day = patients ÷ {scored.team.days} working days, written as the caseload ratio 1:x and compared with the 1:{opts.standard} standard. Each worker is also compared with the team average of the same period: 80% or more is at the average, under 50% is a low caseload. Few days with entries usually means leave, training or another assignment, so it is noted, not counted against the worker.</p>
          </section>
        )}

        {tab === 'compare' && comparison && (
          <section className="dar-panel">
            {comparison.months.length < 2 && <p className="notice warn"><AlertTriangle size={16} /> Only {comparison.months[0]} is loaded. Add the Excel files of other months to compare each worker month by month.</p>}
            <dl className="combine-stats">
              {verdicts.map(({ v, count }) => <div key={v}><dt>{v}</dt><dd className={VERDICT_CLASS[v]}>{count}</dd></div>)}
              <div><dt>Months compared</dt><dd>{comparison.months.length}</dd></div>
            </dl>
            {comparison.months.length > 1 && (
              <div className="analyst-chart"><EChart option={trendOption(comparison.months, comparison.team.map((t) => t.patients), comparison.team.map((t) => t.average), dark)} label="Patients catered and team average per MSW by month" patterns={false} /></div>
            )}
            <div className="mini-table dar-table">
              <table>
                <thead>
                  <tr><th rowSpan={2} /><th rowSpan={2}>MSW name</th>{comparison.months.map((m) => <th key={m} colSpan={2} className="grp-month">{m}</th>)}<th rowSpan={2} className="num">Change</th><th rowSpan={2}>Trend</th><th rowSpan={2}>Verdict</th></tr>
                  <tr>{comparison.months.flatMap((m) => [<th key={`${m}p`} className="num">Patients</th>, <th key={`${m}s`} className="num" title="Patients as a share of the team average of that month">vs avg</th>])}</tr>
                </thead>
                <tbody>{comparison.workers.flatMap((w) => {
                  const isOpen = open === w.name;
                  const row = (
                    <tr key={w.name} className="dar-click" onClick={() => setOpen(isOpen ? null : w.name)}>
                      <td>{isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</td><td>{w.name}</td>
                      {w.months.flatMap((m, i) => [<td key={`${i}p`} className="num">{m ? n(m.patients) : '—'}</td>, <td key={`${i}s`} className={`num ${m ? vsClass(m.vsTeam) : ''}`}>{m ? pct(m.vsTeam, 0) : '—'}</td>])}
                      <td className="num">{w.patientDiff === null ? '—' : `${w.patientDiff > 0 ? '+' : ''}${n(w.patientDiff)}`}{w.patientChange !== null && <small> ({w.patientChange > 0 ? '+' : ''}{Math.round(w.patientChange * 100)}%)</small>}</td>
                      <td><TrendIcon w={w} /> {w.trend}</td>
                      <td><span className={`dar-pill ${VERDICT_CLASS[w.verdict]}`}>{w.verdict === 'Working properly' && <UserCheck size={12} />} {w.verdict}</span></td>
                    </tr>
                  );
                  if (!isOpen) return [row];
                  return [row, (
                    <tr key={`${w.name}-detail`} className="dar-detail"><td /><td colSpan={comparison.months.length * 2 + 4}>
                      <div className="dar-detail-grid">
                        <div>
                          {w.reasons.length > 0 && <><b>Needs improvement in</b><ul>{w.reasons.map((r) => <li key={r} className="bad">{r}</li>)}</ul></>}
                          {w.strengths.length > 0 && <><b>Doing well in</b><ul>{w.strengths.map((r) => <li key={r} className="good">{r}</li>)}</ul></>}
                          {w.notes.length > 0 && <><b>Check</b><ul>{w.notes.map((r) => <li key={r}>{r}</li>)}</ul></>}
                          {!w.reasons.length && !w.strengths.length && !w.notes.length && <p>No issues found.</p>}
                        </div>
                        <table className="dar-mini">
                          <thead><tr><th>Month</th><th className="num">Patients</th><th className="num">Rank</th><th className="num">Per day</th><th className="num">Days with entries</th><th className="num">Team average</th><th className="num">vs avg</th><th>Caseload</th></tr></thead>
                          <tbody>{w.months.map((m, i) => (
                            <tr key={comparison.months[i]}><td>{comparison.months[i]}</td>
                              {m ? <><td className="num">{n(m.patients)}</td><td className="num">{m.rank} of {comparison.team[i].workers}</td><td className="num">{ratio(m.perDay)}</td><td className="num">{n(m.activeDays)}</td><td className="num">{fixed(comparison.team[i].average)}</td><td className={`num ${vsClass(m.vsTeam)}`}>{pct(m.vsTeam, 0)}</td><td>{m.level}</td></>
                                : <td colSpan={7}>No patients catered this month</td>}
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                    </td></tr>
                  )];
                })}</tbody>
              </table>
            </div>
            <p className="hint">Based on patients catered each month. Working properly: at least 80% of the team average in {comparison.months[comparison.months.length - 1]}. Needs improvement: under 80% of the team average, no patients, or patients down 25% or more while the team did not drop as much. Needs close supervision: under 50% of the team average, or under 80% for three months in a row. Click a worker to see why.</p>
          </section>
        )}

        {tab === 'overview' && (
          <section className="dar-panel">
            <dl className="combine-stats dar-kpis">
              <div><dt>Total records</dt><dd>{n(current.kpis.records)}</dd></div>
              <div><dt>Unique patients</dt><dd>{n(current.kpis.uniquePatients)}</dd></div>
              <div><dt>New / Old</dt><dd>{n(current.kpis.newPatients)} / {n(current.kpis.oldPatients)}</dd></div>
              <div><dt>Female / Male</dt><dd>{n(current.kpis.female)} / {n(current.kpis.male)}</dd></div>
              <div><dt>Service acts</dt><dd>{n(current.kpis.svcActs)}</dd></div>
              <div><dt>Avg svc / patient</dt><dd>{current.kpis.records ? (current.kpis.svcActs / current.kpis.records).toFixed(2) : '—'}</dd></div>
              <div><dt>PhilHealth gap</dt><dd>{n(current.kpis.philhealthGap)}</dd></div>
              <div><dt>Encoding issues</dt><dd>{n(current.kpis.encodingIssues)}</dd></div>
            </dl>
            {current.kpis.duplicates ? <p className="hint">{n(current.kpis.duplicates)} same-day repeat entries (same patient, MSW, day and type of patient) are not counted; the latest was kept.</p> : null}
            <div className="dar-grid">{(['patientStatus', 'sex', 'age3', 'patientType', 'classification', 'service'] as SectionId[]).map((id) => <DistTable key={id} p={current} id={id} />)}</div>
          </section>
        )}

        {tab === 'geography' && (
          <section className="dar-panel">
            <p className="notice good"><MapPin size={16} /> Addresses are normalized in every report and every month: {n(current.addressFixes)} spellings were corrected or merged (for example VI, 6, Region 6, Western Visayas and VIQ → REGION VI; ILOLO, ", ILOILO" → ILOILO; "BAROTAC NUEVO," → BAROTAC NUEVO).</p>
            <div className="dar-grid">
              <DistTable p={current} id="region" />
              <DistTable p={current} id="province" />
            </div>
            <section className="dar-dist wide">
              <h4>Clients by Municipality / City — priority hotspots (5% or more of caseload)</h4>
              <table>
                <thead><tr><th>Municipality / City</th><th className="num">Count</th><th className="num">%</th><th aria-hidden="true" /><th>Status</th></tr></thead>
                <tbody>{hotspots(current).slice(0, 40).map((h) => (
                  <tr key={h.label}><td>{h.label}</td><td className="num">{n(h.count)}</td><td className="num">{pct(h.share)}</td><td className="bar"><i style={{ width: `${Math.min(100, h.share * 100 * 2)}%` }} /></td>
                    <td><span className={`dar-pill ${h.status === 'Priority' ? 'bad' : h.status === 'Monitor' ? 'warn' : 'good'}`}>{h.status === 'Priority' ? 'PRIORITY AREA' : h.status}</span></td></tr>
                ))}</tbody>
              </table>
            </section>
            <div className="dar-grid">
              <DistTable p={current} id="barangay" limit={20} title="Clients by Barangay" />
              {current.muniClass.length > 0 && (
                <section className="dar-dist">
                  <h4>Municipality × Financial Classification</h4>
                  <table>
                    <thead><tr><th>Municipality</th><th className="num">B</th><th className="num">C1</th><th className="num">C2</th><th className="num">C3</th><th className="num">Total</th></tr></thead>
                    <tbody>{current.muniClass.slice(0, 20).map((m) => <tr key={m.municipality}><td>{m.municipality}</td><td className="num">{n(m.B)}</td><td className="num">{n(m.C1)}</td><td className="num">{n(m.C2)}</td><td className="num">{n(m.C3)}</td><td className="num">{n(m.B + m.C1 + m.C2 + m.C3)}</td></tr>)}</tbody>
                  </table>
                </section>
              )}
            </div>
          </section>
        )}

        {tab === 'demographics' && <section className="dar-panel"><div className="dar-grid">{(['age8', 'sex', 'civil', 'education', 'household', 'occupation', 'income', 'gender'] as SectionId[]).map((id) => <DistTable key={id} p={current} id={id} />)}</div></section>}

        {tab === 'services' && <section className="dar-panel"><div className="dar-grid">{(['service', 'swcm', 'psychosocial', 'reason', 'ward', 'sectoral', 'philhealth', 'payment', 'assistance', 'maifip', 'diagnosis', 'disability'] as SectionId[]).map((id) => <DistTable key={id} p={current} id={id} />)}</div></section>}

        {tab === 'quality' && (
          <section className="dar-panel">
            <div className="mini-table dar-table">
              <table>
                <thead><tr><th>#</th><th>MSW name</th><th className="num">Patients</th><th className="num">HIGH</th><th className="num">MEDIUM</th><th className="num">LOW</th><th className="num">Total errors</th><th className="num">Errors / patient</th><th className="num">Completeness</th></tr></thead>
                <tbody>{[...current.workers].filter((w) => w.patients > 0 && !isNotCounted(w.name)).sort((a, b) => (errorTotal(a) ?? 0) / a.patients - (errorTotal(b) ?? 0) / b.patients).map((w, i) => {
                  const t = errorTotal(w);
                  return <tr key={w.name}><td>{i + 1}</td><td>{w.name}</td><td className="num">{n(w.patients)}</td><td className="num">{n(w.errors?.high)}</td><td className="num">{n(w.errors?.medium)}</td><td className="num">{n(w.errors?.low)}</td><td className="num">{n(t)}</td><td className="num">{t === null ? '—' : (t / w.patients).toFixed(2)}</td><td className="num">{pct(w.completeness, 0)}</td></tr>;
                })}</tbody>
              </table>
            </div>
            <div className="dar-grid">
              <DistTable p={current} id="errorType" />
              <DistTable p={current} id="errorField" />
            </div>
            {current.quality.length > 0 && (
              <section className="dar-dist wide">
                <h4>Field completeness (lowest first)</h4>
                <table>
                  <thead><tr><th>Field</th><th className="num">Filled</th><th className="num">Blank</th><th className="num">Complete</th><th aria-hidden="true" /></tr></thead>
                  <tbody>{current.quality.slice(0, 80).map((q) => { const c = q.filled + q.blank ? q.filled / (q.filled + q.blank) : 0; return <tr key={q.field}><td title={q.field}>{q.field}</td><td className="num">{n(q.filled)}</td><td className="num">{n(q.blank)}</td><td className="num">{pct(c)}</td><td className="bar"><i style={{ width: `${c * 100}%` }} /></td></tr>; })}</tbody>
                </table>
              </section>
            )}
          </section>
        )}
      </>}

      <div role="status" aria-live="polite" ref={status}>
        {busy && <p className="notice"><span className="spinner sm" /> {busy}</p>}
        {error && <p className="notice bad">{error}</p>}
        {done && <p className="notice good"><CheckCircle2 size={16} /> {done}</p>}
      </div>
    </Modal>
  );
}
