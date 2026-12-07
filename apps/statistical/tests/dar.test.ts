// Created by Jan Armel Java Ajeno. Copyright (c) 2026. All rights reserved.
import { describe, expect, it } from 'vitest';
import { barangayCanonicalizer, changeKind, matchProvince, mergeAddressCounts, normalizeAddress, parseRegion } from '../src/core/address';
import { combinePeriods, computeDar, isNotCounted, pickPeriods, readDarWorkbook, type DarPeriod } from '../src/core/dar';
import { compareMonths } from '../src/core/mswPerformance';
import type { RawCell } from '../src/core/types';

describe('addresses are written one way in every report', () => {
  it.each(['VI', 'vi', '6', 'Region 6', 'REGION VI', 'Western Visayas', 'REGION VI (WESTERN VISAYAS)', 'VI `', 'R6'])('%s is REGION VI', (v) => expect(parseRegion(v)).toBe('REGION VI'));
  it('keeps other real regions', () => {
    expect(parseRegion('VII')).toBe('REGION VII');
    expect(parseRegion('REGION V')).toBe('REGION V');
    expect(parseRegion('NIR')).toBe('NIR');
    expect(parseRegion('20')).toBeNull();
  });
  it.each(['ILOILO', ', ILOILO', 'iloilo', 'LOILO', 'ILOLO', 'ILOIL', 'ILOIILO', 'WILOILO', 'ILOILOVI', 'ILILO', 'ILOILIO', 'AGCUILOILO', 'ILOI', 'ILIOILO', 'ILOILO CITY', 'BALINGASAG, DUEÑAS, ILOILO'])('province %s is ILOILO', (v) => expect(matchProvince(v)).toBe('ILOILO'));
  it('fixes municipalities and fills in the province and region', () => {
    expect(normalizeAddress({ municipality: 'BAROTAC NUEVO,', province: '', region: 'VIQ' })).toMatchObject({ municipality: 'BAROTAC NUEVO', province: 'ILOILO', region: 'REGION VI' });
    expect(normalizeAddress({ municipality: 'BAROTAC  NUEVO', province: 'REGION 6', region: 'CITY' })).toMatchObject({ municipality: 'BAROTAC NUEVO', province: 'ILOILO', region: 'REGION VI' });
    expect(normalizeAddress({ municipality: 'Duenas', province: 'iloilo', region: '6' }).municipality).toBe('DUEÑAS');
    expect(normalizeAddress({ municipality: 'STA. BARBARA' }).municipality).toBe('SANTA BARBARA');
    expect(normalizeAddress({ municipality: 'JARO' }).municipality).toBe('ILOILO CITY');
    expect(normalizeAddress({ municipality: 'DUMARAO', province: 'CAPIZ' })).toMatchObject({ province: 'CAPIZ', region: 'REGION VI' });
  });
  it('merges the region table of the November report into one REGION VI', () => {
    const rows = [['REGION VI', 4762], ['REGION VI (WESTERN VISAYAS)', 56], ['ILOILO', 16], ['REGION VII', 3], ['REGION', 2], ['REGION IV', 2], ['20', 1], ['VI `', 1], ['VIQ', 1], ['CITY', 1], ['VU', 1],
      ['BAROTAC NUEVO', 1], ['REGION V', 1], ['NIR', 1], ['BI', 1], ['VVI', 1], ['VIN', 1], ['OVI', 1]].map(([label, count]) => ({ label: String(label), count: Number(count) }));
    const merged = mergeAddressCounts(rows, 'region');
    expect(merged[0]).toEqual({ label: 'REGION VI', count: 4842 });
    expect(merged.reduce((s, r) => s + r.count, 0)).toBe(4853);
  });
  it('writes barangays the way they are written most in their town', () => {
    const canon = barangayCanonicalizer([
      ...Array.from({ length: 37 }, () => ({ barangay: 'TABUC-SUBA', municipality: 'JARO' })),
      ...Array.from({ length: 4 }, () => ({ barangay: 'TABUC SUBA', municipality: 'JARO' })),
      ...Array.from({ length: 9 }, () => ({ barangay: 'DE LA PAZ', municipality: 'X' })),
      { barangay: 'DELA PAZ', municipality: 'X' },
    ]);
    expect(canon('TABUC SUBA', 'JARO')).toBe('TABUC-SUBA');
    expect(canon('DELA PAZ', 'X')).toBe('DE LA PAZ');
  });
});

