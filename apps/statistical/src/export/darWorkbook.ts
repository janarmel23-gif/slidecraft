// Created by Jan Armel Java Ajeno. Copyright (c) 2026. All rights reserved.
import * as XLSX from 'xlsx';
import { errorTotal, hotspots, MULTI_SELECT, SECTION_TITLES, sumDist, type DarPeriod, type SectionId } from '../core/dar';
import { caseloadMonth, DEFAULT_PERFORMANCE, ratio, type Comparison, type PerformanceOptions } from '../core/mswPerformance';

/**
 * The MSW statistical reports as one Excel file: the chosen period (one month, or several files of one month combined)
 * with its Overview, MSW Performance, Geography, Demographics, Services, Financial and Encoding sheets, plus the
 * month-by-month comparison of every Medical Social Worker. Blank and N/A entries are not counted anywhere.
 */

type Row = (string | number | null)[];
const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

function sectionRows(p: DarPeriod, id: SectionId, limit = 60): Row[] {
  const s = p.sections[id];
  if (!s || !s.rows.length) return [];
  const base = MULTI_SELECT.has(id) ? p.kpis.records : sumDist(s.rows);
  const out: Row[] = [[SECTION_TITLES[id]], ['Category', 'Count', MULTI_SELECT.has(id) ? '% of patients' : '% (blank and N/A not counted)']];
  for (const r of s.rows.slice(0, limit)) out.push([r.label, r.count, base ? round(r.count / base, 4) : null]);
  if (!MULTI_SELECT.has(id)) out.push(['TOTAL', sumDist(s.rows), base ? 1 : null]);
  out.push([]);
  return out;
}

function sheet(rows: Row[], widths: number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = widths.map((wch) => ({ wch }));
  return ws;
}

const header = (p: DarPeriod, title: string): Row[] => [
  ['MEDICAL SOCIAL WORK DIVISION — STATISTICAL REPORTS'],
  [title],
  [`${p.facility ? `${p.facility}  |  ` : ''}Period: ${p.label}  |  Sources: ${p.sources.join(', ')}`],
  [],
];

