// Created by Jan Armel Java Ajeno. Copyright (c) 2026. All rights reserved.
import { barangayCanonicalizer, changeKind, cleanPlace, hasBarangayList, mergeAddressCounts, normalizeAddress, parseRegion, UNSPECIFIED, type Address, type AddressField, type ChangeKind } from './address';
import { codeFor, DAY, detectColumns, entryTime, isNotCounted, monthOf, rowDate, type MswdColumns } from './mswd';
import { detectDateOrder, parseDate } from './parse';
import type { RawCell, RawTable } from './types';

/**
 * MSW statistical reports (the "Advanced Statistical Reports" workbook: Overview, Demographics, Geography, Services,
 * Financial, Trends, Cross-Tabulation, MSW Performance, Encoding Audit and Data Quality).
 *
 * A period can come from two kinds of file:
 *  - a finished report workbook, whose tables are read back, or
 *  - the patient responses themselves (NEW and OLD tabs, one file per month or many months), which are counted here.
 * Both give the same shape, so months from either kind of file can be compared side by side. Addresses are normalized
 * the same way in both, so a town is written once in every table, every month and every file.
 */

export interface Dist { label: string; count: number }

export type SectionId =
  | 'sex' | 'age3' | 'age8' | 'gender' | 'civil' | 'education' | 'household' | 'occupation' | 'income'
  | 'patientType' | 'patientStatus' | 'classification' | 'region' | 'province' | 'municipality' | 'barangay'
  | 'service' | 'swcm' | 'psychosocial' | 'reason' | 'ward' | 'sectoral' | 'philhealth' | 'payment' | 'assistance' | 'maifip'
  | 'diagnosis' | 'disability' | 'errorType' | 'errorField';

export interface DarSection { id: SectionId; title: string; rows: Dist[] }

export interface DarWorker {
  name: string;
  patients: number;
  svcActs: number;
  newPatients?: number;
  oldPatients?: number;
  activeDays?: number;
  /** Patients catered by area, as the Statistical Report (MSWD Form No. 37) disaggregates the caseload. */
  types?: { op: number; er: number; ip: number };
  errors?: { high: number; medium: number; low: number };
  /** Share of fields filled in this worker's records, 0 to 1. */
  completeness?: number;
}

export interface DarKpis {
  records: number;
  uniquePatients: number | null;
  female: number; male: number;
  child: number; adult: number; elderly: number;
  newPatients: number; oldPatients: number;
  svcActs: number;
  philhealthGap: number | null;
  encodingIssues: number | null;
  duplicates: number | null;
}

export interface DarPeriod {
  id: string;
  /** "NOVEMBER 2026", or "SEPTEMBER 2026 – NOVEMBER 2026" for a report that covers several months. */
  label: string;
  /** year × 12 + month of the last month covered, for sorting. */
  key: number;
  months: string[];
  /** Covers more than one month: shown, but not used in the month-by-month comparison. */
  aggregate: boolean;
  kind: 'report' | 'data';
  sources: string[];
  facility?: string;
  kpis: DarKpis;
  sections: Partial<Record<SectionId, DarSection>>;
  workers: DarWorker[];
  muniClass: { municipality: string; B: number; C1: number; C2: number; C3: number }[];
  quality: { field: string; filled: number; blank: number }[];
  /** Address spellings merged into one: how many different spellings were written as another. */
  addressFixes: number;
  notes: string[];
}

/** One added file: a finished report workbook (its periods) or patient responses (its tables). */
export interface DarItem { key: string; fileName: string; periods?: DarPeriod[]; tables?: RawTable[] }

export const SECTION_TITLES: Record<SectionId, string> = {
  sex: 'Sex Distribution', age3: 'Age Group (3 Bands)', age8: 'Age Group (8 Bands)', gender: 'Gender Identity', civil: 'Civil Status',
  education: 'Educational Attainment', household: 'Household Size', occupation: 'Occupation (PSOC 2012)', income: 'Source of Family Income',
  patientType: 'Type of Patient', patientStatus: 'New or Old Patient', classification: 'Financial Classification', region: 'Clients by Region',
  province: 'Clients by Province', municipality: 'Clients by Municipality / City', barangay: 'Clients by Barangay', service: 'Services by Type',
  swcm: 'Social Work Case Management', psychosocial: 'Psychosocial Interventions', reason: 'Psychosocial Counseling Reasons', ward: 'Type of Ward / Unit',
  sectoral: 'Sectoral Grouping', philhealth: 'PhilHealth Status', payment: 'Payment Mode', assistance: 'Financial / Medical Assistance Sources',
  maifip: 'MAIFIP Availment', diagnosis: 'Leading Diagnoses (MAIS)', disability: 'Newly Diagnosed Disability', errorType: 'Error Type Distribution',
  errorField: 'Most Error-Prone Fields',
};

/** Tables where one patient can have several answers, so shares are of patients and do not add up to 100%. */
export const MULTI_SELECT = new Set<SectionId>(['swcm', 'psychosocial', 'reason', 'assistance']);

const ADDRESS_SECTIONS: Record<string, AddressField> = { region: 'region', province: 'province', municipality: 'municipality', barangay: 'barangay' };

/* ---------- Small helpers ---------- */

const str = (v: RawCell | undefined): string => (v === null || v === undefined ? '' : typeof v === 'object' ? '' : String(v).replace(/\s+/g, ' ').trim());
function num(v: RawCell | undefined): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') { const t = v.replace(/[,\s%]/g, ''); if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t); }
  return null;
}
/** A table label: numbers such as 1.0 read back as "1". */
const label = (v: RawCell | undefined): string => (typeof v === 'number' ? String(v) : str(v));
const sortDist = (rows: Dist[]) => rows.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

