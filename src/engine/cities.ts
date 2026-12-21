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

interface IndexedCity {
  city: CityEntry;
  nameL: string;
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
    stateL,
    combinedL: `${nameL} ${stateL} ${countryL}`,
    isIndia: countryL === 'india',
  };
});

export function searchBuiltInCities(query: string, limit = 15): CityEntry[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];

  const rawTokens = trimmed.split(/[\s,]+/).filter(Boolean);
  if (rawTokens.length === 0) return [];

  const tokens = rawTokens.map((t, idx) =>
    idx > 0 && INDIA_STATE_ABBR[t] ? INDIA_STATE_ABBR[t] : t,
  );

  const scored: Array<{ city: CityEntry; score: number }> = [];
  for (let i = 0; i < INDEXED_CITIES.length; i++) {
    const entry = INDEXED_CITIES[i];
    let matchedAll = true;
    for (let t = 0; t < tokens.length; t++) {
      if (!entry.combinedL.includes(tokens[t])) {
        matchedAll = false;
        break;
      }
    }
    if (!matchedAll) continue;

    let score = 0;
    if (entry.nameL === trimmed) score += 120;
    else if (entry.nameL.startsWith(trimmed)) score += 75;
    else if (entry.nameL.includes(trimmed)) score += 45;
    else if (entry.nameL.startsWith(tokens[0])) score += 35;
    else if (tokens.every((t) => entry.nameL.includes(t))) score += 25;
    else if (entry.stateL.startsWith(tokens[0])) score += 12;
    else score += 5;

    if (entry.isIndia) score += 10;
    scored.push({ city: entry.city, score });
  }

  scored.sort((a, b) => b.score - a.score || a.city.name.localeCompare(b.city.name));
  return scored.slice(0, limit).map((s) => s.city);
}