describe('addresses are checked against the places of the Philippines', () => {
  it('corrects typing slips to the official town name', () => {
    expect(normalizeAddress({ municipality: 'BAROTAC NUEBO', province: 'ILOILO' }).municipality).toBe('BAROTAC NUEVO');
    expect(normalizeAddress({ municipality: 'POTOTN' }).municipality).toBe('POTOTAN');
    expect(normalizeAddress({ municipality: 'PASSI' }).municipality).toBe('PASSI CITY');
    expect(normalizeAddress({ municipality: 'SAN JOSE', province: 'ANTIQUE' }).municipality).toBe('SAN JOSE DE BUENAVISTA');
    expect(normalizeAddress({ municipality: 'KALIBO' })).toMatchObject({ province: 'AKLAN', region: 'REGION VI' });
    expect(normalizeAddress({ municipality: 'TAGBILARAN', province: 'BOHOL' })).toMatchObject({ municipality: 'TAGBILARAN CITY', region: 'REGION VII' });
  });
  it('does not count a town, province or barangay that matches no place', () => {
    expect(normalizeAddress({ barangay: 'TABUCAN', municipality: 'XYZTOWN', province: 'ILOILO', region: 'VI' })).toMatchObject({ municipality: 'UNSPECIFIED', province: 'ILOILO' });
    expect(normalizeAddress({ municipality: 'DUMARAO', province: 'ILOILO' }).municipality).toBe('UNSPECIFIED'); // a Capiz town
    expect(normalizeAddress({ province: 'ATLANTIS' }).province).toBe('UNSPECIFIED');
    expect(normalizeAddress({ barangay: 'MARS', municipality: 'BAROTAC NUEVO', province: 'ILOILO' }).barangay).toBe('UNSPECIFIED');
    expect(changeKind('XYZTOWN', 'UNSPECIFIED')).toBe('unknown');
    expect(changeKind('N/A', 'UNSPECIFIED')).toBe('none');
  });
  it('writes barangays with their official name', () => {
    const brgy = (b: string) => normalizeAddress({ barangay: b, municipality: 'BAROTAC NUEVO', province: 'ILOILO' }).barangay;
    expect(brgy('TABUC SUBA')).toBe('TABUC-SUBA');
    expect(brgy('tabucan')).toBe('TABUCAN');
    expect(brgy('TABUCN')).toBe('TABUCAN');
    expect(brgy('POBLACION ILAYA')).toBe('ILAYA POBLACION');
  });
  it('leaves unknown places out of a report table', () => {
    const merged = mergeAddressCounts([{ label: 'POTOTAN', count: 5 }, { label: 'POTOTN', count: 1 }, { label: 'XYZTOWN', count: 2 }], 'municipality');
    expect(merged.filter((r) => r.label !== 'UNSPECIFIED')).toEqual([{ label: 'POTOTAN', count: 6 }]);
    expect(mergeAddressCounts([{ label: 'NARNIA', count: 3 }], 'province')).toEqual([{ label: 'UNSPECIFIED', count: 3 }]);
  });
});

describe('blank and N/A are not counted', () => {
  it.each(['', '  ', 'N/A', 'n/a', 'NA', 'None', '-', '(blank)', 'UNSPECIFIED'])('"%s" is not counted', (v) => expect(isNotCounted(v)).toBe(true));
  it.each(['C3', 'OP', 'Married'])('"%s" is counted', (v) => expect(isNotCounted(v)).toBe(false));
});

const HEADERS = ['Timestamp', 'Medical Social Worker', 'Hospital No.', 'Patient Status', 'Type of Patient', 'Classification', 'Sex', 'Age', 'Barangay', 'Municipality', 'Province', 'Region', 'MSW Documentation', 'Managed Care'];
const day = (y: number, m: number, d: number): RawCell => ({ date: Date.UTC(y, m - 1, d, 9) });
const row = (date: RawCell, worker: string, hosp: string, cls: string, extra: Partial<Record<string, RawCell>> = {}): RawCell[] =>
  [date, worker, hosp, 'New', 'OP', cls, 'F', 30, 'TABUCAN', 'BAROTAC NUEVO,', 'ILOLO', 'VI', 'Yes', extra.managed ?? null];

