// Created by Jan Armel Java Ajeno. Copyright (c) 2026. All rights reserved.
import type { DarPeriod } from './dar';

/**
 * Medical Social Worker performance based on patients catered, as the Manual for Medical Social Workers (Sixth Edition,
 * DOH 2022) measures it:
 *  - Caseload is the number of patients served by an MSW, counted from the daily census of the Daily Activity Report
 *    and disaggregated into Out-Patient, Emergency Department and In-Patient (Statistical Report, MSWD Form No. 37).
 *  - Caseload ratio is the census divided by the working days (22 a month) and by the number of MSWs, compared with the
 *    standard ratio of 1:25 set in 1990 (Narrative Report, Caseload Analysis; 6.2.9 Workload and Caseload Management).
 *  - The increase or decrease of each caseload is watched month by month.
 * Each worker is compared with the team average of the same month (the department's caseload per MSW), so a slow month
 * for the whole hospital does not make one worker look worse. No score is used: only patients catered.
 */

export interface PerformanceOptions {
  /** Working days in a month. The Manual divides the census by 22 days of work. */
  workingDays: number;
  /** Standard patients per MSW per working day. The Manual's standard ratio of 1990 is 1:25. */
  standard: number;
}
export const DEFAULT_PERFORMANCE: PerformanceOptions = { workingDays: 22, standard: 25 };

export type Level = 'Above team average' | 'At team average' | 'Below team average' | 'Low caseload';
export type Verdict = 'Working properly' | 'Needs improvement' | 'Needs close supervision';
export type Trend = 'Increasing' | 'Stable' | 'Decreasing' | 'New' | 'Only one month';

/** At least 80% of the team average is working properly; under 50% is a low caseload. */
const AT_AVERAGE = 0.8;
const LOW = 0.5;
const ABOVE = 1.2;

export interface WorkerMonth {
  name: string;
  month: string;
  /** Patients catered: the caseload. */
  patients: number;
  /** Share of the month's patients. */
  share: number;
  rank: number;
  types: { op: number; er: number; ip: number } | null;
  newPatients: number | null;
  oldPatients: number | null;
  svcActs: number;
  /** Days with at least one entry in the Daily Activity Report. */
  activeDays: number | null;
  /** Caseload ratio: patients ÷ working days (1:x). */
  perDay: number;
  /** Patients per day with entries, which leaves out leave, training and off-duty days. */
  perActiveDay: number | null;
  /** perDay ÷ the standard ratio (1 is exactly 1:25). */
  ofStandard: number;
  /** Patients ÷ the team average of the month (1 is exactly the average). */
  vsTeam: number;
  level: Level;
  reasons: string[];
  strengths: string[];
  notes: string[];
}

export interface TeamMonth {
  month: string;
  patients: number;
  workers: number;
  /** Team average patients per MSW: census ÷ number of MSWs. */
  average: number;
  /** Department caseload ratio: census ÷ working days ÷ number of MSWs. */
  perDay: number;
  ofStandard: number;
  types: { op: number; er: number; ip: number } | null;
  svcActs: number;
  days: number;
}

export interface WorkerTrend {
  name: string;
  /** One entry per compared month, null when the worker catered no patients that month. */
  months: (WorkerMonth | null)[];
  latest: WorkerMonth | null;
  previous: WorkerMonth | null;
  /** Relative change of patients catered from the previous month with patients. */
  patientChange: number | null;
  patientDiff: number | null;
  trend: Trend;
  verdict: Verdict;
  reasons: string[];
  strengths: string[];
  notes: string[];
}

export interface Comparison { months: string[]; team: TeamMonth[]; workers: WorkerTrend[]; options: PerformanceOptions }

const pct = (v: number) => `${Math.round(v * 100)}%`;
const fix = (v: number, d = 1) => v.toFixed(d).replace(/\.0+$/, '');
const n = (v: number) => v.toLocaleString('en-US');

