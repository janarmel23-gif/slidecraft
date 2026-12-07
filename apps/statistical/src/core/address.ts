// Created by Jan Armel Java Ajeno. Copyright (c) 2026. All rights reserved.

/**
 * Address normalization for MSWD reports. Region, province, municipality and barangay are written one way in every
 * report, every month and every file: "VI", "vi", "6", "Region 6", "Western Visayas" and typing slips such as "VIQ"
 * all become REGION VI; ", ILOILO", "ILOLO" and "iloilo" become ILOILO; "BAROTAC NUEVO," and "BAROTAC  NUEVO"
 * become BAROTAC NUEVO. Places are checked against the Philippine Standard Geographic Code (PSGC) of the Philippine
 * Statistics Authority: every province, city and municipality, and the barangays of Western Visayas. Typing slips are
 * corrected to the official name; a value that matches no place is UNSPECIFIED, and UNSPECIFIED is never counted.
 */
import { PH_BARANGAYS, PH_TOWNS } from './phPlaces';

export type AddressField = 'barangay' | 'municipality' | 'province' | 'region';
export const UNSPECIFIED = 'UNSPECIFIED';

/* ---------- Built-in places: every province, city and municipality of the Philippines (PSGC) ---------- */

const WV = 'REGION VI';
/** PSGC region codes. */
const REGION_BY_CODE: Record<string, string> = {
  '01': 'REGION I', '02': 'REGION II', '03': 'REGION III', '04': 'REGION IV-A', '17': 'REGION IV-B', '05': 'REGION V', '06': WV, '07': 'REGION VII', '08': 'REGION VIII',
  '09': 'REGION IX', '10': 'REGION X', '11': 'REGION XI', '12': 'REGION XII', '13': 'NCR', '14': 'CAR', '16': 'REGION XIII', '15': 'BARMM',
};
/** Provinces of the Negros Island Region (Republic Act 12000, 2024). */
const NIR_PROVINCES = new Set(['NEGROS OCCIDENTAL', 'NEGROS ORIENTAL', 'SIQUIJOR']);

const PROVINCES: Record<string, { region: string; towns: string[] }> = {};
/** Former names of towns, such as SARAVIA for ENRIQUE B. MAGALONA: [former name, town]. */
const OLD_TOWN_NAMES: [string, string][] = [];
for (const line of PH_TOWNS.trim().split('\n')) {
  const at = line.indexOf(':');
  const [province, code] = line.slice(0, at).split('@');
  const towns = line.slice(at + 1).split(';').filter(Boolean).map((t) => {
    const [name, old] = t.split('<');
    if (old) OLD_TOWN_NAMES.push([old, name]);
    return name;
  });
  PROVINCES[province] = { region: NIR_PROVINCES.has(province) ? 'NIR' : REGION_BY_CODE[code] ?? UNSPECIFIED, towns };
}
// Maguindanao was divided in 2022; its towns are listed under MAGUINDANAO.
PROVINCES['MAGUINDANAO DEL NORTE'] = { region: 'BARMM', towns: [] };
PROVINCES['MAGUINDANAO DEL SUR'] = { region: 'BARMM', towns: [] };

/** Other ways a province is written, by key. */
const PROVINCE_ALIASES: Record<string, string> = {
  ILOILOCITY: 'ILOILO', ROXASCITY: 'CAPIZ', BACOLODCITY: 'NEGROS OCCIDENTAL', BACOLOD: 'NEGROS OCCIDENTAL', NEGROSOCC: 'NEGROS OCCIDENTAL', NEGOCC: 'NEGROS OCCIDENTAL',
  NEGROSOR: 'NEGROS ORIENTAL', NEGOR: 'NEGROS ORIENTAL', CEBUCITY: 'CEBU', MANILA: 'METRO MANILA', NCR: 'METRO MANILA', QUEZONCITY: 'METRO MANILA', METROMANILA: 'METRO MANILA',
  DAVAOCITY: 'DAVAO DEL SUR', NORTHCOTABATO: 'COTABATO', MINDOROOCCIDENTAL: 'OCCIDENTAL MINDORO', MINDOROORIENTAL: 'ORIENTAL MINDORO', COMPOSTELAVALLEY: 'DAVAO DE ORO',
  MTPROVINCE: 'MOUNTAIN PROVINCE', MOUNTAINPROVINCE: 'MOUNTAIN PROVINCE', SAMARWESTERNSAMAR: 'SAMAR', WESTERNSAMAR: 'SAMAR',
};

