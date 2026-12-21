import type { IncomingMessage, ServerResponse } from 'node:http';

const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const MAX_BODY_BYTES = 1024 * 1024;

type ApiRequest = IncomingMessage & {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
};

const RATE_BUCKETS = new Map<string, number[]>();

function isRateLimited(ip: string, maxReq: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (RATE_BUCKETS.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxReq) {
    RATE_BUCKETS.set(ip, recent);
    return true;
  }
  recent.push(now);
  RATE_BUCKETS.set(ip, recent);
  return false;
}

function getClientIp(req: ApiRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function setCorsAndSecurityHeaders(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(body);
}

async function readJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object') {
      return req.body as Record<string, unknown>;
    }
    if (typeof req.body === 'string') {
      try {
        const parsed = JSON.parse(req.body);
        return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
      } catch {
        return {};
      }
    }
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > MAX_BODY_BYTES) {
        settled = true;
        resolve({});
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });

    req.on('error', () => {
      if (!settled) {
        settled = true;
        resolve({});
      }
    });
  });
}

function getMapsApiKey(): string {
  return (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
}

function formatPlaceDisplayLabel(
  displayName: string | undefined,
  formattedAddress: string | undefined,
): string {
  const dn = (displayName || '').trim();
  const fa = (formattedAddress || '').trim();
  if (dn && fa) {
    const dnLower = dn.toLowerCase();
    const faLower = fa.toLowerCase();
    if (faLower.startsWith(dnLower) || faLower.includes(dnLower)) {
      return fa.slice(0, 160);
    }
    return `${dn}, ${fa}`.slice(0, 160);
  }
  return (fa || dn).slice(0, 160);
}

function extractReadablePlaceName(
  formattedAddress: string | undefined,
  components: Array<{ longText?: string; long_name?: string; types?: string[] }> | undefined,
): string {
  if (Array.isArray(components) && components.length > 0) {
    const getComp = (t: string) => {
      const found = components.find((c) => Array.isArray(c.types) && c.types.includes(t));
      return found?.longText || found?.long_name || '';
    };
    const city =
      getComp('locality') ||
      getComp('administrative_area_level_2') ||
      getComp('sublocality_level_1') ||
      getComp('postal_town');
    const state = getComp('administrative_area_level_1');
    const country = getComp('country');
    const parts = [city, state, country].filter(Boolean);
    if (parts.length >= 2) {
      return parts.join(', ');
    }
  }
  return formattedAddress || '';
}

async function fetchGoogleTimezone(
  lat: number,
  lng: number,
  timestampSec: number,
  apiKey: string,
): Promise<{
  quotaExceeded?: boolean;
  timeZoneId?: string;
  timeZoneName?: string;
  rawOffset?: number;
  dstOffset?: number;
}> {
  const tzUrl = new URL('https://maps.googleapis.com/maps/api/timezone/json');
  tzUrl.searchParams.set('location', `${lat},${lng}`);
  tzUrl.searchParams.set('timestamp', String(timestampSec));
  tzUrl.searchParams.set('key', apiKey);
  tzUrl.searchParams.set('solution_id', GMP_ATTRIBUTION_ID);

  const response = await fetch(tzUrl.toString(), {
    method: 'GET',
    headers: {
      'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
    },
  });

  if (response.status === 429) {
    return { quotaExceeded: true };
  }

  const data = (await response.json().catch(() => null)) as {
    status?: string;
    timeZoneId?: string;
    timeZoneName?: string;
    rawOffset?: number;
    dstOffset?: number;
    error?: { status?: string };
  } | null;

  if (data?.status === 'OVER_QUERY_LIMIT' || data?.error?.status === 'RESOURCE_EXHAUSTED') {
    return { quotaExceeded: true };
  }

  if (response.ok && data?.status === 'OK' && data.timeZoneId) {
    return {
      timeZoneId: data.timeZoneId,
      timeZoneName: data.timeZoneName,
      rawOffset: data.rawOffset,
      dstOffset: data.dstOffset,
    };
  }
  return {};
}

async function fetchGoogleReverseGeocode(
  lat: number,
  lng: number,
  lang: string,
  apiKey: string,
): Promise<{ quotaExceeded?: boolean; placeName?: string; formattedAddress?: string }> {
  const v4Url = new URL('https://geocode.googleapis.com/v4/geocode/location');
  v4Url.searchParams.set('location.latitude', String(lat));
  v4Url.searchParams.set('location.longitude', String(lng));
  v4Url.searchParams.set('languageCode', lang);

  try {
    const v4Res = await fetch(v4Url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.addressComponents',
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
    });

    if (v4Res.status === 429) {
      return { quotaExceeded: true };
    }

    const v4Data = (await v4Res.json().catch(() => null)) as {
      results?: Array<{
        formattedAddress?: string;
        addressComponents?: Array<{ longText?: string; types?: string[] }>;
      }>;
      error?: { status?: string };
    } | null;

    if (v4Data?.error?.status === 'RESOURCE_EXHAUSTED') {
      return { quotaExceeded: true };
    }

    if (v4Res.ok && Array.isArray(v4Data?.results) && v4Data.results.length > 0) {
      const first = v4Data.results[0];
      const placeName = extractReadablePlaceName(first.formattedAddress, first.addressComponents);
      if (placeName) {
        return { placeName, formattedAddress: first.formattedAddress };
      }
    }
  } catch {
    // Fall through to standard Geocoding REST endpoint
  }

  const legacyRestUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  legacyRestUrl.searchParams.set('latlng', `${lat},${lng}`);
  legacyRestUrl.searchParams.set('language', lang);
  legacyRestUrl.searchParams.set('key', apiKey);
  legacyRestUrl.searchParams.set('solution_id', GMP_ATTRIBUTION_ID);

  const restRes = await fetch(legacyRestUrl.toString(), {
    method: 'GET',
    headers: {
      'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
    },
  });

  if (restRes.status === 429) {
    return { quotaExceeded: true };
  }

  const restData = (await restRes.json().catch(() => null)) as {
    status?: string;
    results?: Array<{
      formatted_address?: string;
      address_components?: Array<{ long_name?: string; types?: string[] }>;
    }>;
  } | null;

  if (restData?.status === 'OVER_QUERY_LIMIT') {
    return { quotaExceeded: true };
  }

  if (restRes.ok && restData?.status === 'OK' && Array.isArray(restData.results) && restData.results.length > 0) {
    const first = restData.results[0];
    const placeName = extractReadablePlaceName(first.formatted_address, first.address_components);
    if (placeName) {
      return { placeName, formattedAddress: first.formatted_address };
    }
  }

  return {};
}