describe('counting patient responses', () => {
  const rows = [
    row(day(2026, 10, 2), 'ANADO, GENEVIEVE B.', '11-11-11', 'C3'),
    row(day(2026, 10, 3), 'ANADO, GENEVIEVE B.', '22-22-22', 'N/A'),
    row(day(2026, 11, 4), 'ANADO, GENEVIEVE B.', '33-33-33', 'C1', { managed: 'Yes' }),
    row(day(2026, 11, 4), 'ANADO, GENEVIEVE B.', '33-33-33', 'C1', { managed: 'Yes' }), // same-day repeat
    row(day(2026, 11, 5), 'LIM, QUINZY G.', '44-44-44', ''),
  ];
  const periods = computeDar(HEADERS, rows, ['test.xlsx']);
  it('gives one period per month and counts a same-day repeat once', () => {
    expect(periods.map((p) => p.label)).toEqual(['OCTOBER 2026', 'NOVEMBER 2026']);
    expect(periods[1].kpis.records).toBe(2);
    expect(periods[1].kpis.duplicates).toBe(1);
  });
  it('leaves N/A and blank out of the classification table', () => {
    expect(periods[0].sections.classification?.rows).toEqual([{ label: 'C3', count: 1 }]);
    expect(periods[1].sections.classification?.rows).toEqual([{ label: 'C1', count: 1 }]);
  });
  it('normalizes the address in every table', () => {
    expect(periods[0].sections.municipality?.rows).toEqual([{ label: 'BAROTAC NUEVO', count: 2 }]);
    expect(periods[0].sections.province?.rows).toEqual([{ label: 'ILOILO', count: 2 }]);
    expect(periods[0].sections.region?.rows).toEqual([{ label: 'REGION VI', count: 2 }]);
    expect(periods[0].sections.barangay?.rows).toEqual([{ label: 'TABUCAN', count: 2 }]);
  });
  it('counts service acts per worker', () => {
    const anado = periods[1].workers.find((w) => w.name.startsWith('ANADO'))!;
    expect(anado).toMatchObject({ patients: 1, svcActs: 2 });
  });
});

/** A small report workbook laid out like the Advanced Statistical Reports export. */
function reportGrids(month: string, workers: [string, number, number, number][]): Map<string, RawCell[][]> {
  const total = workers.reduce((s, w) => s + w[1], 0);
  return new Map<string, RawCell[][]>([
    ['Overview', [
      ['MEDICAL SOCIAL WORK DIVISION'], ['ADVANCED STATISTICAL REPORTS'], [`Don Jose S. Monfort Medical Center   |   ${month}  ·  Counted by Service date`], [],
      ['Total Records', 'Total Records', 'Unique Patients'], [total, total, total], [],
      ['Financial Classification'], ['Category', 'Count', '%'], ['C3', total - 1, 0.9], ['N/A', 5, 0], ['B', 1, 0.1], ['TOTAL', total + 5, 1],
    ]],
    ['Geography', [
      ['GEOGRAPHIC'], ['Clients by Region (Normalized)'], ['Category', 'Count', '%'], ['REGION VI', total - 2, 1], ['VIQ', 1, 0], ['ILOILO', 1, 0], ['TOTAL', total, 1],
    ]],
    ['MSW Performance', [
      ['MSW PERFORMANCE'], ['MSW Name', 'Total Patients', 'Svc Acts', 'Avg Svc/Patient'], ...workers.map(([n, p, s]) => [n, p, s, s / p]), ['* note'],
    ]],
    ['Encoding Audit', [
      ['ENCODING'], ['Rank', 'MSW Name', 'Total Errors', 'HIGH', 'MEDIUM', 'LOW'], ...workers.map(([n, , , e], i) => [i + 1, n, 0, 0, e, 0]),
    ]],
  ]);
}

