// Created by Jan Armel Java Ajeno. Copyright (c) 2026. All rights reserved.

/**
 * Address normalization for MSWD reports. Region, province, municipality and barangay are written one way in every
 * report, every month and every file: "VI", "vi", "6", "Region 6", "Western Visayas" and typing slips such as "VIQ"
 * all become REGION VI; ", ILOILO", "ILOLO" and "iloilo" become ILOILO; "BAROTAC NUEVO," and "BAROTAC  NUEVO"
 * become BAROTAC NUEVO. Known places come from a built-in list of Western Visayas towns; barangays are matched by
 * their most used spelling within the same municipality.
 */

export type AddressField = 'barangay' | 'municipality' | 'province' | 'region';
export const UNSPECIFIED = 'UNSPECIFIED';

/* ---------- Built-in places ---------- */

const WV = 'REGION VI';
const PROVINCES: Record<string, { region: string; towns?: string[] }> = {
  ILOILO: {
    region: WV,
    towns: ['AJUY', 'ALIMODIAN', 'ANILAO', 'BADIANGAN', 'BALASAN', 'BANATE', 'BAROTAC NUEVO', 'BAROTAC VIEJO', 'BATAD', 'BINGAWAN', 'CABATUAN', 'CALINOG',
      'CARLES', 'CONCEPCION', 'DINGLE', 'DUEÑAS', 'DUMANGAS', 'ESTANCIA', 'GUIMBAL', 'IGBARAS', 'ILOILO CITY', 'JANIUAY', 'LAMBUNAO', 'LEGANES', 'LEMERY', 'LEON',
      'MAASIN', 'MIAGAO', 'MINA', 'NEW LUCENA', 'OTON', 'PASSI CITY', 'PAVIA', 'POTOTAN', 'SAN DIONISIO', 'SAN ENRIQUE', 'SAN JOAQUIN', 'SAN MIGUEL', 'SAN RAFAEL',
      'SANTA BARBARA', 'SARA', 'TIGBAUAN', 'TUBUNGAN', 'ZARRAGA'],
  },
  CAPIZ: {
    region: WV,
    towns: ['CUARTERO', 'DAO', 'DUMALAG', 'DUMARAO', 'IVISAN', 'JAMINDAN', 'MA-AYON', 'MAMBUSAO', 'PANAY', 'PANITAN', 'PILAR', 'PONTEVEDRA', 'PRESIDENT ROXAS',
      'ROXAS CITY', 'SAPIAN', 'SIGMA', 'TAPAZ'],
  },
  AKLAN: {
    region: WV,
    towns: ['ALTAVAS', 'BALETE', 'BANGA', 'BATAN', 'BURUANGA', 'IBAJAY', 'KALIBO', 'LEZO', 'LIBACAO', 'MADALAG', 'MAKATO', 'MALAY', 'MALINAO', 'NABAS',
      'NEW WASHINGTON', 'NUMANCIA', 'TANGALAN'],
  },
  ANTIQUE: {
    region: WV,
    towns: ['ANINI-Y', 'BARBAZA', 'BELISON', 'BUGASONG', 'CALUYA', 'CULASI', 'HAMTIC', 'LAUA-AN', 'LIBERTAD', 'PANDAN', 'PATNONGON', 'SAN JOSE DE BUENAVISTA',
      'SAN REMIGIO', 'SEBASTE', 'SIBALOM', 'TIBIAO', 'TOBIAS FORNIER', 'VALDERRAMA'],
  },
  GUIMARAS: { region: WV, towns: ['BUENAVISTA', 'JORDAN', 'NUEVA VALENCIA', 'SAN LORENZO', 'SIBUNAG'] },
  'NEGROS OCCIDENTAL': {
    region: 'NIR',
    towns: ['BACOLOD CITY', 'BAGO CITY', 'BINALBAGAN', 'CADIZ CITY', 'CALATRAVA', 'CANDONI', 'CAUAYAN', 'ENRIQUE B. MAGALONA', 'ESCALANTE CITY', 'HIMAMAYLAN CITY',
      'HINIGARAN', 'HINOBA-AN', 'ILOG', 'ISABELA', 'KABANKALAN CITY', 'LA CARLOTA CITY', 'LA CASTELLANA', 'MANAPLA', 'MOISES PADILLA', 'MURCIA', 'PONTEVEDRA',
      'PULUPANDAN', 'SAGAY CITY', 'SALVADOR BENEDICTO', 'SAN CARLOS CITY', 'SAN ENRIQUE', 'SILAY CITY', 'SIPALAY CITY', 'TALISAY CITY', 'TOBOSO', 'VALLADOLID', 'VICTORIAS CITY'],
  },
  'NEGROS ORIENTAL': { region: 'NIR' }, SIQUIJOR: { region: 'NIR' },
  CEBU: { region: 'REGION VII' }, BOHOL: { region: 'REGION VII' },
  LEYTE: { region: 'REGION VIII' }, 'SOUTHERN LEYTE': { region: 'REGION VIII' }, SAMAR: { region: 'REGION VIII' }, 'EASTERN SAMAR': { region: 'REGION VIII' },
  'NORTHERN SAMAR': { region: 'REGION VIII' }, BILIRAN: { region: 'REGION VIII' },
  PALAWAN: { region: 'REGION IV-B' }, ROMBLON: { region: 'REGION IV-B' }, MARINDUQUE: { region: 'REGION IV-B' }, 'OCCIDENTAL MINDORO': { region: 'REGION IV-B' },
  'ORIENTAL MINDORO': { region: 'REGION IV-B' },
  CAVITE: { region: 'REGION IV-A' }, LAGUNA: { region: 'REGION IV-A' }, BATANGAS: { region: 'REGION IV-A' }, RIZAL: { region: 'REGION IV-A' }, QUEZON: { region: 'REGION IV-A' },
  MASBATE: { region: 'REGION V' }, ALBAY: { region: 'REGION V' }, SORSOGON: { region: 'REGION V' }, 'CAMARINES SUR': { region: 'REGION V' },
  'CAMARINES NORTE': { region: 'REGION V' }, CATANDUANES: { region: 'REGION V' },
  'METRO MANILA': { region: 'NCR' },
  BULACAN: { region: 'REGION III' }, PAMPANGA: { region: 'REGION III' }, TARLAC: { region: 'REGION III' }, 'NUEVA ECIJA': { region: 'REGION III' },
  BATAAN: { region: 'REGION III' }, ZAMBALES: { region: 'REGION III' }, AURORA: { region: 'REGION III' },
  PANGASINAN: { region: 'REGION I' }, 'LA UNION': { region: 'REGION I' }, 'ILOCOS NORTE': { region: 'REGION I' }, 'ILOCOS SUR': { region: 'REGION I' },
  CAGAYAN: { region: 'REGION II' }, ISABELA: { region: 'REGION II' }, 'NUEVA VIZCAYA': { region: 'REGION II' }, QUIRINO: { region: 'REGION II' },
  BENGUET: { region: 'CAR' },
  'DAVAO DEL SUR': { region: 'REGION XI' }, 'DAVAO DEL NORTE': { region: 'REGION XI' }, 'DAVAO DE ORO': { region: 'REGION XI' }, 'DAVAO ORIENTAL': { region: 'REGION XI' },
  COTABATO: { region: 'REGION XII' }, 'SOUTH COTABATO': { region: 'REGION XII' }, 'SULTAN KUDARAT': { region: 'REGION XII' }, SARANGANI: { region: 'REGION XII' },
  'ZAMBOANGA DEL SUR': { region: 'REGION IX' }, 'ZAMBOANGA DEL NORTE': { region: 'REGION IX' }, 'ZAMBOANGA SIBUGAY': { region: 'REGION IX' },
  'MISAMIS ORIENTAL': { region: 'REGION X' }, 'MISAMIS OCCIDENTAL': { region: 'REGION X' }, BUKIDNON: { region: 'REGION X' }, 'LANAO DEL NORTE': { region: 'REGION X' },
  CAMIGUIN: { region: 'REGION X' },
  'AGUSAN DEL NORTE': { region: 'REGION XIII' }, 'AGUSAN DEL SUR': { region: 'REGION XIII' }, 'SURIGAO DEL NORTE': { region: 'REGION XIII' }, 'SURIGAO DEL SUR': { region: 'REGION XIII' },
  'LANAO DEL SUR': { region: 'BARMM' }, MAGUINDANAO: { region: 'BARMM' }, SULU: { region: 'BARMM' }, BASILAN: { region: 'BARMM' }, 'TAWI-TAWI': { region: 'BARMM' },
};

