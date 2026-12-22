export interface CityEntry {
  name: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

declare const __CITIES_CSV__: string | undefined;

function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

export function parseCitiesCsv(csvText: string): CityEntry[] {
  if (!csvText) return [];
  const lines = csvText.split(/\r?\n/);
  const entries: CityEntry[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;
    if (i === 0 && raw.toLowerCase().startsWith('name,state,country')) continue;

    const cols = splitCsvLine(raw);
    if (cols.length < 6) continue;
    const [name, state, country, latStr, lngStr, timezone] = cols;
    const latitude = Number(latStr);
    const longitude = Number(lngStr);
    if (!name || !country || !timezone || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      continue;
    }
    entries.push({
      name,
      state,
      country,
      latitude,
      longitude,
      timezone,
    });
  }

  return entries;
}

function loadRawCitiesCsv(): string {
  if (typeof __CITIES_CSV__ === 'string' && __CITIES_CSV__.length > 0) {
    return __CITIES_CSV__;
  }

  // Node / tsx runtime fallback without static fs import so browser bundlers stay clean
  try {
    const proc = (globalThis as {
      process?: {
        cwd?: () => string;
        getBuiltinModule?: (id: string) => Record<string, unknown> | undefined;
      };
    }).process;
    const fsMod = proc?.getBuiltinModule?.('node:fs') as
      | { existsSync?: (p: string) => boolean; readFileSync?: (p: string, enc: string) => string }
      | undefined;
    const pathMod = proc?.getBuiltinModule?.('node:path') as
      | { resolve?: (...parts: string[]) => string }
      | undefined;
    if (fsMod?.existsSync && fsMod?.readFileSync && pathMod?.resolve && proc?.cwd) {
      const candidates = [
        pathMod.resolve(proc.cwd(), 'src/data/cities.csv'),
        pathMod.resolve(import.meta.dirname ?? proc.cwd(), '../data/cities.csv'),
      ];
      for (const candidate of candidates) {
        if (fsMod.existsSync(candidate)) {
          return fsMod.readFileSync(candidate, 'utf-8');
        }
      }
    }
  } catch {
    // Ignore when running outside Node
  }
  return '';
}

const FALLBACK_CORE_CITY: CityEntry = {
  name: 'New Delhi',
  state: 'Delhi',
  country: 'India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
};

const PARSED_CITIES = parseCitiesCsv(loadRawCitiesCsv());

export const CITIES: CityEntry[] = PARSED_CITIES.length > 0 ? PARSED_CITIES : [FALLBACK_CORE_CITY];

const INDIA_STATE_ABBR: Record<string, string> = {
  up: 'uttar pradesh',
  mp: 'madhya pradesh',
  mh: 'maharashtra',
  rj: 'rajasthan',
  gj: 'gujarat',
  tn: 'tamil nadu',
  kl: 'kerala',
  ka: 'karnataka',
  ap: 'andhra pradesh',
  ts: 'telangana',
  tg: 'telangana',
  wb: 'west bengal',
  br: 'bihar',
  jh: 'jharkhand',
  od: 'odisha',
  or: 'odisha',
  pb: 'punjab',
  hr: 'haryana',
  hp: 'himachal pradesh',
  uk: 'uttarakhand',
  ut: 'uttarakhand',
  jk: 'jammu and kashmir',
  ga: 'goa',
  as: 'assam',
  dl: 'delhi',
  cg: 'chhattisgarh',
  ct: 'chhattisgarh',
  sk: 'sikkim',
  tr: 'tripura',
  mn: 'manipur',
  ml: 'meghalaya',
  mz: 'mizoram',
  nl: 'nagaland',
  ar: 'arunachal pradesh',
  py: 'puducherry',
  ch: 'chandigarh',
  la: 'ladakh',
  ld: 'lakshadweep',
  an: 'andaman and nicobar islands',
};

const HISTORIC_CITY_ALIASES: Record<string, string> = {
  banaras: 'varanasi',
  benaras: 'varanasi',
  kashi: 'varanasi',
  calcutta: 'kolkata',
  bombay: 'mumbai',
  madras: 'chennai',
  bangalore: 'bengaluru',
  poona: 'pune',
  trivandrum: 'thiruvananthapuram',
  cochin: 'kochi',
  baroda: 'vadodara',
  cawnpore: 'kanpur',
  allahabad: 'prayagraj',
  gurgaon: 'gurugram',
  mysore: 'mysuru',
  mangalore: 'mangaluru',
  pondicherry: 'puducherry',
  vizag: 'visakhapatnam',
  gauhati: 'guwahati',
  simla: 'shimla',
  faizabad: 'ayodhya',
  nasik: 'nashik',
  trichur: 'thrissur',
  quilon: 'kollam',
  alleppey: 'alappuzha',
  calicut: 'kozhikode',
  bezwada: 'vijayawada',
  jubbulpore: 'jabalpur',
  cuddapah: 'kadapa',
  bellary: 'ballari',
  belgaum: 'belagavi',
  hubli: 'hubballi',
  gulbarga: 'kalaburagi',
  bijapur: 'vijayapura',
  banglore: 'bengaluru',
  benglore: 'bengaluru',
  bangaluru: 'bengaluru',
  hydrabad: 'hyderabad',
  hyderbad: 'hyderabad',
  ahemdabad: 'ahmedabad',
  ahmadabad: 'ahmedabad',
  luknow: 'lucknow',
  lakhnau: 'lucknow',
  kulkata: 'kolkata',
  chenai: 'chennai',
  puna: 'pune',
  prayag: 'prayagraj',
  patliputra: 'patna',
  indaur: 'indore',
  nagpore: 'nagpur',
};

function normalizeIndicLatin(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/ph/g, 'f')
    .replace(/v/g, 'w')
    .replace(/sh/g, 's')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/ch/g, 'c')
    .replace(/jh/g, 'j')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/bh/g, 'b')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/([a-z])\1+/g, '$1');
}