describe('report workbooks', () => {
  const nov = readDarWorkbook('Nov.xlsx', reportGrids('November 2026', [['A, ANN', 100, 400, 10], ['B, BEN', 100, 400, 200]]));
  const oct = readDarWorkbook('Oct.xlsx', reportGrids('October 2026', [['A, ANN', 100, 400, 10], ['B, BEN', 100, 400, 10]]));
  it('reads the month, the tables and each worker', () => {
    expect(nov).toHaveLength(1);
    expect(nov[0]).toMatchObject({ label: 'NOVEMBER 2026', kind: 'report' });
    expect(nov[0].sections.classification?.rows.map((r) => r.label)).toEqual(['C3', 'B']);
    expect(nov[0].sections.region?.rows).toEqual([{ label: 'REGION VI', count: 200 }]);
    expect(nov[0].workers[1]).toMatchObject({ name: 'B, BEN', patients: 100, svcActs: 400, errors: { high: 0, medium: 200, low: 0 } });
  });
  it('combines two files of the same month into one month', () => {
    const second = readDarWorkbook('Nov part 2.xlsx', reportGrids('November 2026', [['A, ANN', 50, 200, 0]]));
    const picked = pickPeriods([...nov, ...second, ...oct]);
    expect(picked.months.map((p) => p.label)).toEqual(['OCTOBER 2026', 'NOVEMBER 2026']);
    expect(picked.combined).toEqual([{ label: 'NOVEMBER 2026', sources: ['Nov.xlsx', 'Nov part 2.xlsx'] }]);
    const novOne = picked.months[1];
    expect(novOne.kpis.records).toBe(250);
    expect(novOne.workers.find((w) => w.name === 'A, ANN')).toMatchObject({ patients: 150, svcActs: 600 });
    expect(novOne.sections.region?.rows).toEqual([{ label: 'REGION VI', count: 250 }]);
  });
  it('compares workers month by month on patients catered, not on a score', () => {
    // Encoding errors do not change the verdict: B has 200 errors in November and the same caseload as A.
    const same = compareMonths([...oct, ...nov] as DarPeriod[]);
    expect(same.months).toEqual(['OCTOBER 2026', 'NOVEMBER 2026']);
    expect(same.workers.map((w) => w.verdict)).toEqual(['Working properly', 'Working properly']);

    const dec = readDarWorkbook('Dec.xlsx', reportGrids('December 2026', [['A, ANN', 110, 400, 0], ['B, BEN', 50, 200, 0], ['C, CY', 20, 40, 0]]));
    const cmp = compareMonths([...oct, ...nov, ...dec] as DarPeriod[]);
    const team = cmp.team[2];
    expect(team).toMatchObject({ patients: 180, workers: 3, average: 60, days: 22 });
    expect(team.perDay).toBeCloseTo(180 / 22 / 3);
    const ann = cmp.workers.find((w) => w.name === 'A, ANN')!;
    expect(ann).toMatchObject({ verdict: 'Working properly', trend: 'Increasing', patientDiff: 10 });
    expect(ann.latest!.perDay).toBeCloseTo(110 / 22);
    expect(ann.latest!.level).toBe('Above team average');
    const ben = cmp.workers.find((w) => w.name === 'B, BEN')!;
    expect(ben.latest!.vsTeam).toBeCloseTo(50 / 60);
    // Down 50% while the team dropped only 10% (200 → 180): an unexplained drop.
    expect(ben).toMatchObject({ verdict: 'Needs improvement', trend: 'Decreasing' });
    expect(ben.reasons.join(' ')).toMatch(/Patients down 50% from NOVEMBER 2026/);
    const cy = cmp.workers.find((w) => w.name === 'C, CY')!;
    expect(cy).toMatchObject({ verdict: 'Needs close supervision', trend: 'New' });
    expect(cy.latest!.level).toBe('Low caseload');
  });
  it('flags a caseload over the 1:25 standard as workload to check', () => {
    const busy = readDarWorkbook('Busy.xlsx', reportGrids('November 2026', [['A, ANN', 600, 600, 0], ['B, BEN', 500, 500, 0]]));
    const cmp = compareMonths(busy, { workingDays: 22, standard: 25 });
    const ann = cmp.workers.find((w) => w.name === 'A, ANN')!;
    expect(ann.latest!.ofStandard).toBeCloseTo(600 / 22 / 25);
    expect(ann.notes.join(' ')).toMatch(/Over the 1:25 standard/);
    expect(cmp.workers.find((w) => w.name === 'B, BEN')!.notes).toEqual([]);
  });
  it('adds months together for the whole span', () => {
    const all = combinePeriods([...oct, ...nov]);
    expect(all.kpis.records).toBe(400);
    expect(all.aggregate).toBe(true);
  });
});