export function levelOf(vsTeam: number): Level {
  return vsTeam >= ABOVE ? 'Above team average' : vsTeam >= AT_AVERAGE ? 'At team average' : vsTeam >= LOW ? 'Below team average' : 'Low caseload';
}

/** "1:25" */
export const ratio = (perDay: number) => `1:${fix(perDay)}`;

/** The caseload of every worker in one period, against the team of that period and the standard ratio. */
export function caseloadMonth(p: DarPeriod, opts: PerformanceOptions = DEFAULT_PERFORMANCE): { team: TeamMonth; workers: WorkerMonth[] } {
  const ws = p.workers.filter((w) => w.patients > 0);
  const patients = ws.reduce((s, w) => s + w.patients, 0);
  const days = Math.max(1, opts.workingDays) * Math.max(1, p.months.length);
  const average = ws.length ? patients / ws.length : 0;
  const hasTypes = ws.some((w) => w.types);
  const sorted = [...ws].sort((a, b) => b.patients - a.patients || a.name.localeCompare(b.name));

  const workers = sorted.map((w): WorkerMonth => {
    const perDay = w.patients / days;
    const perActiveDay = w.activeDays ? w.patients / w.activeDays : null;
    const vsTeam = average ? w.patients / average : 1;
    const level = levelOf(vsTeam);
    const rank = 1 + sorted.filter((o) => o.patients > w.patients).length;
    const reasons: string[] = [];
    const strengths: string[] = [];
    const notes: string[] = [];
    const vs = `${n(w.patients)} patients (${ratio(perDay)} a day) vs team average ${fix(average)} (${ratio(average / days)})`;
    if (vsTeam < AT_AVERAGE) reasons.push(`${vsTeam < LOW ? 'Low caseload' : 'Caseload below team average'}: ${vs}, ${pct(vsTeam)} of the average`);
    else if (vsTeam >= ABOVE) strengths.push(`Caseload above team average: ${vs}, ${pct(vsTeam)} of the average`);
    if (rank === 1 && ws.length > 1) strengths.push(`Most patients catered in ${p.label}`);
    if (perDay > opts.standard) notes.push(`Over the 1:${opts.standard} standard (${ratio(perDay)} a day): check the workload for burnout`);
    // Few days with entries usually means leave, training or another assignment, not low productivity.
    if (w.activeDays && vsTeam < AT_AVERAGE && w.activeDays < days * 0.6) {
      notes.push(`Entries on ${w.activeDays} of ${days} working days (${fix(perActiveDay ?? 0)} patients per day with entries): check leave, training or duty schedule`);
    }
    return {
      name: w.name, month: p.label, patients: w.patients, share: patients ? w.patients / patients : 0, rank,
      types: hasTypes ? w.types ?? { op: 0, er: 0, ip: 0 } : null, newPatients: w.newPatients ?? null, oldPatients: w.oldPatients ?? null,
      svcActs: w.svcActs, activeDays: w.activeDays ?? null, perDay, perActiveDay, ofStandard: opts.standard ? perDay / opts.standard : 0, vsTeam, level, reasons, strengths, notes,
    };
  });

  const types = hasTypes ? ws.reduce((t, w) => ({ op: t.op + (w.types?.op ?? 0), er: t.er + (w.types?.er ?? 0), ip: t.ip + (w.types?.ip ?? 0) }), { op: 0, er: 0, ip: 0 }) : null;
  const perDay = ws.length ? patients / days / ws.length : 0;
  const team: TeamMonth = {
    month: p.label, patients, workers: ws.length, average, perDay, ofStandard: opts.standard ? perDay / opts.standard : 0, types,
    svcActs: ws.reduce((s, w) => s + w.svcActs, 0), days,
  };
  return { team, workers };
}