/** Other ways a province is written, by key. */
const PROVINCE_ALIASES: Record<string, string> = {
  ILOILOCITY: 'ILOILO', ROXASCITY: 'CAPIZ', BACOLODCITY: 'NEGROS OCCIDENTAL', BACOLOD: 'NEGROS OCCIDENTAL', NEGROSOCC: 'NEGROS OCCIDENTAL', NEGOCC: 'NEGROS OCCIDENTAL',
  NEGROSOR: 'NEGROS ORIENTAL', NEGOR: 'NEGROS ORIENTAL', CEBUCITY: 'CEBU', MANILA: 'METRO MANILA', NCR: 'METRO MANILA', QUEZONCITY: 'METRO MANILA',
  DAVAOCITY: 'DAVAO DEL SUR', NORTHCOTABATO: 'COTABATO', MINDOROOCCIDENTAL: 'OCCIDENTAL MINDORO', MINDOROORIENTAL: 'ORIENTAL MINDORO', COMPOSTELAVALLEY: 'DAVAO DE ORO',
};

/** Other ways a municipality is written, by key. Iloilo City districts count as Iloilo City. */
const TOWN_ALIASES: Record<string, string> = {
  PASSI: 'PASSI CITY', ROXAS: 'ROXAS CITY', BACOLOD: 'BACOLOD CITY', BAGO: 'BAGO CITY', CADIZ: 'CADIZ CITY', SILAY: 'SILAY CITY', SAGAY: 'SAGAY CITY',
  KABANKALAN: 'KABANKALAN CITY', HIMAMAYLAN: 'HIMAMAYLAN CITY', ESCALANTE: 'ESCALANTE CITY', VICTORIAS: 'VICTORIAS CITY', SIPALAY: 'SIPALAY CITY', LACARLOTA: 'LA CARLOTA CITY',
  JARO: 'ILOILO CITY', LAPAZ: 'ILOILO CITY', MANDURRIAO: 'ILOILO CITY', MOLO: 'ILOILO CITY', AREVALO: 'ILOILO CITY', VILLAAREVALO: 'ILOILO CITY', LAPUZ: 'ILOILO CITY',
  CITYPROPER: 'ILOILO CITY', ILOILOCITYPROPER: 'ILOILO CITY', SANJOSEANTIQUE: 'SAN JOSE DE BUENAVISTA', EBMAGALONA: 'ENRIQUE B. MAGALONA', MAAYON: 'MA-AYON',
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

const provinceByKey = new Map<string, string>();
const townsByKey = new Map<string, { name: string; province: string }[]>();
for (const [p, info] of Object.entries(PROVINCES)) {
  provinceByKey.set(placeKey(p), p);
  for (const t of info.towns ?? []) {
    const k = placeKey(t);
    townsByKey.set(k, [...(townsByKey.get(k) ?? []), { name: t, province: p }]);
  }
}
for (const [k, p] of Object.entries(PROVINCE_ALIASES)) provinceByKey.set(k, p);
for (const [k, t] of Object.entries(TOWN_ALIASES)) {
  const target = townsByKey.get(placeKey(t));
  if (target && !townsByKey.has(k)) townsByKey.set(k, target);
}
const provinceKeys = [...provinceByKey.keys()];
const townKeys = [...townsByKey.keys()];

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

/** The built-in town a value names, or null. `province` picks between two towns with the same name. */
export function matchTown(value: unknown, province?: string | null): { name: string; province: string } | null {
  const s = expand(cleanPlace(value));
  if (!s) return null;
  // "SULANGAN, DUMANGAS, ILOILO" or "BAROTAC NUEVO," hold the town in one of their parts.
  const parts = s.includes(',') ? s.split(',').map((p) => p.trim()).filter(Boolean) : [s];
  for (const fuzzy of [false, true]) {
    for (const part of parts) {
      const key = placeKey(part);
      if (!key) continue;
      const k = townsByKey.has(key) ? key : fuzzy ? nearest(key, townKeys) : null;
      const list = k ? townsByKey.get(k) : undefined;
      if (!list?.length) continue;
      return list.find((t) => t.province === province) ?? list.find((t) => t.province === 'ILOILO') ?? list[0];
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
  const municipality = town?.name ?? (cleanPlace(raw.municipality) ? expand(cleanPlace(raw.municipality)).replace(/,\s*$/, '') : UNSPECIFIED);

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
  const provinceLabel = province ?? (cleanPlace(raw.province) && !parseRegion(raw.province) ? expand(cleanPlace(raw.province)) : UNSPECIFIED);
  const barangay = cleanBarangay(raw.barangay);
  return { barangay, municipality, province: provinceLabel, region };
}

/** How much a normalized part differs from what was typed: nothing, format only (spaces, case, commas), or spelling. */
export function changeKind(typed: unknown, normalized: string): 'none' | 'format' | 'spelling' {
  const raw = typed === null || typed === undefined ? '' : String(typed);
  // Letter case alone is not an encoding error: "Barotac Nuevo" is written correctly.
  if (raw.toUpperCase().replace(/\s+/g, ' ').trim() === normalized) return 'none';
  if (!raw.trim() && normalized === UNSPECIFIED) return 'none';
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
    const canon = barangayCanonicalizer(rows.map((r) => ({ barangay: cleanBarangay(r.label), municipality: '', count: r.count })));
    for (const r of rows) { const b = cleanBarangay(r.label); add(b === UNSPECIFIED ? b : canon(b, ''), r.count); }
  } else if (field === 'region') {
    const typed = rows.map((r) => parseRegion(r.label));
    const sizes = new Map<string, number>();
    rows.forEach((r, i) => { const t = typed[i]; if (t) sizes.set(t, (sizes.get(t) ?? 0) + r.count); });
    const preferred = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? WV;
    rows.forEach((r) => add(normalizeAddress({ region: r.label }, { preferredRegion: preferred }).region, r.count));
  } else if (field === 'province') {
    rows.forEach((r) => {
      const p = matchProvince(r.label) ?? matchTown(r.label)?.province;
      add(p ?? (parseRegion(r.label) || !cleanPlace(r.label) ? UNSPECIFIED : expand(cleanPlace(r.label))), r.count);
    });
  } else {
    rows.forEach((r) => add(normalizeAddress({ municipality: r.label }).municipality, r.count));
  }
  return [...out].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