function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (la === 0) return lb;
  if (lb === 0) return la;

  let prevPrev = new Array<number>(lb + 1).fill(0);
  let prev = new Array<number>(lb + 1);
  let curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      let val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) {
        val = Math.min(val, prevPrev[j - 2] + 1);
      }
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prevPrev;
    prevPrev = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[lb];
}

export interface ParsedCoordinates {
  latitude: number;
  longitude: number;
}

export function parseCoordinateInput(raw: string): ParsedCoordinates | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const match = trimmed.match(
    /^\s*(-?\d+(?:\.\d+)?)\s*°?\s*([NSns])?\s*(?:[,;/]|\s)+\s*(-?\d+(?:\.\d+)?)\s*°?\s*([EWew])?\s*$/,
  );
  if (!match) return null;

  let lat = Number(match[1]);
  let lng = Number(match[3]);
  const ns = match[2]?.toUpperCase();
  const ew = match[4]?.toUpperCase();

  if (ns === 'S') lat = -Math.abs(lat);
  else if (ns === 'N') lat = Math.abs(lat);
  if (ew === 'W') lng = -Math.abs(lng);
  else if (ew === 'E') lng = Math.abs(lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -89.9 || lat > 89.9 || lng < -180 || lng > 180) return null;

  return {
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lng.toFixed(4)),
  };
}