export function buildDarWorkbook(p: DarPeriod, comparison: Comparison | null, opts: PerformanceOptions = comparison?.options ?? DEFAULT_PERFORMANCE): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  const k = p.kpis;
  const workers = p.workers.filter((w) => w.patients > 0);

  const overview: Row[] = [...header(p, 'OVERVIEW'),
    ['Indicator', 'Value'],
    ['Total Records', k.records], ['Unique Patients (by Hosp. No.)', k.uniquePatients], ['New Patients', k.newPatients], ['Old / Returning Patients', k.oldPatients],
    ['Female', k.female], ['Male', k.male], ['Child (0–17)', k.child], ['Adult (18–59)', k.adult], ['Elderly (60+)', k.elderly],
    ['Active MSW Workers', workers.length], ['Total Service Acts', k.svcActs], ['Avg Service Acts per Patient', k.records ? round(k.svcActs / k.records) : null],
    ['PhilHealth Coverage Gap (C1–C3 without active PhilHealth)', k.philhealthGap], ['Total Encoding Issues', k.encodingIssues], ['Same-day repeat entries not counted', k.duplicates],
    ['Address spellings merged', p.addressFixes], [],
    ...sectionRows(p, 'patientStatus'), ...sectionRows(p, 'sex'), ...sectionRows(p, 'age3'), ...sectionRows(p, 'patientType'), ...sectionRows(p, 'classification'),
  ];
  XLSX.utils.book_append_sheet(wb, sheet(overview, [48, 14, 14]), 'Overview');

  // MSW performance is the caseload: patients catered, as the Manual for Medical Social Workers (6th ed.) measures it.
  const cl = caseloadMonth(p, opts);
  const t = cl.team;
  const hasTypes = Boolean(t.types);
  const perf: Row[] = [...header(p, 'MSW PERFORMANCE — CASELOAD (PATIENTS CATERED)'),
    ['MSW Workers', t.workers], ['Patients Catered', t.patients], ['Team Average per MSW', round(t.average, 1)],
    [`Caseload Ratio (patients ÷ ${t.days} working days ÷ ${t.workers} MSWs)`, ratio(t.perDay)], ['Standard Ratio (Manual, 1990)', `1:${opts.standard}`], ['Ratio as % of Standard', round(t.ofStandard, 4)], [],
    ['Rank', 'MSW Name', 'Patients Catered', 'Share', ...(hasTypes ? ['OP', 'ER', 'IP'] : []), 'New', 'Old', 'Days with Entries', `Per Day (÷${t.days})`, 'Per Day with Entries',
      'vs Team Average', `vs 1:${opts.standard} Standard`, 'Caseload', 'Needs attention', 'Doing well', 'Check'],
    ...cl.workers.map((s) => [s.rank, s.name, s.patients, round(s.share, 4), ...(hasTypes ? [s.types?.op ?? 0, s.types?.er ?? 0, s.types?.ip ?? 0] : []), s.newPatients, s.oldPatients, s.activeDays,
      round(s.perDay, 1), s.perActiveDay === null ? null : round(s.perActiveDay, 1), round(s.vsTeam, 4), round(s.ofStandard, 4), s.level, s.reasons.join('; '), s.strengths.join('; '), s.notes.join('; ')]),
    [null, 'TEAM', t.patients, 1, ...(t.types ? [t.types.op, t.types.er, t.types.ip] : []), k.newPatients, k.oldPatients, null, round(t.perDay, 1), null, 1, round(t.ofStandard, 4), null, null, null, null],
    [],
    ['Basis: Manual for Medical Social Workers, Sixth Edition (DOH, 2022). Caseload is the number of patients catered, counted from the daily census of the Daily Activity Report and split into Out-Patient, Emergency and In-Patient.'],
    [`Caseload ratio = patients ÷ ${opts.workingDays} working days a month ÷ number of MSWs, compared with the standard ratio of 1:${opts.standard}. Each worker is also compared with the team average of the same period: 80% or more is at the average, under 50% is a low caseload.`],
  ];
  XLSX.utils.book_append_sheet(wb, sheet(perf, [8, 34, 14, 8, ...(hasTypes ? [8, 8, 8] : []), 8, 8, 12, 12, 14, 14, 14, 20, 70, 50, 60]), 'MSW Performance');

  if (comparison && comparison.months.length) {
    const cmp: Row[] = [...header(p, 'MSW PERFORMANCE — MONTH-BY-MONTH COMPARISON OF PATIENTS CATERED'),
      ['MSW Name', ...comparison.months.flatMap((m) => [`${m} Patients`, `${m} vs Team Avg`]), 'Change (patients)', 'Change (%)', 'Trend', 'Verdict', 'Needs attention', 'Doing well', 'Check'],
      ...comparison.workers.map((w) => [w.name, ...w.months.flatMap((m) => [m?.patients ?? null, m ? round(m.vsTeam, 4) : null]),
        w.patientDiff, w.patientChange === null ? null : round(w.patientChange, 4), w.trend, w.verdict, w.reasons.join('; '), w.strengths.join('; '), w.notes.join('; ')]),
      ['TEAM TOTAL', ...comparison.team.flatMap((m) => [m.patients, null])],
      ['TEAM AVERAGE PER MSW', ...comparison.team.flatMap((m) => [round(m.average, 1), 1])],
      ['CASELOAD RATIO PER MSW PER DAY', ...comparison.team.flatMap((m) => [ratio(m.perDay), round(m.ofStandard, 4)])],
      [],
      ['Working properly: at least 80% of the team average in the latest month. Needs improvement: under 80%, no patients, or patients down 25% or more while the team did not drop as much. Needs close supervision: under 50%, or under 80% for three months in a row.'],
    ];
    XLSX.utils.book_append_sheet(wb, sheet(cmp, [34, ...comparison.months.flatMap(() => [14, 12]), 12, 10, 12, 22, 80, 50, 60]), 'Monthly Comparison');
  }

  const geo: Row[] = [...header(p, 'GEOGRAPHIC DISTRIBUTION (addresses normalized: every spelling of a place counted once)'),
    ...sectionRows(p, 'region'), ...sectionRows(p, 'province'),
    ['Clients by Municipality / City — Priority Hotspots (≥5% of caseload)'], ['Municipality / City', 'Count', '% of Total', 'Status'],
    ...hotspots(p).map((h) => [h.label, h.count, round(h.share, 4), h.status === 'Priority' ? 'PRIORITY AREA' : h.status]), [],
    ...sectionRows(p, 'barangay', 50),
  ];
  if (p.muniClass.length) {
    geo.push(['Municipality × Financial Classification'], ['Municipality', 'Class B', 'C1', 'C2', 'C3', 'TOTAL']);
    for (const m of p.muniClass.slice(0, 30)) geo.push([m.municipality, m.B, m.C1, m.C2, m.C3, m.B + m.C1 + m.C2 + m.C3]);
  }
  XLSX.utils.book_append_sheet(wb, sheet(geo, [40, 12, 12, 16, 10, 10]), 'Geography');

  const demo: Row[] = [...header(p, 'DEMOGRAPHICS'), ...(['age8', 'sex', 'gender', 'civil', 'education', 'household', 'occupation', 'income'] as SectionId[]).flatMap((id) => sectionRows(p, id))];
  XLSX.utils.book_append_sheet(wb, sheet(demo, [44, 12, 14]), 'Demographics');
  const svc: Row[] = [...header(p, 'SERVICES & FINANCIAL'), ...(['service', 'swcm', 'psychosocial', 'reason', 'ward', 'sectoral', 'diagnosis', 'disability', 'philhealth', 'payment', 'assistance', 'maifip'] as SectionId[]).flatMap((id) => sectionRows(p, id))];
  XLSX.utils.book_append_sheet(wb, sheet(svc, [50, 12, 14]), 'Services & Financial');

  const enc: Row[] = [...header(p, 'ENCODING AUDIT & DATA QUALITY'),
    ['MSW Name', 'Patients', 'HIGH', 'MEDIUM', 'LOW', 'Total Errors', 'Errors per Patient', 'Completeness'],
    ...[...workers].sort((a, b) => (errorTotal(a) ?? 0) / a.patients - (errorTotal(b) ?? 0) / b.patients).map((w) => {
      const t = errorTotal(w);
      return [w.name, w.patients, w.errors?.high ?? null, w.errors?.medium ?? null, w.errors?.low ?? null, t, t === null ? null : round(t / w.patients), w.completeness === undefined ? null : round(w.completeness, 4)];
    }), [],
    ...sectionRows(p, 'errorType'), ...sectionRows(p, 'errorField'),
  ];
  if (p.quality.length) {
    enc.push(['Field Completeness'], ['Field', 'Filled', 'Blank', 'Completeness']);
    for (const q of p.quality) enc.push([q.field, q.filled, q.blank, q.filled + q.blank ? round(q.filled / (q.filled + q.blank), 4) : null]);
  }
  XLSX.utils.book_append_sheet(wb, sheet(enc, [60, 10, 10, 10, 10, 12, 14, 12]), 'Encoding & Quality');

  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

export const darFileName = (p: DarPeriod) => `MSW Statistical Reports - ${p.label.replace(/[^\w\s–-]/g, '').trim()}`;