/** Other ways a municipality is written, by key. Iloilo City districts count as Iloilo City. */
const TOWN_ALIASES: Record<string, string> = {
  JARO: 'ILOILO CITY', LAPAZ: 'ILOILO CITY', MANDURRIAO: 'ILOILO CITY', MOLO: 'ILOILO CITY', AREVALO: 'ILOILO CITY', VILLAAREVALO: 'ILOILO CITY', LAPUZ: 'ILOILO CITY',
  CITYPROPER: 'ILOILO CITY', ILOILOCITYPROPER: 'ILOILO CITY', SANJOSEANTIQUE: 'SAN JOSE DE BUENAVISTA', SANJOSE: 'SAN JOSE DE BUENAVISTA',
  EBMAGALONA: 'ENRIQUE B. MAGALONA', MAAYON: 'MA-AYON', ROXAS: 'ROXAS CITY',
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'];
const REGION_NAMES: [RegExp, string][] = [
  [/WESTERN\s*VISAYAS?/, WV], [/CENTRAL\s*VISAYAS?/, 'REGION VII'], [/EASTERN\s*VISAYAS?/, 'REGION VIII'], [/NEGROS\s*ISLAND/, 'NIR'],
  [/NATIONAL\s*CAPITAL|METRO\s*MANILA/, 'NCR'], [/CALABARZON/, 'REGION IV-A'], [/MIMAROPA/, 'REGION IV-B'], [/BICOL/, 'REGION V'], [/CARAGA/, 'REGION XIII'],
  [/BANGSAMORO|\bB?ARMM\b/, 'BARMM'], [/CORDILLERA/, 'CAR'], [/ILOCOS/, 'REGION I'], [/CAGAYAN\s*VALLEY/, 'REGION II'], [/CENTRAL\s*LUZON/, 'REGION III'],
  [/ZAMBOANGA\s*PENINSULA/, 'REGION IX'], [/NORTHERN\s*MINDANAO/, 'REGION X'], [/DAVAO\s*REGION/, 'REGION XI'], [/SOCCSKSARGEN/, 'REGION XII'],
];
export const REGION_LABELS: Record<string, string> = {
  NCR: 'National Capital Region', CAR: 'Cordillera', 'REGION I': 'Ilocos', 'REGION II': 'Cagayan Valley', 'REGION III': 'Central Luzon', 'REGION IV-A': 'CALABARZON',
  'REGION IV-B': 'MIMAROPA', 'REGION V': 'Bicol', [WV]: 'Western Visayas', 'REGION VII': 'Central Visayas', 'REGION VIII': 'Eastern Visayas', 'REGION IX': 'Zamboanga Peninsula',
  'REGION X': 'Northern Mindanao', 'REGION XI': 'Davao', 'REGION XII': 'SOCCSKSARGEN', 'REGION XIII': 'Caraga', BARMM: 'Bangsamoro', NIR: 'Negros Island Region',
};

/* ---------- Text helpers ---------- */

/** Upper case, single spaces, no stray quotes or punctuation at the ends. Ñ is kept. */
export function cleanPlace(v: unknown): string {
  if (v === null || v === undefined) return '';
  let s = String(v).normalize('NFC').toUpperCase()
    .replace(/[​-‍⁠﻿­]/g, '')
    .replace(/[`"“”‘’´*?~!@#$%^=+[\]{}<>|\\;:_]/g, ' ')
    .replace(/\s*-\s*/g, '-')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ').trim();
  s = s.replace(/^[\s,.'/-]+|[\s,.'/-]+$/g, '').trim();
  return s;
}

const ABBREV: [RegExp, string][] = [
  [/\bSTA\b\.?/g, 'SANTA'], [/\bSTO\b\.?/g, 'SANTO'], [/\bSN\b\.?/g, 'SAN'], [/\bPRES\b\.?/g, 'PRESIDENT'], [/\bGEN\b\.?/g, 'GENERAL'],
  [/\bPOB\b\.?/g, 'POBLACION'],
];
const DROP_WORDS = /\b(BRGY|BGY|MUNICIPALITY OF|MUN OF|MUNICIPALITY|PROVINCE OF|PROVINCE|PROV)\b\.?/g;

/** Writes shortened words in full (STA → SANTA). `drop` also removes words such as PROVINCE OF; barangays keep them. */
function expand(s: string, drop = true): string {
  let out = s;
  for (const [re, to] of ABBREV) out = out.replace(re, to);
  if (drop) out = out.replace(DROP_WORDS, ' ').replace(/^CITY OF\s+(.+)$/, '$1 CITY');
  return out.replace(/^(BRGY|BGY)\b\.?\s*/, '').replace(/\s+/g, ' ').trim();
}

/** A barangay as typed, tidied: upper case, single spaces, STA → SANTA. UNSPECIFIED when blank. */
export function cleanBarangay(v: unknown): string {
  const s = cleanPlace(v);
  return s ? expand(s, false) : UNSPECIFIED;
}

/** Letters and digits only: "TABUC-SUBA" = "TABUC SUBA", "DE LA PAZ" = "DELA PAZ", "DUEÑAS" = "DUENAS". */
export function placeKey(s: string): string {
  return expand(cleanPlace(s)).normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Edit distance with swapped neighbors counted as one slip. Stops early once it passes `max`. */
export function editDistance(a: string, b: string, max = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const n = a.length, m = b.length;
  let prev2 = new Array<number>(m + 1).fill(0);
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  let prevBest = 0;
  for (let i = 1; i <= n; i++) {
    const cur = new Array<number>(m + 1);
    cur[0] = i;
    let best = cur[0];
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
      if (cur[j] < best) best = cur[j];
    }
    // A swap can reach back two rows, so stop only when both rows are past the limit.
    if (best > max && prevBest > max) return max + 1;
    prevBest = best;
    prev2 = prev;
    prev = cur;
  }
  return prev[m];
}

/** Slips allowed for a key of this length: none under 5 letters, one up to 7, two from 8. */
const allowedSlips = (len: number) => (len < 5 ? 0 : len < 8 ? 1 : 2);

/* ---------- Indexes ---------- */

type Town = { name: string; province: string };
const provinceByKey = new Map<string, string>();
const townsByKey = new Map<string, Town[]>();
for (const [p, info] of Object.entries(PROVINCES)) {
  provinceByKey.set(placeKey(p), p);
  for (const t of info.towns) {
    const k = placeKey(t);
    townsByKey.set(k, [...(townsByKey.get(k) ?? []), { name: t, province: p }]);
  }
}
for (const [k, p] of Object.entries(PROVINCE_ALIASES)) provinceByKey.set(k, p);
/**
 * Another key for towns already listed. `share` adds them beside towns that have that key themselves, as ROXAS is
 * both a town of Palawan and the usual way to write ROXAS CITY; otherwise the key is used only when it is free.
 */
const addTownAlias = (k: string, target: Town[] | undefined, share: boolean) => {
  if (!k || !target?.length) return;
  const have = townsByKey.get(k);
  if (!have) townsByKey.set(k, target);
  else if (share) townsByKey.set(k, [...have, ...target.filter((t) => !have.some((h) => h.name === t.name && h.province === t.province))]);
};
for (const [k, t] of Object.entries(TOWN_ALIASES)) addTownAlias(k, townsByKey.get(placeKey(t)), true);
for (const [old, t] of OLD_TOWN_NAMES) addTownAlias(placeKey(old), townsByKey.get(placeKey(t)), false);
// A city is often written without CITY: PASSI for PASSI CITY. Not when the short name is a province (ILOILO, CEBU).
for (const [k, list] of [...townsByKey]) if (k.endsWith('CITY') && list[0].name.endsWith(' CITY') && !provinceByKey.has(k.slice(0, -4))) addTownAlias(k.slice(0, -4), list.filter((t) => t.name.endsWith(' CITY')), true);
const provinceKeys = [...provinceByKey.keys()];
const townKeys = [...townsByKey.keys()];
/** Keys of the towns of each province, aliases included. */
const townKeysByProvince = new Map<string, string[]>();
for (const [k, list] of townsByKey) for (const t of list) townKeysByProvince.set(t.province, [...(townKeysByProvince.get(t.province) ?? []), k]);

/** Among towns of the same name, the one in the given province, else Iloilo, Western Visayas, Negros Island, then the first. */
function preferTown(list: Town[], province?: string | null): Town {
  return list.find((t) => t.province === province) ?? list.find((t) => t.province === 'ILOILO') ?? list.find((t) => PROVINCES[t.province]?.region === WV)
    ?? list.find((t) => PROVINCES[t.province]?.region === 'NIR') ?? list[0];
}

function nearest(key: string, keys: string[]): string | null {
  const max = allowedSlips(key.length);
  if (!max) return null;
  let best: string | null = null;
  let bestD = max + 1;
  let tie = false;
  for (const k of keys) {
    if (allowedSlips(k.length) === 0) continue;
    const d = editDistance(key, k, max);
    if (d < bestD) { best = k; bestD = d; tie = false; } else if (d === bestD) tie = true;
  }
  return bestD <= max && !tie ? best : null;
}

/* ---------- Matching one value ---------- */

export const regionOfProvince = (province: string): string | null => PROVINCES[province]?.region ?? null;

/**
 * The city or municipality of the Philippines a value names, or null when it names none. Typing slips are corrected.
 * With a known province only its own towns are accepted, so a town is never moved to another province by a slip.
 */
export function matchTown(value: unknown, province?: string | null): Town | null {
  const s = expand(cleanPlace(value));
  if (!s) return null;
  // "SULANGAN, DUMANGAS, ILOILO" or "BAROTAC NUEVO," hold the town in one of their parts.
  const parts = s.includes(',') ? s.split(',').map((p) => p.trim()).filter(Boolean) : [s];
  const own = province ? townKeysByProvince.get(province) : undefined;
  if (own?.length) {
    const inProvince = (k: string | null | undefined) => (k ? townsByKey.get(k)?.find((t) => t.province === province) ?? null : null);
    for (const step of ['exact', 'start', 'fuzzy'] as const) {
      for (const part of parts) {
        const key = placeKey(part);
        if (!key) continue;
        let k: string | null | undefined = key;
        if (step === 'start') {
          // A shortened name: SAN JOSE for SAN JOSE DE BUENAVISTA, when only one town of the province starts so.
          const starts = key.length >= 5 ? own.filter((o) => o.startsWith(key)) : [];
          k = new Set(starts.map((o) => inProvince(o)?.name)).size === 1 ? starts[0] : null;
        } else if (step === 'fuzzy') k = nearest(key, own);
        const hit = inProvince(k);
        if (hit) return hit;
      }
    }
    return null;
  }
  for (const fuzzy of [false, true]) {
    for (const part of parts) {
      const key = placeKey(part);
      if (!key) continue;
      const k = townsByKey.has(key) ? key : fuzzy ? nearest(key, townKeys) : null;
      const list = k ? townsByKey.get(k) : undefined;
      if (list?.length) return preferTown(list, province);
    }
  }
  return null;
}

/** The built-in province a value names, or null. Accepts typing slips and extra letters around the name, as in ILOLO or ILOILOVI. */
export function matchProvince(value: unknown): string | null {
  const s = expand(cleanPlace(value));
  if (!s) return null;
  const parts = s.includes(',') ? s.split(',').map((p) => p.trim()).filter(Boolean).reverse() : [s];
  for (const part of parts) {
    const key = placeKey(part);
    if (!key) continue;
    const exact = provinceByKey.get(key);
    if (exact) return exact;
  }
  for (const part of parts) {
    const key = placeKey(part);
    if (key.length < 4) continue;
    // A shortened name (ILOI), or the name inside extra letters (WILOILO, AGCUILOILO, ILOILOVI).
    const inside = new Set(provinceKeys.filter((k) => k.length >= 5 && (key.includes(k) || k.startsWith(key))).map((k) => provinceByKey.get(k)!));
    if (inside.size === 1) return [...inside][0];
    const near = nearest(key, provinceKeys);
    if (near) return provinceByKey.get(near)!;
  }
  return null;
}

/** A region written as a code or a name, such as VI, vi, 6, R6, Region 6, Western Visayas or REGION VI (WESTERN VISAYAS). */
export function parseRegion(value: unknown): string | null {
  const s = cleanPlace(value);
  if (!s) return null;
  for (const [re, region] of REGION_NAMES) if (re.test(s)) return region;
  if (/^(NCR|CAR|NIR|BARMM)$/.test(s)) return s;
  const t = s.replace(/\(.*?\)/g, ' ').replace(/^(REGION|REG|RE|R)\b\.?\s*-?\s*/, '').replace(/^R(?=[IVX\d])/, '').replace(/\s+/g, ' ').trim();
  const m = t.match(/^([IVX]+|\d{1,2})\s*-?\s*([AB])?$/);
  if (!m) return null;
  const n = /^\d+$/.test(m[1]) ? Number(m[1]) : ROMAN.indexOf(m[1]) + 1;
  if (n < 1 || n > 13) return null;
  const roman = ROMAN[n - 1];
  return `REGION ${roman}${n === 4 && m[2] ? `-${m[2]}` : ''}`;
}

/** A region code mistyped by one letter, such as VIQ, VU, VVI, OVI or BI for VI. Only `preferred` is accepted. */
function regionSlip(value: unknown, preferred: string): boolean {
  const roman = preferred.replace(/^REGION\s+/, '').replace(/-.*$/, '');
  if (!ROMAN.includes(roman)) return false;
  const s = cleanPlace(value).replace(/\(.*?\)/g, ' ').replace(/^(REGION|REG|R)\b\.?\s*/, '');
  const letters = s.replace(/[^A-Z]/g, '');
  if (!letters || letters.length > roman.length + 1) return false;
  return editDistance(letters, roman, 1) <= 1;
}

/* ---------- Barangays of Western Visayas (PSGC) ---------- */

/** Letters and digits of each word, sorted: "POBLACION ILAUD" and "ILAUD POBLACION" share one key. */
const wordsKey = (s: string) => expand(cleanPlace(s)).normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).sort().join('');

interface BarangayList { byKey: Map<string, string | null>; keys: string[] }
const barangayLists = new Map<string, BarangayList>();
/** Every listed barangay by key, for a barangay whose town is not known: null when two towns have different names for it. */
const barangayAnywhere = new Map<string, string | null>();
for (const line of PH_BARANGAYS.trim().split('\n')) {
  const at = line.indexOf(':');
  const byKey = new Map<string, string | null>();
  const names = line.slice(at + 1).split(';').filter(Boolean);
  // The official name first; then other keys: the name without its part in brackets, that part alone, the words in
  // another order, and the number alone for BARANGAY 1. A key two barangays share is not used.
  const put = (k: string, name: string, strong: boolean) => {
    if (!k) return;
    if (!byKey.has(k)) byKey.set(k, name);
    else if (!strong && byKey.get(k) !== name) byKey.set(k, null);
  };
  for (const name of names) put(placeKey(name), name, true);
  for (const name of names) {
    const outside = name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
    const inside = name.match(/\((.*?)\)/)?.[1];
    if (outside !== name) put(placeKey(outside), name, false);
    if (inside && !/^POB/.test(inside)) put(placeKey(inside), name, false);
    put(wordsKey(outside), name, false);
    const number = outside.match(/^BARANGAY\s+(.+)$/)?.[1];
    if (number) put(placeKey(number), name, false);
  }
  barangayLists.set(line.slice(0, at), { byKey, keys: [...byKey.keys()] });
  for (const [k, name] of byKey) {
    if (name === null) continue;
    barangayAnywhere.set(k, barangayAnywhere.has(k) && barangayAnywhere.get(k) !== name ? null : name);
  }
}
const barangayAnywhereKeys = [...barangayAnywhere.keys()];

/** True when the official barangays of this town are built in, so its barangays are checked against them. */
export const hasBarangayList = (a: Pick<Address, 'province' | 'municipality'>) => barangayLists.has(`${a.province}/${a.municipality}`);

function findBarangay(typed: string, byKey: Map<string, string | null>, keys: string[]): string | null {
  for (const k of [placeKey(typed), wordsKey(typed)]) {
    const hit = byKey.get(k);
    if (hit) return hit;
  }
  const near = nearest(placeKey(typed), keys);
  return near ? byKey.get(near) ?? null : null;
}

/**
 * The official barangay a value names. In a town whose barangays are built in, a name that is none of them is
 * UNSPECIFIED and not counted. With the town unknown, only a barangay of the built-in list is kept.
 */
export function matchBarangay(value: unknown, province: string, municipality: string): string {
  const typed = cleanBarangay(value);
  if (typed === UNSPECIFIED) return UNSPECIFIED;
  const list = barangayLists.get(`${province}/${municipality}`);
  if (list) return findBarangay(typed, list.byKey, list.keys) ?? UNSPECIFIED;
  if (municipality !== UNSPECIFIED) return typed; // A town outside the built-in barangay list: kept as written.
  return findBarangay(typed, barangayAnywhere, barangayAnywhereKeys) ?? UNSPECIFIED;
}

/* ---------- One address ---------- */

export interface Address { barangay: string; municipality: string; province: string; region: string }
export interface NormalizeOptions {
  /** The region most entries belong to. A one-letter slip of its code is read as that region. Default REGION VI. */
  preferredRegion?: string;
}

/** Normalizes one address. The parts help each other: a known town gives its province, and a known province its region. */
export function normalizeAddress(raw: Partial<Record<AddressField, unknown>>, opts: NormalizeOptions = {}): Address {
  const preferred = opts.preferredRegion ?? WV;
  const provinceGiven = matchProvince(raw.province);
  // The town may be in the municipality column, or typed into the province column by mistake.
  const town = matchTown(raw.municipality, provinceGiven) ?? (provinceGiven ? null : matchTown(raw.province));
  const province = provinceGiven ?? town?.province ?? null;
  // A town that is not a city or municipality of the Philippines, even allowing for typing slips, is not counted.
  const municipality = town?.name ?? UNSPECIFIED;

  const typed = parseRegion(raw.region);
  const byPlace = province ? regionOfProvince(province) : null;
  let region: string;
  if (typed && byPlace && typed !== byPlace && provinceGiven) region = byPlace;
  else if (typed) region = typed;
  else if (byPlace) region = byPlace;
  else {
    const asProvince = matchProvince(raw.region);
    const asTown = asProvince ? null : matchTown(raw.region);
    const fromValue = asProvince ? regionOfProvince(asProvince) : asTown ? regionOfProvince(asTown.province) : null;
    region = fromValue ?? (regionSlip(raw.region, preferred) ? preferred : UNSPECIFIED);
  }
  const provinceLabel = province ?? UNSPECIFIED;
  const barangay = matchBarangay(raw.barangay, provinceLabel, municipality);
  return { barangay, municipality, province: provinceLabel, region };
}

/** How a normalized part differs from what was typed: not at all, format only, spelling, or not a place at all (not counted). */
export type ChangeKind = 'none' | 'format' | 'spelling' | 'unknown';
const BLANK_KEYS = new Set(['', 'NA', 'NONE', 'NULL', 'NIL', 'BLANK', 'UNSPECIFIED', 'UNKNOWN', 'NOTAPPLICABLE', 'NOTSPECIFIED', 'NODATA']);

/** How much a normalized part differs from what was typed: nothing, format only (spaces, case, commas), spelling, or unknown. */
export function changeKind(typed: unknown, normalized: string): ChangeKind {
  const raw = typed === null || typed === undefined ? '' : String(typed);
  // Letter case alone is not an encoding error: "Barotac Nuevo" is written correctly.
  if (raw.toUpperCase().replace(/\s+/g, ' ').trim() === normalized) return 'none';
  if (normalized === UNSPECIFIED) return BLANK_KEYS.has(placeKey(raw)) ? 'none' : 'unknown';
  return placeKey(raw) === placeKey(normalized) ? 'format' : 'spelling';
}

/* ---------- Barangays: most used spelling within a municipality ---------- */

/**
 * Builds a lookup that writes each barangay the way it is written most often in its municipality. Spellings that
 * differ only by spaces, hyphens or punctuation are merged, and so are rare one-letter slips of a common name.
 */
export function barangayCanonicalizer(entries: Iterable<{ barangay: string; municipality: string; count?: number }>): (barangay: string, municipality: string) => string {
  const groups = new Map<string, Map<string, { spellings: Map<string, number>; total: number }>>();
  for (const e of entries) {
    if (!e.barangay || e.barangay === UNSPECIFIED) continue;
    const n = e.count ?? 1;
    const town = groups.get(e.municipality) ?? new Map();
    const key = placeKey(e.barangay);
    const g = town.get(key) ?? { spellings: new Map<string, number>(), total: 0 };
    g.spellings.set(e.barangay, (g.spellings.get(e.barangay) ?? 0) + n);
    g.total += n;
    town.set(key, g);
    groups.set(e.municipality, town);
  }
  const answer = new Map<string, string>();
  for (const [town, byKey] of groups) {
    const best = new Map<string, string>();
    for (const [key, g] of byKey) {
      // Most used spelling; a tie goes to the one with a hyphen or space as written in the official list, then A to Z.
      const pick = [...g.spellings].sort((a, b) => b[1] - a[1] || Number(/[-\s]/.test(b[0])) - Number(/[-\s]/.test(a[0])) || a[0].localeCompare(b[0]))[0][0];
      best.set(key, pick);
    }
    const keys = [...byKey.keys()].sort((a, b) => byKey.get(b)!.total - byKey.get(a)!.total);
    const target = new Map<string, string>();
    for (const k of keys) {
      const n = byKey.get(k)!.total;
      const bigger = keys.find((o) => o !== k && !target.has(o) && byKey.get(o)!.total >= Math.max(3, n * 3) && allowedSlips(Math.min(o.length, k.length)) > 0 && editDistance(k, o, 1) <= 1);
      target.set(k, bigger ?? k);
    }
    for (const k of keys) answer.set(`${town}\u0001${k}`, best.get(target.get(k)!)!);
  }
  return (barangay, municipality) => answer.get(`${municipality}\u0001${placeKey(barangay)}`) ?? barangay;
}

/* ---------- Counted lists from a finished report ---------- */

export interface Count { label: string; count: number }

/**
 * Merges the rows of an address table from a finished report so every spelling of a place is counted once.
 * Rows that cannot be placed are counted as UNSPECIFIED. The result is sorted, largest first.
 */
export function mergeAddressCounts(rows: Count[], field: AddressField): Count[] {
  const out = new Map<string, number>();
  const add = (label: string, n: number) => out.set(label, (out.get(label) ?? 0) + n);
  if (field === 'barangay') {
    // The town of each row is not in the table, so a barangay is kept only when it is in the built-in list.
    for (const r of rows) add(matchBarangay(r.label, UNSPECIFIED, UNSPECIFIED), r.count);
  } else if (field === 'region') {
    const typed = rows.map((r) => parseRegion(r.label));
    const sizes = new Map<string, number>();
    rows.forEach((r, i) => { const t = typed[i]; if (t) sizes.set(t, (sizes.get(t) ?? 0) + r.count); });
    const preferred = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? WV;
    rows.forEach((r) => add(normalizeAddress({ region: r.label }, { preferredRegion: preferred }).region, r.count));
  } else if (field === 'province') {
    rows.forEach((r) => {
      add(matchProvince(r.label) ?? matchTown(r.label)?.province ?? UNSPECIFIED, r.count);
    });
  } else {
    rows.forEach((r) => add(normalizeAddress({ municipality: r.label }).municipality, r.count));
  }
  return [...out].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