async function handleAutocomplete(req: ApiRequest, res: ServerResponse): Promise<void> {
  const body = await readJsonBody(req);
  const rawInput = typeof body.input === 'string' ? body.input.trim().slice(0, 200) : '';
  if (rawInput.length < 1) {
    sendJson(res, 200, { suggestions: [] });
    return;
  }
  const lang = body.languageCode === 'hi' ? 'hi' : 'en';
  const sessionToken =
    typeof body.sessionToken === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(body.sessionToken)
      ? body.sessionToken
      : undefined;

  const mapsKey = getMapsApiKey();
  if (!mapsKey) {
    sendJson(res, 503, {
      error: 'MAPS_KEY_MISSING',
      suggestions: [],
      message: 'Google Maps API key is not configured on this server.',
    });
    return;
  }

  try {
    const bodyPayload: Record<string, unknown> = {
      input: rawInput,
      languageCode: lang,
      regionCode: 'in',
    };
    if (sessionToken) {
      bodyPayload.sessionToken = sessionToken;
    }

    const apiRes = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': mapsKey,
        'X-Goog-FieldMask':
          'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.types',
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
      body: JSON.stringify(bodyPayload),
    });

    const data = (await apiRes.json().catch(() => null)) as {
      suggestions?: Array<{
        placePrediction?: {
          placeId?: string;
          text?: { text?: string };
          structuredFormat?: {
            mainText?: { text?: string };
            secondaryText?: { text?: string };
          };
          types?: string[];
        };
      }>;
      error?: { status?: string; message?: string };
    } | null;

    if (apiRes.status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED') {
      sendJson(res, 429, { error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    if (!apiRes.ok) {
      sendJson(res, apiRes.status, {
        error: data?.error?.status || 'PLACES_AUTOCOMPLETE_ERROR',
        message: data?.error?.message || 'Unable to query Google Places Autocomplete.',
      });
      return;
    }

    const suggestions = (data?.suggestions ?? [])
      .map((s) => s.placePrediction)
      .filter((p): p is NonNullable<typeof p> => Boolean(p && p.placeId))
      .map((p) => {
        const fullText = p.text?.text || '';
        const mainText = p.structuredFormat?.mainText?.text || fullText;
        const secondaryText = p.structuredFormat?.secondaryText?.text || '';
        return {
          placeId: p.placeId!,
          mainText,
          secondaryText,
          fullText: fullText || [mainText, secondaryText].filter(Boolean).join(', '),
          types: Array.isArray(p.types) ? p.types : [],
        };
      });

    sendJson(res, 200, { suggestions, source: 'google_places_new' });
  } catch (error) {
    console.error('POST /api/location/autocomplete error:', error);
    sendJson(res, 502, { error: 'PLACES_AUTOCOMPLETE_FAILED' });
  }
}

async function handlePlaceDetails(searchParams: URLSearchParams, res: ServerResponse): Promise<void> {
  const placeId = (searchParams.get('placeId') || '').trim();
  if (!/^[a-zA-Z0-9_+=.-]{3,240}$/.test(placeId) || placeId.includes('..')) {
    sendJson(res, 400, { error: 'Valid Google Place ID is required.' });
    return;
  }
  const lang = searchParams.get('languageCode') === 'hi' ? 'hi' : 'en';
  const rawToken = searchParams.get('sessionToken') || '';
  const sessionToken = /^[a-zA-Z0-9_-]{8,128}$/.test(rawToken) ? rawToken : undefined;

  const mapsKey = getMapsApiKey();
  if (!mapsKey) {
    sendJson(res, 503, {
      error: 'MAPS_KEY_MISSING',
      message: 'Google Maps API key is not configured on this server.',
    });
    return;
  }

  try {
    const url = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
    url.searchParams.set('languageCode', lang);
    url.searchParams.set('regionCode', 'in');
    if (sessionToken) {
      url.searchParams.set('sessionToken', sessionToken);
    }

    const apiRes = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': mapsKey,
        'X-Goog-FieldMask': 'id,displayName,formattedAddress,location',
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
    });

    const data = (await apiRes.json().catch(() => null)) as {
      id?: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude?: number; longitude?: number };
      error?: { status?: string; message?: string };
    } | null;

    if (apiRes.status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED') {
      sendJson(res, 429, { error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    if (!apiRes.ok) {
      sendJson(res, apiRes.status, {
        error: data?.error?.status || 'PLACE_DETAILS_ERROR',
        message: data?.error?.message || 'Unable to fetch place details.',
      });
      return;
    }

    const lat = Number(data?.location?.latitude);
    const lng = Number(data?.location?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      sendJson(res, 404, { error: 'Selected place did not include geographic coordinates.' });
      return;
    }

    const latitude = Number(lat.toFixed(4));
    const longitude = Number(lng.toFixed(4));
    const tz = await fetchGoogleTimezone(latitude, longitude, Math.floor(Date.now() / 1000), mapsKey);
    if (tz.quotaExceeded) {
      sendJson(res, 429, { error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    const placeName = formatPlaceDisplayLabel(data?.displayName?.text, data?.formattedAddress);
    sendJson(res, 200, {
      placeId: data?.id || placeId,
      placeName: placeName || `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`,
      displayName: data?.displayName?.text || '',
      formattedAddress: data?.formattedAddress || '',
      latitude,
      longitude,
      timezone: tz.timeZoneId ?? null,
    });
  } catch (error) {
    console.error('GET /api/location/place error:', error);
    sendJson(res, 502, { error: 'PLACE_DETAILS_FAILED' });
  }
}

async function handleTextSearch(req: ApiRequest, res: ServerResponse): Promise<void> {
  const body = await readJsonBody(req);
  const rawQuery = typeof body.query === 'string' ? body.query.trim().slice(0, 200) : '';
  if (rawQuery.length < 2) {
    sendJson(res, 200, { places: [] });
    return;
  }
  const lang = body.languageCode === 'hi' ? 'hi' : 'en';
  const mapsKey = getMapsApiKey();
  if (!mapsKey) {
    sendJson(res, 503, {
      error: 'MAPS_KEY_MISSING',
      places: [],
      message: 'Google Maps API key is not configured on this server.',
    });
    return;
  }

  const coordMatch = rawQuery.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (coordMatch) {
    const lat = Number(coordMatch[1]);
    const lng = Number(coordMatch[2]);
    if (Number.isFinite(lat) && lat >= -89.9 && lat <= 89.9 && Number.isFinite(lng) && lng >= -180 && lng <= 180) {
      try {
        const [geo, tz] = await Promise.all([
          fetchGoogleReverseGeocode(lat, lng, lang, mapsKey),
          fetchGoogleTimezone(lat, lng, Math.floor(Date.now() / 1000), mapsKey),
        ]);
        if (geo.quotaExceeded || tz.quotaExceeded) {
          sendJson(res, 429, { error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
          return;
        }
        const roundedLat = Number(lat.toFixed(4));
        const roundedLng = Number(lng.toFixed(4));
        const label = (geo.formattedAddress || geo.placeName || `Coordinates (${roundedLat}°, ${roundedLng}°)`).slice(0, 160);
        sendJson(res, 200, {
          places: [
            {
              placeId: `coords:${roundedLat},${roundedLng}`,
              mainText: geo.placeName || `${roundedLat}°, ${roundedLng}°`,
              secondaryText: geo.formattedAddress || '',
              fullText: label,
              latitude: roundedLat,
              longitude: roundedLng,
              timezone: tz.timeZoneId ?? null,
            },
          ],
          source: 'google_coordinates',
        });
        return;
      } catch (error) {
        console.error('POST /api/location/search coords error:', error);
      }
    }
  }

  try {
    const textRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': mapsKey,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location',
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
      body: JSON.stringify({
        textQuery: rawQuery,
        languageCode: lang,
        regionCode: 'in',
        pageSize: 8,
      }),
    });

    const textData = (await textRes.json().catch(() => null)) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
      }>;
      error?: { status?: string; message?: string };
    } | null;

    if (textRes.status === 429 || textData?.error?.status === 'RESOURCE_EXHAUSTED') {
      sendJson(res, 429, { error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    if (textRes.ok && Array.isArray(textData?.places) && textData.places.length > 0) {
      const places = textData.places
        .filter((p) => Number.isFinite(p.location?.latitude) && Number.isFinite(p.location?.longitude))
        .map((p) => {
          const lat = Number(Number(p.location!.latitude).toFixed(4));
          const lng = Number(Number(p.location!.longitude).toFixed(4));
          const mainText = p.displayName?.text || p.formattedAddress || rawQuery;
          const secondaryText = p.formattedAddress && p.formattedAddress !== mainText ? p.formattedAddress : '';
          return {
            placeId: p.id || `${lat},${lng}`,
            mainText,
            secondaryText,
            fullText: formatPlaceDisplayLabel(p.displayName?.text, p.formattedAddress),
            latitude: lat,
            longitude: lng,
          };
        });
      sendJson(res, 200, { places, source: 'google_places_text' });
      return;
    }

    const geoUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    geoUrl.searchParams.set('address', rawQuery);
    geoUrl.searchParams.set('language', lang);
    geoUrl.searchParams.set('region', 'in');
    geoUrl.searchParams.set('key', mapsKey);
    geoUrl.searchParams.set('solution_id', GMP_ATTRIBUTION_ID);

    const geoRes = await fetch(geoUrl.toString(), {
      method: 'GET',
      headers: {
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
    });

    if (geoRes.status === 429) {
      sendJson(res, 429, { error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    const geoData = (await geoRes.json().catch(() => null)) as {
      status?: string;
      results?: Array<{
        place_id?: string;
        formatted_address?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
      }>;
    } | null;

    if (geoData?.status === 'OVER_QUERY_LIMIT') {
      sendJson(res, 429, { error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    const geoPlaces = (geoData?.results ?? [])
      .filter((r) => Number.isFinite(r.geometry?.location?.lat) && Number.isFinite(r.geometry?.location?.lng))
      .slice(0, 8)
      .map((r) => {
        const lat = Number(Number(r.geometry!.location!.lat).toFixed(4));
        const lng = Number(Number(r.geometry!.location!.lng).toFixed(4));
        const addr = (r.formatted_address || rawQuery).slice(0, 160);
        const commaIdx = addr.indexOf(',');
        const mainText = commaIdx > 0 ? addr.slice(0, commaIdx) : addr;
        const secondaryText = commaIdx > 0 ? addr.slice(commaIdx + 1).trim() : '';
        return {
          placeId: r.place_id || `${lat},${lng}`,
          mainText,
          secondaryText,
          fullText: addr,
          latitude: lat,
          longitude: lng,
        };
      });

    sendJson(res, 200, { places: geoPlaces, source: 'google_geocoding' });
  } catch (error) {
    console.error('POST /api/location/search error:', error);
    sendJson(res, 502, { error: 'TEXT_SEARCH_FAILED' });
  }
}

async function handleTimezone(searchParams: URLSearchParams, res: ServerResponse): Promise<void> {
  const lat = Number(searchParams.get('lat'));
  const lng = Number(searchParams.get('lng'));
  if (!Number.isFinite(lat) || lat < -89.9 || lat > 89.9 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    sendJson(res, 400, { error: 'Valid latitude and longitude are required.' });
    return;
  }
  const rawTs = Number(searchParams.get('timestamp'));
  const timestampSec = Number.isFinite(rawTs) ? Math.floor(rawTs) : Math.floor(Date.now() / 1000);
  const mapsKey = getMapsApiKey();

  if (!mapsKey) {
    sendJson(res, 200, { timeZoneId: null, source: 'fallback' });
    return;
  }

  try {
    const tz = await fetchGoogleTimezone(lat, lng, timestampSec, mapsKey);
    if (tz.quotaExceeded) {
      sendJson(res, 429, { error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }
    sendJson(res, 200, {
      timeZoneId: tz.timeZoneId ?? null,
      timeZoneName: tz.timeZoneName ?? null,
      rawOffset: tz.rawOffset ?? null,
      dstOffset: tz.dstOffset ?? null,
      source: tz.timeZoneId ? 'google_timezone' : 'fallback',
    });
  } catch (error) {
    console.error('GET /api/location/timezone error:', error);
    sendJson(res, 200, { timeZoneId: null, source: 'fallback' });
  }
}

async function handleReverseGeocode(searchParams: URLSearchParams, res: ServerResponse): Promise<void> {
  const lat = Number(searchParams.get('lat'));
  const lng = Number(searchParams.get('lng'));
  if (!Number.isFinite(lat) || lat < -89.9 || lat > 89.9 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    sendJson(res, 400, { error: 'Valid latitude and longitude are required.' });
    return;
  }
  const lang = searchParams.get('language') === 'hi' ? 'hi' : 'en';
  const mapsKey = getMapsApiKey();

  if (!mapsKey) {
    sendJson(res, 200, {
      placeName: `GPS (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
      latitude: lat,
      longitude: lng,
      timezone: null,
      source: 'fallback',
    });
    return;
  }

  try {
    const [geo, tz] = await Promise.all([
      fetchGoogleReverseGeocode(lat, lng, lang, mapsKey),
      fetchGoogleTimezone(lat, lng, Math.floor(Date.now() / 1000), mapsKey),
    ]);

    if (geo.quotaExceeded || tz.quotaExceeded) {
      sendJson(res, 429, {
        error: 'RESOURCE_EXHAUSTED',
        quotaExceeded: true,
        placeName: geo.placeName || `GPS (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
        timezone: tz.timeZoneId ?? null,
      });
      return;
    }

    sendJson(res, 200, {
      placeName: geo.placeName || `GPS (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
      formattedAddress: geo.formattedAddress ?? null,
      latitude: lat,
      longitude: lng,
      timezone: tz.timeZoneId ?? null,
      source: geo.placeName ? 'google_geocoding' : 'fallback',
    });
  } catch (error) {
    console.error('GET /api/location/reverse error:', error);
    sendJson(res, 200, {
      placeName: `GPS (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
      latitude: lat,
      longitude: lng,
      timezone: null,
      source: 'fallback',
    });
  }
}

async function handleExplainPredictions(req: ApiRequest, res: ServerResponse): Promise<void> {
  const body = await readJsonBody(req);
  const rulesSummary = body.rulesSummary;
  if (!Array.isArray(rulesSummary) || rulesSummary.length === 0) {
    sendJson(res, 400, { error: 'Deterministic rules summary is required for explanation.' });
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    sendJson(res, 503, {
      error: 'AI explainer key is not configured on the server. Deterministic classical rule outputs remain fully available.',
    });
    return;
  }

  try {
    const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const targetLang = body.language === 'hi' ? 'Hindi (Devanagari script)' : 'clear, calm English';
    const safeRules = rulesSummary.slice(0, 12).map((r) => {
      const rec = r && typeof r === 'object' ? (r as Record<string, unknown>) : {};
      return {
        ruleId: String(rec.ruleId ?? '').slice(0, 30),
        category: String(rec.category ?? '').slice(0, 50),
        title: String(rec.title ?? '').slice(0, 140),
        conditions: String(rec.conditionsSummary ?? '').slice(0, 260),
        exceptions: String(rec.exceptionsChecked ?? '').slice(0, 200),
        interpretation: String(rec.interpretationEn ?? '').slice(0, 420),
      };
    });

    const prompt = [
      `Chart Subject: ${String(body.nativeName || 'Native').slice(0, 80)}`,
      `Calculated Header: ${String(body.chartHeader || '').slice(0, 260)}`,
      `Deterministic Classical Rules Triggered:`,
      JSON.stringify(safeRules, null, 2),
      `Task: Synthesize ONLY the deterministic rules above into a concise, well-structured plain-language overview in ${targetLang} (around 220-300 words).`,
    ].join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an editorial explainer for GrahaGanita, a Vedic and KP astrology workstation. Strictly summarize and clarify ONLY the provided deterministic rule findings without inventing any new planetary placements, degrees, dates, or medical/financial guarantees. Explicitly note in one brief concluding sentence that these reflect traditional astrological rules rather than scientifically validated forecasts.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
    });

    sendJson(res, 200, {
      explanation: response.text ?? '',
      model: 'gemini-4-hydrogen',
      disclaimer:
        'AI-assisted plain-language synthesis of GrahaGanita’s deterministic classical rules. Traditional astrological interpretations are distinct from scientifically validated forecasts.',
    });
  } catch (error: unknown) {
    console.error('POST /api/predictions/explain error:', error);
    const msg = error instanceof Error ? error.message : 'Unable to generate plain-language summary.';
    sendJson(res, 502, { error: msg });
  }
}

export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
  setCorsAndSecurityHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip, 120, 60_000)) {
    sendJson(res, 429, { error: 'Too many requests. Please pause briefly and try again.' });
    return;
  }

  const parsedUrl = new URL(req.url || '/api/health', 'https://localhost');
  const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET' && (pathname === '/api/health' || pathname === '/api' || pathname === '/api/index')) {
    sendJson(res, 200, {
      ok: true,
      service: 'grahaganita',
      authBridge: true,
      mapsConfigured: Boolean(getMapsApiKey()),
    });
    return;
  }

  if (method === 'POST' && pathname === '/api/location/autocomplete') {
    await handleAutocomplete(req, res);
    return;
  }

  if (method === 'GET' && pathname === '/api/location/place') {
    await handlePlaceDetails(parsedUrl.searchParams, res);
    return;
  }

  if (method === 'POST' && pathname === '/api/location/search') {
    await handleTextSearch(req, res);
    return;
  }

  if (method === 'GET' && pathname === '/api/location/timezone') {
    await handleTimezone(parsedUrl.searchParams, res);
    return;
  }

  if (method === 'GET' && pathname === '/api/location/reverse') {
    await handleReverseGeocode(parsedUrl.searchParams, res);
    return;
  }

  if (method === 'POST' && pathname === '/api/predictions/explain') {
    if (isRateLimited(`ai:${ip}`, 20, 60_000)) {
      sendJson(res, 429, { error: 'Too many AI explanation requests. Please wait a minute.' });
      return;
    }
    await handleExplainPredictions(req, res);
    return;
  }

  sendJson(res, 404, { error: `API route not found: ${method} ${pathname}` });
}