/**
 * Compares every worker's patients catered across the months, oldest first, and decides who is working properly:
 *  - Working properly: at least 80% of the team average in the latest month, and no unexplained drop.
 *  - Needs improvement: under 80% of the team average, no patients in the latest month, or patients down 25% or more
 *    from the previous month while the team did not drop as much.
 *  - Needs close supervision: under 50% of the team average, or under 80% for three months in a row.
 */
export function compareMonths(periods: DarPeriod[], opts: PerformanceOptions = DEFAULT_PERFORMANCE): Comparison {
  const sorted = [...periods].sort((a, b) => a.key - b.key);
  const months = sorted.map((p) => caseloadMonth(p, opts));
  const team = months.map((m) => m.team);
  const names = new Map<string, string>();
  for (const m of months) for (const w of m.workers) if (!names.has(w.name.toUpperCase())) names.set(w.name.toUpperCase(), w.name);
  const lastLabel = sorted[sorted.length - 1]?.label ?? '';

  const workers = [...names].map(([key, name]): WorkerTrend => {
    const list = months.map((m) => m.workers.find((w) => w.name.toUpperCase() === key) ?? null);
    const present = list.filter((m): m is WorkerMonth => m !== null);
    const latest = list[list.length - 1] ?? null;
    const prevAt = latest ? list.slice(0, -1).map((m, i) => ({ m, i })).reverse().find((x) => x.m !== null) : undefined;
    const previous = prevAt?.m ?? null;
    const patientChange = latest && previous && previous.patients ? (latest.patients - previous.patients) / previous.patients : null;
    const patientDiff = latest && previous ? latest.patients - previous.patients : null;
    const trend: Trend = sorted.length < 2 ? 'Only one month' : !latest ? 'Decreasing' : !previous ? 'New' : patientChange! >= 0.1 ? 'Increasing' : patientChange! <= -0.1 ? 'Decreasing' : 'Stable';

    const reasons = [...(latest?.reasons ?? [])];
    const strengths = [...(latest?.strengths ?? [])];
    const notes = [...(latest?.notes ?? [])];
    if (!latest && present.length) reasons.unshift(`No patients catered in ${lastLabel}`);
    // A drop counts only when it is clearly larger than the team's own change between the same months.
    let unexplainedDrop = false;
    if (latest && previous && prevAt && patientChange !== null) {
      const teamBefore = team[prevAt.i].patients;
      const teamChange = teamBefore ? (team[team.length - 1].patients - teamBefore) / teamBefore : 0;
      if (patientChange <= -0.25) {
        unexplainedDrop = patientChange < teamChange - 0.1;
        reasons.push(`Patients down ${pct(-patientChange)} from ${previous.month} (${n(previous.patients)} → ${n(latest.patients)})${unexplainedDrop ? `, while the team changed ${teamChange >= 0 ? '+' : ''}${pct(teamChange)}` : ', as the whole team dropped'}`);
      }
      if (patientChange >= 0.25) strengths.push(`Patients up ${pct(patientChange)} from ${previous.month} (${n(previous.patients)} → ${n(latest.patients)})`);
    }
    const lowRun = list.length >= 3 && list.slice(-3).every((m) => m !== null && m.vsTeam < AT_AVERAGE);
    if (lowRun) reasons.push('Below 80% of the team average for three months in a row');

    let verdict: Verdict;
    if (!latest) verdict = 'Needs improvement';
    else if (latest.vsTeam < LOW || lowRun) verdict = 'Needs close supervision';
    else if (latest.vsTeam < AT_AVERAGE || unexplainedDrop) verdict = 'Needs improvement';
    else verdict = 'Working properly';
    return { name, months: list, latest, previous, patientChange, patientDiff, trend, verdict, reasons, strengths, notes };
  }).sort((a, b) => (b.latest?.patients ?? -1) - (a.latest?.patients ?? -1) || a.name.localeCompare(b.name));

  return { months: sorted.map((p) => p.label), team, workers, options: opts };
}