export function findNearestBuiltInCity(lat: number, lng: number): CityEntry {
  let best = CITIES[0];
  let bestDist = Infinity;
  const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i < CITIES.length; i++) {
    const c = CITIES[i];
    const dLat = c.latitude - lat;
    const dLng = (c.longitude - lng) * cosLat;
    const d = dLat * dLat + dLng * dLng;
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

interface IndexedCity {
  city: CityEntry;
  nameL: string;
  namePhonetic: string;
  stateL: string;
  combinedL: string;
  isIndia: boolean;
}

const INDEXED_CITIES: IndexedCity[] = CITIES.map((city) => {
  const nameL = city.name.toLowerCase();
  const stateL = city.state.toLowerCase();
  const countryL = city.country.toLowerCase();
  return {
    city,
    nameL,
    namePhonetic: normalizeIndicLatin(nameL),
    stateL,
    combinedL: `${nameL} ${stateL} ${countryL}`,
    isIndia: countryL === 'india',
  };
});

export interface CitySearchResult {
  exact: CityEntry[];
  fuzzy: CityEntry[];
}

export function searchBuiltInCitiesDetailed(query: string, limit = 15): CitySearchResult {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return { exact: [], fuzzy: [] };

  const rawTokens = trimmed.split(/[\s,]+/).filter(Boolean);
  if (rawTokens.length === 0) return { exact: [], fuzzy: [] };

  const aliasTarget = HISTORIC_CITY_ALIASES[rawTokens[0]];
  const tokens = rawTokens.map((t, idx) =>
    idx > 0 && INDIA_STATE_ABBR[t] ? INDIA_STATE_ABBR[t] : t,
  );
  const queryText = aliasTarget && rawTokens.length === 1 ? aliasTarget : trimmed;
  const searchTokens = aliasTarget ? [aliasTarget, ...tokens.slice(1)] : tokens;

  const exactScored: Array<{ city: CityEntry; score: number }> = [];
  const exactSet = new Set<CityEntry>();

  for (let i = 0; i < INDEXED_CITIES.length; i++) {
    const entry = INDEXED_CITIES[i];
    let matchedAll = true;
    for (let t = 0; t < searchTokens.length; t++) {
      if (!entry.combinedL.includes(searchTokens[t])) {
        matchedAll = false;
        break;
      }
    }
    if (!matchedAll) continue;

    let score = 0;
    if (entry.nameL === queryText) score += 120;
    else if (entry.nameL.startsWith(queryText)) score += 75;
    else if (entry.nameL.includes(queryText)) score += 45;
    else if (entry.nameL.startsWith(searchTokens[0])) score += 35;
    else if (searchTokens.every((t) => entry.nameL.includes(t))) score += 25;
    else if (entry.stateL.startsWith(searchTokens[0])) score += 12;
    else score += 5;

    if (entry.isIndia) score += 10;
    exactScored.push({ city: entry.city, score });
    exactSet.add(entry.city);
  }

  exactScored.sort((a, b) => b.score - a.score || a.city.name.localeCompare(b.city.name));
  const exact = exactScored.slice(0, limit).map((s) => s.city);

  const fuzzy: CityEntry[] = [];
  const primaryToken = searchTokens[0];
  const primaryPhonetic = normalizeIndicLatin(primaryToken);

  if (exact.length < 5 && primaryToken.length >= 3) {
    const maxDist = primaryToken.length <= 4 ? 1 : primaryToken.length <= 7 ? 2 : 3;
    const stateFilter = searchTokens.length > 1 ? searchTokens.slice(1) : [];
    const fuzzyScored: Array<{ city: CityEntry; score: number }> = [];

    for (let i = 0; i < INDEXED_CITIES.length; i++) {
      const entry = INDEXED_CITIES[i];
      if (exactSet.has(entry.city)) continue;
      if (stateFilter.length > 0 && !stateFilter.every((st) => entry.combinedL.includes(st))) {
        continue;
      }

      let score = -1;
      if (entry.namePhonetic === primaryPhonetic) {
        score = 95;
      } else if (primaryPhonetic.length >= 3 && entry.namePhonetic.startsWith(primaryPhonetic)) {
        score = 72;
      } else {
        const dRaw = boundedEditDistance(primaryToken, entry.nameL, maxDist);
        const dPhon = boundedEditDistance(primaryPhonetic, entry.namePhonetic, maxDist);
        const bestDist = Math.min(dRaw, dPhon);
        if (bestDist <= maxDist) {
          score = 60 - bestDist * 16 + (entry.nameL[0] === primaryToken[0] ? 6 : 0);
        }
      }

      if (score >= 0) {
        if (entry.isIndia) score += 8;
        fuzzyScored.push({ city: entry.city, score });
      }
    }

    fuzzyScored.sort((a, b) => b.score - a.score || a.city.name.localeCompare(b.city.name));
    const remaining = Math.max(0, limit - exact.length);
    for (let i = 0; i < Math.min(fuzzyScored.length, remaining); i++) {
      fuzzy.push(fuzzyScored[i].city);
    }
  }

  return { exact, fuzzy };
}

export function searchBuiltInCities(query: string, limit = 15): CityEntry[] {
  const { exact, fuzzy } = searchBuiltInCitiesDetailed(query, limit);
  return [...exact, ...fuzzy].slice(0, limit);
}