/** Blank and not-applicable entries are never counted in any table: N/A, NA, None, -, (blank), Unspecified. */
export { isNotCounted };
const counted = (rows: Dist[]) => rows.filter((r) => !isNotCounted(r.label) && r.count > 0);
export const sumDist = (rows: Dist[]) => rows.reduce((s, r) => s + r.count, 0);
const emptyKpis = (): DarKpis => ({ records: 0, uniquePatients: null, female: 0, male: 0, child: 0, adult: 0, elderly: 0, newPatients: 0, oldPatients: 0, svcActs: 0, philhealthGap: null, encodingIssues: null, duplicates: null });
let seq = 0;
const newId = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`;

export function monthLabelOf(key: number): string {
  const m = monthOf(`${['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'][key % 12]} ${Math.floor(key / 12)}`);
  return m?.label ?? String(key);
}
const spanLabel = (months: { label: string }[]) => (months.length <= 1 ? months[0]?.label ?? 'UNDATED' : `${months[0].label} – ${months[months.length - 1].label}`);

/** Normalizes the address tables of a period, so each place is counted once. Returns how many spellings were merged. */
function normalizeAddressSections(p: DarPeriod) {
  let merged = 0;
  for (const [id, field] of Object.entries(ADDRESS_SECTIONS)) {
    const s = p.sections[id as SectionId];
    if (!s) continue;
    const rows = mergeAddressCounts(counted(s.rows), field);
    merged += Math.max(0, s.rows.length - rows.length);
    s.rows = counted(rows);
  }
  if (p.muniClass.length) {
    const by = new Map<string, DarPeriod['muniClass'][number]>();
    for (const m of p.muniClass) {
      const name = normalizeAddress({ municipality: m.municipality }).municipality;
      if (isNotCounted(name)) continue;
      const t = by.get(name) ?? { municipality: name, B: 0, C1: 0, C2: 0, C3: 0 };
      t.B += m.B; t.C1 += m.C1; t.C2 += m.C2; t.C3 += m.C3;
      by.set(name, t);
    }
    p.muniClass = [...by.values()].sort((a, b) => b.B + b.C1 + b.C2 + b.C3 - (a.B + a.C1 + a.C2 + a.C3));
  }
  p.addressFixes += merged;
}

/* ---------- Reading a finished report workbook ---------- */

/** Sheet names of the report workbook. Their cell layout is kept when a file is read. */
export const DAR_SHEETS = ['Overview', 'Demographics', 'Geography', 'Services', 'Financial', 'Trends', 'Cross-Tabulation', 'MSW Performance', 'Encoding Audit', 'Data Quality'];
export const isDarSheet = (name: string) => DAR_SHEETS.some((s) => s.toLowerCase() === name.trim().toLowerCase());

/** True when the sheets are a finished MSW statistical report rather than patient responses. */
export function isDarWorkbook(grids: Map<string, RawCell[][]>): boolean {
  const names = new Set([...grids.keys()].map((n) => n.trim().toLowerCase()));
  if (!names.has('overview') || !names.has('msw performance')) return false;
  const overview = gridOf(grids, 'Overview') ?? [];
  const top = overview.slice(0, 4).map((r) => str(r?.[0])).join(' ').toUpperCase();
  return /MEDICAL SOCIAL WORK|STATISTICAL REPORT/.test(top);
}

const gridOf = (grids: Map<string, RawCell[][]>, name: string) => [...grids].find(([n]) => n.trim().toLowerCase() === name.toLowerCase())?.[1];

const SECTION_BY_TITLE: [RegExp, SectionId][] = [
  [/^age group \(detailed/i, 'age8'], [/^age group/i, 'age3'], [/^sex distribution/i, 'sex'], [/^gender identity/i, 'gender'], [/^civil status/i, 'civil'],
  [/^educational/i, 'education'], [/^household size/i, 'household'], [/^occupation/i, 'occupation'], [/^source of family income/i, 'income'],
  [/^patient type distribution/i, 'patientType'], [/^financial classification/i, 'classification'], [/^clients by region/i, 'region'],
  [/^clients by province/i, 'province'], [/^clients by municipality/i, 'municipality'], [/^clients by barangay/i, 'barangay'], [/^services by type/i, 'service'],
  [/^social work case management/i, 'swcm'], [/^psychosocial interventions/i, 'psychosocial'], [/^psychosocial counseling/i, 'reason'], [/ward/i, 'ward'],
  [/^sectoral/i, 'sectoral'], [/^philhealth status/i, 'philhealth'], [/^payment mode/i, 'payment'], [/assistance sources/i, 'assistance'],
  [/^leading diagnoses/i, 'diagnosis'], [/disability/i, 'disability'], [/^maifip/i, 'maifip'], [/^error type/i, 'errorType'], [/^most error-prone/i, 'errorField'],
];

/** Every "Category | Count | %" table of a sheet, with the title written above it. */
function readSections(grid: RawCell[][], out: Partial<Record<SectionId, DarSection>>) {
  for (let r = 1; r < grid.length; r++) {
    const head = str(grid[r]?.[0]);
    if (str(grid[r]?.[1]) !== 'Count' || !(head === 'Category' || /^municipality/i.test(head))) continue;
    const title = str(grid[r - 1]?.[0]) || head;
    const id = /^municipality/i.test(head) ? 'municipality' : SECTION_BY_TITLE.find(([re]) => re.test(title))?.[1];
    if (!id || out[id]) continue;
    const rows: Dist[] = [];
    for (let k = r + 1; k < grid.length; k++) {
      const name = label(grid[k]?.[0]);
      if (!name || /^TOTAL$/i.test(name)) break;
      const n = num(grid[k]?.[1]);
      if (n === null) break;
      if (!isNotCounted(name)) rows.push({ label: name, count: n });
    }
    out[id] = { id, title: SECTION_TITLES[id], rows: counted(rows) };
  }
}

/** The row whose cells start with these headers. */
function findHeader(grid: RawCell[][], test: (cells: string[]) => boolean): number {
  for (let r = 0; r < grid.length; r++) if (test((grid[r] ?? []).slice(0, 14).map(str))) return r;
  return -1;
}

/** Rows below a header until the first blank first cell or a GRAND TOTAL row. */
function rowsBelow(grid: RawCell[][], header: number): RawCell[][] {
  const out: RawCell[][] = [];
  for (let k = header + 1; k < grid.length; k++) {
    const cell = grid[k]?.[0];
    const first = cell && typeof cell === 'object' ? 'date' : str(cell);
    if (!first || /^GRAND TOTAL|^TOTAL$/i.test(first)) break;
    out.push(grid[k]);
  }
  return out;
}

const MONTH_WORD = /(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|JAN|FEB|MAR|APR|JUN|JUL|AUG|SEPT?|OCT|NOV|DEC)\.?\s*,?\s*((?:19|20)\d{2})/gi;

/** Reads one finished report workbook. A report of several months gives one period per month, plus the whole report. */
export function readDarWorkbook(fileName: string, grids: Map<string, RawCell[][]>): DarPeriod[] {
  const overview = gridOf(grids, 'Overview') ?? [];
  const banner = str(overview[2]?.[0]);
  const facility = banner.split('|')[0]?.trim() || undefined;

  // Months covered: the Trends table first, then the banner, then the file name.
  const trends = gridOf(grids, 'Trends') ?? [];
  const tHead = findHeader(trends, (c) => c[0] === 'Month' && c[1] === 'Total');
  const tCols = tHead >= 0 ? (trends[tHead] ?? []).map(str) : [];
  const trendRows = tHead >= 0 ? rowsBelow(trends, tHead).map((r) => ({ m: monthOf(r[0] ?? null), r })).filter((x) => x.m && x.m.key >= 12) : [];
  let months = trendRows.map((x) => x.m!).sort((a, b) => a.key - b.key);
  if (!months.length) {
    const found = [...`${banner} ${fileName.replace(/[_.-]+/g, ' ')}`.matchAll(MONTH_WORD)].map((m) => monthOf(`${m[1]} ${m[2]}`)).filter((m): m is { label: string; key: number } => Boolean(m));
    const uniq = new Map(found.map((m) => [m.key, m]));
    months = [...uniq.values()].sort((a, b) => a.key - b.key);
    if (months.length > 2) months = [months[0], months[months.length - 1]];
  }

  const sections: Partial<Record<SectionId, DarSection>> = {};
  for (const name of DAR_SHEETS) { const g = gridOf(grids, name); if (g) readSections(g, sections); }

  // Overview tiles and the executive summary.
  const kpis = emptyKpis();
  const tiles = new Map<string, number>();
  for (let r = 0; r + 1 < overview.length && r < 14; r++) {
    (overview[r] ?? []).forEach((c, i) => { const k = str(c); const v = num(overview[r + 1]?.[i]); if (k && v !== null && !tiles.has(k)) tiles.set(k, v); });
  }
  const tile = (re: RegExp) => [...tiles].find(([k]) => re.test(k))?.[1] ?? null;
  const summary = (re: RegExp) => { for (const row of overview) if (re.test(str(row?.[0]))) return num(row?.[1]); return null; };
  kpis.records = tile(/^total records/i) ?? summary(/total records/i) ?? 0;
  kpis.uniquePatients = tile(/^unique patients/i);
  kpis.female = tile(/^female/i) ?? 0;
  kpis.male = tile(/^male/i) ?? 0;
  kpis.child = tile(/^child/i) ?? 0;
  kpis.adult = tile(/^adult/i) ?? 0;
  kpis.elderly = tile(/^elderly/i) ?? 0;
  kpis.svcActs = tile(/^svc acts/i) ?? summary(/total service acts/i) ?? 0;
  kpis.philhealthGap = tile(/philhealth gap/i);
  kpis.encodingIssues = tile(/encoding issues/i);
  kpis.newPatients = summary(/new patients/i) ?? 0;
  kpis.oldPatients = summary(/old \/ returning|returning patients/i) ?? 0;
  kpis.duplicates = summary(/repeat entries/i);

  // MSW Performance: productivity table, or the caseload list when it is missing.
  const perf = gridOf(grids, 'MSW Performance') ?? [];
  const workers = new Map<string, DarWorker>();
  const pHead = findHeader(perf, (c) => c[0] === 'MSW Name' && /total patients/i.test(c[1]));
  if (pHead >= 0) {
    const cols = (perf[pHead] ?? []).map(str);
    const at = (re: RegExp) => cols.findIndex((c) => re.test(c));
    const [cPts, cSvc] = [at(/^total patients/i), at(/^svc acts$/i)];
    // OP, ER and IP columns, when the productivity table has them.
    const [cOp, cEr, cIp] = [at(/^(op|opd|out[- ]?patients?)$/i), at(/^(er|er\/ed|ed|emergency)$/i), at(/^(ip|in[- ]?patients?)$/i)];
    for (const r of rowsBelow(perf, pHead)) {
      const name = str(r[0]);
      if (!name || name.startsWith('*')) break;
      if (isNotCounted(name)) continue;
      const w: DarWorker = { name, patients: num(r[cPts]) ?? 0, svcActs: cSvc >= 0 ? num(r[cSvc]) ?? 0 : 0 };
      if (cOp >= 0 || cEr >= 0 || cIp >= 0) w.types = { op: cOp >= 0 ? num(r[cOp]) ?? 0 : 0, er: cEr >= 0 ? num(r[cEr]) ?? 0 : 0, ip: cIp >= 0 ? num(r[cIp]) ?? 0 : 0 };
      workers.set(name.toUpperCase(), w);
    }
  } else {
    // No productivity table: the "Overall Caseload by Medical Social Worker" list still gives the patients.
    const head = findHeader(perf, (c) => c[0] === 'Category' && c[1] === 'Count');
    if (head >= 0) for (const r of rowsBelow(perf, head)) { const name = str(r[0]); const n = num(r[1]); if (name && n !== null && !isNotCounted(name)) workers.set(name.toUpperCase(), { name, patients: n, svcActs: 0 }); }
  }
  const audit = gridOf(grids, 'Encoding Audit') ?? [];
  const aHead = findHeader(audit, (c) => c[0] === 'Rank' && c[1] === 'MSW Name' && /errors/i.test(c[2]));
  if (aHead >= 0) {
    const cols = (audit[aHead] ?? []).map(str);
    const at = (h: string) => cols.findIndex((c) => c.toUpperCase() === h);
    const [cH, cM, cL] = [at('HIGH'), at('MEDIUM'), at('LOW')];
    for (const r of rowsBelow(audit, aHead)) {
      const w = workers.get(str(r[1]).toUpperCase());
      if (w && cH >= 0) w.errors = { high: num(r[cH]) ?? 0, medium: num(r[cM]) ?? 0, low: num(r[cL]) ?? 0 };
    }
  }
  const quality = gridOf(grids, 'Data Quality') ?? [];
  const qHead = findHeader(quality, (c) => c[0] === 'Rank' && c[1] === 'MSW Name' && /completeness/i.test(c[2]));
  if (qHead >= 0) {
    for (const r of rowsBelow(quality, qHead)) {
      const w = workers.get(str(r[1]).toUpperCase());
      const v = num(r[2]);
      if (w && v !== null) w.completeness = v > 1 ? v / 100 : v;
    }
  }
  const fHead = findHeader(quality, (c) => c[0] === 'Field Name' && c[1] === 'Filled');
  const fields = fHead >= 0 ? rowsBelow(quality, fHead).map((r) => ({ field: str(r[0]), filled: num(r[1]) ?? 0, blank: num(r[2]) ?? 0 })) : [];

  // Municipality × classification.
  const cross = gridOf(grids, 'Cross-Tabulation') ?? [];
  const xHead = findHeader(cross, (c) => c[0] === 'Municipality' && /class b/i.test(c[1]));
  const muniClass = xHead >= 0 ? rowsBelow(cross, xHead).map((r) => ({ municipality: str(r[0]), B: num(r[1]) ?? 0, C1: num(r[2]) ?? 0, C2: num(r[3]) ?? 0, C3: num(r[4]) ?? 0 })) : [];

  if (!sections.patientStatus && (kpis.newPatients || kpis.oldPatients)) sections.patientStatus = { id: 'patientStatus', title: SECTION_TITLES.patientStatus, rows: [{ label: 'NEW', count: kpis.newPatients }, { label: 'OLD', count: kpis.oldPatients }] };

  const whole: DarPeriod = {
    id: newId(), label: spanLabel(months), key: months[months.length - 1]?.key ?? 0, months: months.map((m) => m.label), aggregate: months.length > 1,
    kind: 'report', sources: [fileName], facility, kpis, sections, workers: [...workers.values()], muniClass, quality: fields, addressFixes: 0, notes: [],
  };
  if (!months.length) whole.notes.push('The month of this report could not be read. Rename the file to include the month, such as "November 2026".');
  normalizeAddressSections(whole);
  if (months.length <= 1) return [whole];

  // A report of several months: one period per month from the Trends table and the monthly breakdown per MSW.
  const bHead = findHeader(perf, (c) => c[0] === 'MSW Name' && /pts$/i.test(c[1]));
  const bCols = bHead >= 0 ? (perf[bHead] ?? []).map(str) : [];
  const bRows = bHead >= 0 ? rowsBelow(perf, bHead) : [];
  const tAt = (re: RegExp) => tCols.findIndex((c) => re.test(c));
  return [whole, ...months.map((m): DarPeriod => {
    const t = trendRows.find((x) => x.m!.key === m.key)?.r ?? [];
    const v = (re: RegExp) => { const i = tAt(re); return i >= 0 ? num(t[i]) ?? 0 : 0; };
    const k = emptyKpis();
    k.records = v(/^total$/i); k.newPatients = v(/^new$/i); k.oldPatients = v(/^old$/i); k.svcActs = v(/svc acts/i);
    const pCol = bCols.findIndex((c) => /pts$/i.test(c) && monthOf(c.replace(/\s*pts$/i, ''))?.key === m.key);
    const ws: DarWorker[] = pCol < 0 ? [] : bRows.map((r) => ({ name: str(r[0]), patients: num(r[pCol]) ?? 0, svcActs: num(r[pCol + 1]) ?? 0 })).filter((w) => w.name && w.patients > 0);
    const s: Partial<Record<SectionId, DarSection>> = {
      patientType: { id: 'patientType', title: SECTION_TITLES.patientType, rows: sortDist([{ label: 'OP', count: v(/^op$/i) }, { label: 'IP', count: v(/^ip$/i) }, { label: 'ER/ED', count: v(/^er/i) }]) },
      classification: { id: 'classification', title: SECTION_TITLES.classification, rows: sortDist([{ label: 'B', count: v(/class b/i) }, { label: 'C1', count: v(/^c1$/i) }, { label: 'C2', count: v(/^c2$/i) }, { label: 'C3', count: v(/^c3$/i) }]) },
      patientStatus: { id: 'patientStatus', title: SECTION_TITLES.patientStatus, rows: [{ label: 'NEW', count: k.newPatients }, { label: 'OLD', count: k.oldPatients }] },
    };
    return {
      id: newId(), label: m.label, key: m.key, months: [m.label], aggregate: false, kind: 'report', sources: [fileName], facility, kpis: k, sections: s, workers: ws,
      muniClass: [], quality: [], addressFixes: 0, notes: ['Taken from a report of several months: only patients and service acts per MSW are available for each month.'],
    };
  })];
}

/* ---------- Counting the patient responses ---------- */

type Extra =
  | 'sex' | 'gender' | 'age' | 'birthday' | 'civil' | 'education' | 'household' | 'occupation' | 'income' | 'philhealth' | 'maifip' | 'payment'
  | 'sectoral' | 'reason' | 'ward' | 'diagnosis' | 'assistance' | 'swcm' | 'psychosocial' | 'disability' | 'firstName' | 'familyName' | 'middleName';

const EXTRA_PATTERNS: Record<Extra, RegExp[]> = {
  sex: [/^sex$/i, /^sex\b/i], gender: [/^gender$/i, /^gender identity$/i], age: [/^age$/i, /^age\s*\(/i], birthday: [/^(birthday|birth ?date|date of birth)$/i],
  civil: [/^civil status$/i], education: [/^educational (level|attainment)$/i], household: [/^house ?hold size$/i], occupation: [/^occupation/i],
  income: [/^source of family income$/i], philhealth: [/^phil ?health status$/i], maifip: [/maifip/i], payment: [/^payment( mode)?$/i],
  sectoral: [/^sectoral grouping$/i], reason: [/^(1\.\s*)?leading reason for psychosocial/i], ward: [/^type of ward$/i], diagnosis: [/leading causes? of discharge|\bmais\b/i],
  assistance: [/^sources? of financial/i, /^other sources? of financial/i], swcm: [/^social work case management$/i], psychosocial: [/^psychosocial interventions$/i],
  disability: [/^newly diagnosed? disability$/i], firstName: [/^patient first name$/i, /^first name$/i], familyName: [/^patient (family|last) name$/i, /^(family|last) name$/i],
  middleName: [/^patient middle name$/i, /^middle name$/i],
};

/** Social work interventions: each one filled in for a patient is one service act. */
const INTERVENTION = /^(social work case management|psychosocial interventions|msw documentation|managed care|social work counseling|social work group|therapeutic play\/play interventions|community organization|social action)$|\(social work case management\)$/i;

/** Fields an encoder must not leave blank. */
const REQUIRED: { label: string; pick: (c: Cols) => number | undefined }[] = [
  { label: 'Hospital No.', pick: (c) => c.hospitalNo }, { label: 'Patient Family Name', pick: (c) => c.familyName }, { label: 'Patient First Name', pick: (c) => c.firstName },
  { label: 'Sex', pick: (c) => c.sex }, { label: 'Classification', pick: (c) => c.classification }, { label: 'Type of Patient', pick: (c) => c.typeOfPatient },
  { label: 'Barangay', pick: (c) => c.barangay }, { label: 'Municipality', pick: (c) => c.municipality },
];

type Cols = MswdColumns & Partial<Record<Extra, number>>;

export function detectDarColumns(headers: string[]): Cols & { interventions: number[] } {
  const base = detectColumns(headers) as Cols;
  const used = new Set(Object.values(base).filter((v): v is number => typeof v === 'number'));
  const clean = headers.map((h) => str(h));
  for (const f of Object.keys(EXTRA_PATTERNS) as Extra[]) {
    for (const re of EXTRA_PATTERNS[f]) {
      const at = clean.findIndex((h, i) => !used.has(i) && !/^others?\b|\(others?\)/i.test(h) && re.test(h));
      if (at >= 0) { base[f] = at; used.add(at); break; }
    }
  }
  const interventions = clean.map((h, i) => (INTERVENTION.test(h) && !/^others?\b/i.test(h) ? i : -1)).filter((i) => i >= 0);
  return { ...base, interventions };
}

const isBlank = (v: RawCell | undefined) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
const MULTI = /\s*[,;\n]\s*/;
const title = (s: string) => s.replace(/\s+/g, ' ').trim();
const caseKey = (s: string) => s.toUpperCase();

/** Age in years from the Age column, or from the birthday and the date of service. */
function ageOf(r: RawCell[], c: Cols, when: number | null): { age: number | null; bad: boolean } {
  const raw = c.age === undefined ? null : r[c.age];
  if (typeof raw === 'number') return raw >= 0 && raw <= 120 ? { age: Math.floor(raw), bad: false } : { age: null, bad: true };
  if (typeof raw === 'string' && raw.trim()) {
    const t = raw.toUpperCase();
    const n = Number(t.match(/\d+(\.\d+)?/)?.[0]);
    if (Number.isFinite(n) && /\d/.test(t)) {
      if (/MO|MONTH|DAY|WK|WEEK/.test(t) && !/Y/.test(t)) return { age: 0, bad: false };
      return n <= 120 ? { age: Math.floor(n), bad: false } : { age: null, bad: true };
    }
  }
  const b = c.birthday === undefined ? null : r[c.birthday];
  const born = b && typeof b === 'object' ? b.date : typeof b === 'number' && b > 2000 && b < 80000 ? Math.round((b - 25569) * DAY) : null;
  if (born !== null && when !== null && when >= born) {
    const age = Math.floor((when - born) / (365.2425 * DAY));
    if (age <= 120) return { age, bad: false };
  }
  return { age: null, bad: typeof raw === 'string' && raw.trim() !== '' };
}

const AGE8: [number, string][] = [[4, 'Infant (0–4)'], [11, 'Child (5–11)'], [17, 'Adolescent (12–17)'], [29, 'Young Adult (18–29)'], [44, 'Adult (30–44)'], [59, 'Middle Adult (45–59)'], [74, 'Senior (60–74)'], [200, 'Elderly (75+)']];
const age3 = (a: number) => (a <= 17 ? 'Child (0–17)' : a <= 59 ? 'Adult (18–59)' : 'Elderly (60+)');
const age8 = (a: number) => AGE8.find(([hi]) => a <= hi)![1];

function sexOf(v: RawCell | undefined): 'Female' | 'Male' | null {
  const s = str(v).toUpperCase();
  if (/^(F|FEMALE|BABAE|W|WOMAN)$/.test(s)) return 'Female';
  if (/^(M|MALE|LALAKI|MAN)$/.test(s)) return 'Male';
  return null;
}

const PLACEHOLDER = /^[\s0\-./]*$/;
const FIELD_NAME: Record<AddressField, string> = { barangay: 'Barangay', municipality: 'Municipality', province: 'Province', region: 'Region' };

interface Prepared {
  month: { label: string; key: number } | null;
  worker: string;
  row: RawCell[];
  address: Address;
  addressKinds: Record<AddressField, ChangeKind>;
  regionRawValid: boolean;
  day: number | null;
}

/**
 * Counts the patient responses into one period per month. Files of the same month are counted as one month.
 * Same-day repeats (same patient, MSW, day and type of patient) are counted once, keeping the latest entry.
 */
export function computeDar(headers: string[], input: RawCell[][], sources: string[], facility?: string): DarPeriod[] {
  const c = detectDarColumns(headers);
  if (c.worker === undefined) return [];
  // Dates typed as text, as in a CSV download of form responses ("11/1/2026 9:29:34"), become real dates.
  let rows = input;
  for (const col of [c.timestamp, c.date, c.birthday]) {
    if (col === undefined) continue;
    const texts = rows.slice(0, 2000).map((r) => r[col]).filter((v): v is string => typeof v === 'string' && v.trim() !== '');
    if (!texts.length) continue;
    const order = detectDateOrder(texts).order;
    rows = rows.map((r) => {
      const v = r[col];
      if (typeof v !== 'string') return r;
      const ms = parseDate(v, order);
      if (ms === null) return r;
      const copy = [...r];
      copy[col] = { date: ms };
      return copy;
    });
  }
  const addressCache = new Map<string, { address: Address; kinds: Record<AddressField, ChangeKind>; regionRawValid: boolean }>();
  const raw: Prepared[] = [];
  let undated = 0;
  for (const r of rows) {
    const worker = str(r[c.worker]);
    if (isNotCounted(worker)) continue;
    const when = rowDate(r, c);
    const year = when === null ? undefined : new Date(when).getUTCFullYear();
    const given = c.month !== undefined ? r[c.month] : null;
    const month = monthOf(given, year) ?? (when !== null ? monthOf({ date: when }) : null);
    if (!month || month.key < 12) { undated++; continue; }
    const parts = { barangay: c.barangay === undefined ? null : r[c.barangay], municipality: c.municipality === undefined ? null : r[c.municipality], province: c.province === undefined ? null : r[c.province], region: c.region === undefined ? null : r[c.region] };
    const ak = JSON.stringify(parts);
    let a = addressCache.get(ak);
    if (!a) {
      const address = normalizeAddress(parts);
      a = {
        address,
        kinds: { barangay: 'none', municipality: changeKind(parts.municipality, address.municipality), province: changeKind(parts.province, address.province), region: changeKind(parts.region, address.region) },
        regionRawValid: Boolean(parseRegion(parts.region)),
      };
      addressCache.set(ak, a);
    }
    raw.push({ month, worker: worker.replace(/\s+/g, ' '), row: r, address: { ...a.address }, addressKinds: { ...a.kinds }, regionRawValid: a.regionRawValid, day: when === null ? null : Math.floor(when / DAY) });
  }

  // Barangays are already the official names where the town's barangays are built in. Elsewhere they are written
  // the way most used within each municipality, over every month together so all months agree.
  const unlisted = raw.filter((p) => !hasBarangayList(p.address));
  const canon = barangayCanonicalizer(unlisted.map((p) => ({ barangay: p.address.barangay, municipality: p.address.municipality })));
  for (const p of raw) {
    const typed = c.barangay === undefined ? null : p.row[c.barangay];
    if (!hasBarangayList(p.address)) p.address.barangay = canon(p.address.barangay, p.address.municipality);
    p.addressKinds.barangay = changeKind(typed, p.address.barangay);
  }

  // Same-day repeats: the latest entry is kept.
  const keep = new Map<string, Prepared>();
  const dupesByMonth = new Map<number, number>();
  const kept: Prepared[] = [];
  for (const p of raw) {
    const hosp = c.hospitalNo === undefined ? '' : str(p.row[c.hospitalNo]);
    if (!hosp || PLACEHOLDER.test(hosp) || p.day === null) { kept.push(p); continue; }
    const type = c.typeOfPatient === undefined ? '' : str(p.row[c.typeOfPatient]).toUpperCase();
    const k = `${hosp.toUpperCase()}|${p.worker.toUpperCase()}|${p.day}|${type}`;
    const prev = keep.get(k);
    if (!prev) { keep.set(k, p); continue; }
    dupesByMonth.set(p.month!.key, (dupesByMonth.get(p.month!.key) ?? 0) + 1);
    if ((entryTime(p.row, c) ?? 0) >= (entryTime(prev.row, c) ?? 0)) keep.set(k, p);
  }
  kept.push(...keep.values());

  const byMonth = new Map<number, Prepared[]>();
  for (const p of kept) byMonth.set(p.month!.key, [...(byMonth.get(p.month!.key) ?? []), p]);
  const keys = [...byMonth.keys()].sort((a, b) => a - b);
  const periods = keys.map((k) => countPeriod(byMonth.get(k)!, headers, c, sources, facility, dupesByMonth.get(k) ?? 0));
  if (undated && periods.length) periods[periods.length - 1].notes.push(`${undated.toLocaleString('en-US')} rows have no readable date or month and are not counted.`);
  // The whole span is made by combinePeriods, together with months that come from report workbooks.
  return periods;
}

function countPeriod(list: Prepared[], headers: string[], c: Cols & { interventions: number[] }, sources: string[], facility: string | undefined, duplicates: number): DarPeriod {
  const months = [...new Map(list.map((p) => [p.month!.key, p.month!])).values()].sort((a, b) => a.key - b.key);
  const counters = new Map<SectionId, Map<string, { label: string; count: number }>>();
  const add = (id: SectionId, value: string | null | undefined, n = 1) => {
    if (!value || isNotCounted(value)) return;
    const m = counters.get(id) ?? new Map();
    const k = caseKey(value);
    const e = m.get(k) ?? { label: value, count: 0 };
    e.count += n;
    m.set(k, e);
    counters.set(id, m);
  };
  const cell = (r: RawCell[], col: number | undefined) => (col === undefined ? '' : title(str(r[col])));
  const multi = (id: SectionId, r: RawCell[], col: number | undefined) => { const v = cell(r, col); if (v) for (const part of v.split(MULTI)) if (part.trim()) add(id, title(part)); };

  const k = emptyKpis();
  k.duplicates = duplicates;
  const workers = new Map<string, DarWorker & { days: Set<number>; filled: number; cells: number }>();
  const hospitals = new Set<string>();
  const errorTypes = new Map<string, number>();
  const errorFields = new Map<string, number>();
  const muni = new Map<string, DarPeriod['muniClass'][number]>();
  const filledByField = headers.map(() => 0);
  let gap = 0;
  let philhealthKnown = false;
  let addressFixes = 0;

  for (const p of list) {
    const r = p.row;
    k.records++;
    const wk = p.worker.toUpperCase();
    const w = workers.get(wk) ?? { name: p.worker, patients: 0, svcActs: 0, newPatients: 0, oldPatients: 0, errors: { high: 0, medium: 0, low: 0 }, days: new Set<number>(), filled: 0, cells: 0 };
    workers.set(wk, w);
    w.patients++;
    if (p.day !== null) w.days.add(p.day);
    const acts = c.interventions.filter((i) => !isBlank(r[i])).length;
    w.svcActs += acts;
    k.svcActs += acts;
    headers.forEach((_, i) => { if (!isBlank(r[i])) { filledByField[i]++; w.filled++; } w.cells++; });

    const hosp = c.hospitalNo === undefined ? '' : str(r[c.hospitalNo]).toUpperCase();
    if (hosp && !PLACEHOLDER.test(hosp)) hospitals.add(hosp);

    const sex = sexOf(c.sex === undefined ? null : r[c.sex]); // anything other than female or male (blank, N/A) is not counted
    if (sex === 'Female') k.female++; else if (sex === 'Male') k.male++;
    add('sex', sex);
    const { age, bad } = ageOf(r, c, p.day === null ? null : p.day * DAY);
    if (age !== null) {
      const band = age3(age);
      add('age3', band);
      add('age8', age8(age));
      if (band.startsWith('Child')) k.child++; else if (band.startsWith('Adult')) k.adult++; else k.elderly++;
    }

    const typeRaw = cell(r, c.typeOfPatient);
    const type = typeRaw ? (codeFor('typeOfPatient', typeRaw) ?? typeRaw.toUpperCase()) : '';
    add('patientType', type === 'ER' ? 'ER/ED' : type);
    const area = type === 'OP' ? 'op' : type === 'ER' || type === 'ER/ED' ? 'er' : type === 'IP' ? 'ip' : null;
    if (area) { w.types = w.types ?? { op: 0, er: 0, ip: 0 }; w.types[area]++; }
    const clsRaw = cell(r, c.classification);
    const cls = clsRaw ? (codeFor('classification', clsRaw) ?? clsRaw.toUpperCase()) : '';
    add('classification', cls);
    const statusRaw = cell(r, c.patientStatus ?? c.patientType);
    const status = statusRaw ? codeFor('patientStatus', statusRaw) : null;
    if (status === 'NEW') { k.newPatients++; w.newPatients = (w.newPatients ?? 0) + 1; } else if (status === 'OLD') { k.oldPatients++; w.oldPatients = (w.oldPatients ?? 0) + 1; }
    add('patientStatus', status);

    add('region', p.address.region);
    add('province', p.address.province);
    add('municipality', p.address.municipality);
    add('barangay', p.address.barangay);
    if (['B', 'C1', 'C2', 'C3'].includes(cls) && !isNotCounted(p.address.municipality)) {
      const m = muni.get(p.address.municipality) ?? { municipality: p.address.municipality, B: 0, C1: 0, C2: 0, C3: 0 };
      m[cls as 'B' | 'C1' | 'C2' | 'C3']++;
      muni.set(p.address.municipality, m);
    }

    add('service', cell(r, c.service));
    add('civil', cell(r, c.civil));
    add('education', cell(r, c.education));
    add('gender', cell(r, c.gender));
    add('occupation', cell(r, c.occupation));
    add('income', cell(r, c.income));
    add('ward', cell(r, c.ward));
    add('sectoral', cell(r, c.sectoral));
    add('payment', cell(r, c.payment));
    add('maifip', cell(r, c.maifip));
    add('diagnosis', cell(r, c.diagnosis));
    add('disability', cell(r, c.disability));
    const hh = c.household === undefined ? null : num(r[c.household]);
    if (hh !== null && hh > 0) add('household', hh === 1 ? '1' : hh <= 3 ? '2–3' : hh <= 5 ? '4–5' : '6+');
    multi('reason', r, c.reason);
    multi('swcm', r, c.swcm);
    multi('psychosocial', r, c.psychosocial);
    multi('assistance', r, c.assistance);
    const ph = cell(r, c.philhealth);
    add('philhealth', ph);
    if (c.philhealth !== undefined) {
      philhealthKnown = true;
      // Blank and N/A PhilHealth entries are not counted as a coverage gap.
      if (['C1', 'C2', 'C3'].includes(cls) && !isNotCounted(ph) && !/ACTIVE|POSFI|ENROLL/i.test(ph)) gap++;
    }

    // Encoding issues of this row.
    const issue = (type: string, field: string, level: 'high' | 'medium' | 'low') => {
      errorTypes.set(type, (errorTypes.get(type) ?? 0) + 1);
      errorFields.set(field, (errorFields.get(field) ?? 0) + 1);
      w.errors![level]++;
    };
    for (const req of REQUIRED) { const col = req.pick(c); if (col !== undefined && isBlank(r[col])) issue('Required Field Left Blank', req.label, 'high'); }
    if (bad) issue('Unrealistic or Non-numeric Age', 'Age', 'high');
    (['barangay', 'municipality', 'province'] as AddressField[]).forEach((f) => {
      const kind = p.addressKinds[f];
      if (kind === 'spelling') { issue('Address Misspelling (auto-corrected)', FIELD_NAME[f], 'medium'); addressFixes++; }
      else if (kind === 'format') { issue('Address Format — spaces, hyphens or commas (auto-corrected)', FIELD_NAME[f], 'low'); addressFixes++; }
      else if (kind === 'unknown') issue('Address Not Found in the Philippine List (not counted)', FIELD_NAME[f], 'medium');
    });
    if (c.region !== undefined && !isBlank(r[c.region]) && p.addressKinds.region !== 'none') {
      if (!p.regionRawValid) issue('Unrecognized Region Value', 'Region', 'medium');
      else issue('Non-Standard Region Format (auto-normalized)', 'Region', 'low');
      addressFixes++;
    }
    if (/,/.test(cell(r, c.firstName))) issue('Comma Found in First Name Field — Possible Middle Name Misplacement', 'Patient First Name', 'low');
    if (/,/.test(cell(r, c.middleName))) issue('Comma Found in Middle Name Field', 'Patient Middle Name', 'low');
  }

  k.uniquePatients = c.hospitalNo === undefined ? null : hospitals.size;
  k.philhealthGap = philhealthKnown ? gap : null;
  const issues = [...errorTypes.values()].reduce((s, n) => s + n, 0);
  k.encodingIssues = issues;

  const sections: Partial<Record<SectionId, DarSection>> = {};
  for (const [id, m] of counters) sections[id] = { id, title: SECTION_TITLES[id], rows: sortDist([...m.values()]) };
  if (errorTypes.size) sections.errorType = { id: 'errorType', title: SECTION_TITLES.errorType, rows: sortDist([...errorTypes].map(([l, n]) => ({ label: l, count: n }))) };
  if (errorFields.size) sections.errorField = { id: 'errorField', title: SECTION_TITLES.errorField, rows: sortDist([...errorFields].map(([l, n]) => ({ label: l, count: n }))) };

  return {
    id: newId(), label: spanLabel(months), key: months[months.length - 1]?.key ?? 0, months: months.map((m) => m.label), aggregate: months.length > 1, kind: 'data', sources, facility, kpis: k, sections,
    workers: [...workers.values()].map(({ days, filled, cells, ...w }) => ({ ...w, activeDays: days.size, completeness: cells ? filled / cells : undefined })).sort((a, b) => b.patients - a.patients),
    muniClass: [...muni.values()].sort((a, b) => b.B + b.C1 + b.C2 + b.C3 - (a.B + a.C1 + a.C2 + a.C3)),
    quality: headers.map((h, i) => ({ field: str(h) || `Column ${i + 1}`, filled: filledByField[i], blank: list.length - filledByField[i] })).sort((a, b) => a.filled - b.filled),
    addressFixes, notes: [],
  };
}

/* ---------- Combining periods ---------- */

/**
 * One period per month. Files of the same month (two report workbooks, or a report of the NEW patients and another of
 * the OLD patients) are combined into one month, so the month is reported in one file. `combined` lists them.
 */
export function pickPeriods(all: DarPeriod[]): { months: DarPeriod[]; aggregates: DarPeriod[]; combined: { label: string; sources: string[] }[] } {
  const groups = new Map<number, DarPeriod[]>();
  for (const p of all) {
    if (p.aggregate || !p.key) continue;
    groups.set(p.key, [...(groups.get(p.key) ?? []), p]);
  }
  const combined: { label: string; sources: string[] }[] = [];
  const months = [...groups.values()].map((g) => {
    if (g.length === 1) return g[0];
    const one = combinePeriods(g, false);
    combined.push({ label: one.label, sources: one.sources });
    return one;
  });
  return { months: months.sort((a, b) => a.key - b.key), aggregates: all.filter((p) => p.aggregate), combined };
}

/**
 * Adds periods together: several files of one month (`aggregate` false), or every month for the whole span.
 * Unique patients cannot be added and are left out.
 */
export function combinePeriods(list: DarPeriod[], aggregate = true): DarPeriod {
  const sorted = [...list].sort((a, b) => a.key - b.key);
  const k = emptyKpis();
  const sections: Partial<Record<SectionId, DarSection>> = {};
  const workers = new Map<string, DarWorker & { compW: number }>();
  const muni = new Map<string, DarPeriod['muniClass'][number]>();
  let dup = 0, gap = 0, issues = 0;
  let hasDup = false, hasGap = false, hasIssues = false;
  for (const p of sorted) {
    for (const key of ['records', 'female', 'male', 'child', 'adult', 'elderly', 'newPatients', 'oldPatients', 'svcActs'] as const) k[key] += p.kpis[key];
    if (p.kpis.duplicates !== null) { dup += p.kpis.duplicates; hasDup = true; }
    if (p.kpis.philhealthGap !== null) { gap += p.kpis.philhealthGap; hasGap = true; }
    if (p.kpis.encodingIssues !== null) { issues += p.kpis.encodingIssues; hasIssues = true; }
    for (const s of Object.values(p.sections)) {
      if (!s) continue;
      const into = sections[s.id] ?? { id: s.id, title: s.title, rows: [] };
      const by = new Map(into.rows.map((r) => [caseKey(r.label), r]));
      for (const r of s.rows) { const e = by.get(caseKey(r.label)); if (e) e.count += r.count; else { const n = { ...r }; into.rows.push(n); by.set(caseKey(r.label), n); } }
      sortDist(into.rows);
      sections[s.id] = into;
    }
    for (const w of p.workers) {
      const key = w.name.toUpperCase();
      const t = workers.get(key) ?? { name: w.name, patients: 0, svcActs: 0, compW: 0 };
      t.patients += w.patients;
      t.svcActs += w.svcActs;
      if (w.newPatients !== undefined) t.newPatients = (t.newPatients ?? 0) + w.newPatients;
      if (w.oldPatients !== undefined) t.oldPatients = (t.oldPatients ?? 0) + w.oldPatients;
      if (w.activeDays !== undefined) t.activeDays = (t.activeDays ?? 0) + w.activeDays;
      if (w.types) t.types = { op: (t.types?.op ?? 0) + w.types.op, er: (t.types?.er ?? 0) + w.types.er, ip: (t.types?.ip ?? 0) + w.types.ip };
      if (w.errors) t.errors = { high: (t.errors?.high ?? 0) + w.errors.high, medium: (t.errors?.medium ?? 0) + w.errors.medium, low: (t.errors?.low ?? 0) + w.errors.low };
      if (w.completeness !== undefined) { t.completeness = ((t.completeness ?? 0) * t.compW + w.completeness * w.patients) / (t.compW + w.patients || 1); t.compW += w.patients; }
      workers.set(key, t);
    }
    for (const m of p.muniClass) {
      const t = muni.get(m.municipality) ?? { municipality: m.municipality, B: 0, C1: 0, C2: 0, C3: 0 };
      t.B += m.B; t.C1 += m.C1; t.C2 += m.C2; t.C3 += m.C3;
      muni.set(m.municipality, t);
    }
  }
  k.duplicates = hasDup ? dup : null;
  k.philhealthGap = hasGap ? gap : null;
  k.encodingIssues = hasIssues ? issues : null;
  const months = [...new Set(sorted.flatMap((p) => p.months))];
  const sources = [...new Set(sorted.flatMap((p) => p.sources))];
  // Data quality by field, added up across files.
  const quality = new Map<string, { field: string; filled: number; blank: number }>();
  for (const p of sorted) for (const q of p.quality) { const t = quality.get(q.field.toUpperCase()) ?? { field: q.field, filled: 0, blank: 0 }; t.filled += q.filled; t.blank += q.blank; quality.set(q.field.toUpperCase(), t); }
  const notes = aggregate ? [] : [`Combined from ${sources.length} files of the same month: ${sources.join(', ')}.`, ...sorted.flatMap((p) => p.notes)];
  return {
    id: aggregate ? 'all' : newId(), label: aggregate ? spanLabel(sorted.map((p) => ({ label: p.label }))) : sorted[0]?.label ?? 'UNDATED',
    key: sorted[sorted.length - 1]?.key ?? 0, months, aggregate: aggregate && months.length > 1,
    kind: sorted.every((p) => p.kind === 'data') ? 'data' : 'report', sources, facility: sorted.find((p) => p.facility)?.facility,
    kpis: k, sections, workers: [...workers.values()].map((w): DarWorker => { const out: DarWorker & { compW?: number } = { ...w }; delete out.compW; return out; }).sort((a, b) => b.patients - a.patients),
    muniClass: [...muni.values()].sort((a, b) => b.B + b.C1 + b.C2 + b.C3 - (a.B + a.C1 + a.C2 + a.C3)),
    quality: [...quality.values()].sort((a, b) => a.filled / (a.filled + a.blank || 1) - b.filled / (b.filled + b.blank || 1)),
    addressFixes: sorted.reduce((s, p) => s + p.addressFixes, 0), notes,
  };
}

/** Municipalities with at least 5% of the patients: priority catchment areas. */
export function hotspots(p: DarPeriod): { label: string; count: number; share: number; status: 'Priority' | 'Monitor' | 'Normal' }[] {
  const rows = (p.sections.municipality?.rows ?? []).filter((r) => r.label !== UNSPECIFIED);
  const total = sumDist(p.sections.municipality?.rows ?? []) || 1;
  return rows.map((r) => {
    const share = r.count / total;
    return { ...r, share, status: share >= 0.05 ? 'Priority' : share >= 0.025 ? 'Monitor' : 'Normal' };
  });
}

export const errorTotal = (w: DarWorker) => (w.errors ? w.errors.high + w.errors.medium + w.errors.low : null);
export const placeLabel = (s: string) => cleanPlace(s) || UNSPECIFIED;
