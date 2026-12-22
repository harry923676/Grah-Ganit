import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { ArrowRight, Compass, Loader2, LocateFixed, MapPin, Search } from 'lucide-react';
import {
  CITIES,
  findNearestBuiltInCity,
  parseCoordinateInput,
  searchBuiltInCitiesDetailed,
  type CityEntry,
} from '../engine/cities.ts';
import type { LanguageCode } from '../engine/types.ts';
import { apiUrl } from '../lib/platform.ts';
import { LiquidButton } from './ui/button.tsx';

export interface ResolvedLocation {
  placeName: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

interface UnifiedSuggestion {
  id: string;
  source: 'sdk' | 'proxy' | 'text';
  mainText: string;
  secondaryText: string;
  fullText: string;
  sdkSuggestion?: google.maps.places.AutocompleteSuggestion;
  latitude?: number;
  longitude?: number;
  timezone?: string | null;
}

interface LiveLocationInputProps {
  value: string;
  onSelect: (loc: ResolvedLocation) => void;
  language?: LanguageCode;
  placeholder?: string;
  compact?: boolean;
  label?: string;
}

function createUuidToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `gg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('Quota') ||
    msg.includes('429')
  );
}

function dispatchQuotaEvent() {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
}

function findNearestCityTimezone(lat: number, lng: number): string {
  return findNearestBuiltInCity(lat, lng).timezone;
}

function formatResolvedPlaceLabel(
  displayName?: string | null,
  formattedAddress?: string | null,
  fallbackText?: string | null,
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
  return (fa || dn || fallbackText || '').trim().slice(0, 160);
}

async function resolveTimezoneForCoords(lat: number, lng: number, allowRemote = true): Promise<string> {
  if (!allowRemote) {
    return findNearestCityTimezone(lat, lng);
  }
  try {
    const res = await fetch(
      apiUrl(`/api/location/timezone?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),
    );
    if (res.status === 429) {
      dispatchQuotaEvent();
      return findNearestCityTimezone(lat, lng);
    }
    const data = await res.json();
    if (data?.quotaExceeded || data?.error === 'RESOURCE_EXHAUSTED') {
      dispatchQuotaEvent();
      return findNearestCityTimezone(lat, lng);
    }
    if (res.ok && typeof data?.timeZoneId === 'string' && data.timeZoneId.length > 0) {
      return data.timeZoneId;
    }
  } catch {
    // Fall back to nearest gazetteer timezone silently
  }
  return findNearestCityTimezone(lat, lng);
}

export const MapsProviderContext = React.createContext<boolean>(false);

const PlacesLibraryBridge: React.FC<{
  onLib: (lib: google.maps.PlacesLibrary | null) => void;
}> = ({ onLib }) => {
  const lib = useMapsLibrary('places');
  useEffect(() => {
    onLib(lib);
  }, [lib, onLib]);
  return null;
};

export const LiveLocationInput: React.FC<LiveLocationInputProps> = ({
  value,
  onSelect,
  language = 'en',
  placeholder,
  compact = false,
  label,
}) => {
  const hasMapsProvider = React.useContext(MapsProviderContext);
  const [placesLib, setPlacesLib] = useState<google.maps.PlacesLibrary | null>(null);

  const [queryText, setQueryText] = useState('');
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<UnifiedSuggestion[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [isSearching, setIsSearching] = useState(false);
  const [isResolvingPlace, setIsResolvingPlace] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [coordMode, setCoordMode] = useState(false);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [coordValidationError, setCoordValidationError] = useState<string | null>(null);

  const sdkSessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const proxySessionTokenRef = useRef<string | null>(null);
  const serverMapsEnabledRef = useRef(true);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmed = queryText.trim();
  const langCode = language === 'hi' ? 'hi' : 'en';
  const isHi = language === 'hi';

  const parsedCoords = useMemo(() => parseCoordinateInput(trimmed), [trimmed]);
  const nearestToParsed = useMemo(
    () => (parsedCoords ? findNearestBuiltInCity(parsedCoords.latitude, parsedCoords.longitude) : null),
    [parsedCoords],
  );

  const { exact: exactCities, fuzzy: fuzzyCities } = useMemo(
    () => (parsedCoords ? { exact: [], fuzzy: [] } : searchBuiltInCitiesDetailed(trimmed, 15)),
    [parsedCoords, trimmed],
  );

  const resetSession = useCallback(() => {
    sdkSessionTokenRef.current = null;
    proxySessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const fetchProxyAutocomplete = useCallback(
    async (inputStr: string, lang: 'en' | 'hi'): Promise<UnifiedSuggestion[]> => {
      if (!serverMapsEnabledRef.current) {
        return [];
      }
      if (!proxySessionTokenRef.current) {
        proxySessionTokenRef.current = createUuidToken();
      }
      const res = await fetch(apiUrl('/api/location/autocomplete'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: inputStr,
          languageCode: lang,
          sessionToken: proxySessionTokenRef.current,
        }),
      });
      const data = await res.json().catch(() => null);
      if (data?.mapsConfigured === false || data?.source === 'offline_csv') {
        serverMapsEnabledRef.current = false;
        return [];
      }
      if (res.status === 429 || data?.quotaExceeded || data?.error === 'RESOURCE_EXHAUSTED') {
        dispatchQuotaEvent();
        const qErr = new Error('RESOURCE_EXHAUSTED');
        (qErr as Error & { status?: number }).status = 429;
        throw qErr;
      }
      if (!res.ok) {
        return [];
      }
      const list = Array.isArray(data?.suggestions) ? data.suggestions : [];
      return list.map(
        (item: {
          placeId: string;
          mainText?: string;
          secondaryText?: string;
          fullText?: string;
        }) => ({
          id: item.placeId,
          source: 'proxy' as const,
          mainText: item.mainText || item.fullText || inputStr,
          secondaryText: item.secondaryText || '',
          fullText: item.fullText || [item.mainText, item.secondaryText].filter(Boolean).join(', '),
        }),
      );
    },
    [],
  );

  // Debounced Places API (New) Autocomplete when Maps is active; silently skips network when unconfigured
  useEffect(() => {
    if (trimmed.length < 2 || parsedCoords) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setActiveIndex(-1);
      setIsSearching(false);
      return;
    }

    if (!placesLib && !serverMapsEnabledRef.current) {
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setActiveIndex(-1);
      setIsSearching(false);
      return;
    }

    const requestKey = `${trimmed}::${langCode}::${placesLib ? 'sdk' : 'proxy'}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(async () => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;
      setIsSearching(true);

      try {
        let nextSuggestions: UnifiedSuggestion[] = [];

        if (placesLib) {
          try {
            const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
            if (!sdkSessionTokenRef.current) {
              sdkSessionTokenRef.current = new AutocompleteSessionToken();
            }

            const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
              input: trimmed,
              sessionToken: sdkSessionTokenRef.current,
              language: langCode,
              region: 'in',
            });

            nextSuggestions = (res.suggestions ?? [])
              .map((s): UnifiedSuggestion | null => {
                const pred = s.placePrediction;
                if (!pred) return null;
                const fullText = pred.text.toString();
                const mainText = pred.mainText?.text || fullText;
                const secondaryText = pred.secondaryText?.text || '';
                return {
                  id: pred.placeId || fullText,
                  source: 'sdk',
                  mainText,
                  secondaryText,
                  fullText,
                  sdkSuggestion: s,
                };
              })
              .filter((x): x is UnifiedSuggestion => x !== null);
          } catch (sdkErr) {
            if (isQuotaError(sdkErr)) {
              dispatchQuotaEvent();
              nextSuggestions = [];
            } else {
              nextSuggestions = await fetchProxyAutocomplete(trimmed, langCode);
            }
          }
        } else {
          nextSuggestions = await fetchProxyAutocomplete(trimmed, langCode);
        }

        if (cancelled) return;
        completed = true;
        setSuggestions(nextSuggestions);
        setActiveIndex(-1);
        setIsSearching(false);
      } catch (err: unknown) {
        if (cancelled) return;
        completed = true;
        if (isQuotaError(err)) {
          dispatchQuotaEvent();
        }
        setSuggestions([]);
        setActiveIndex(-1);
        setIsSearching(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsSearching(false);
      }
    };
  }, [placesLib, trimmed, parsedCoords, langCode, fetchProxyAutocomplete]);

  const handleSelectCity = useCallback(
    (c: CityEntry) => {
      const labelText = `${c.name}, ${c.state}, ${c.country}`;
      onSelect({
        placeName: labelText,
        latitude: c.latitude,
        longitude: c.longitude,
        timezone: c.timezone,
      });
      setQueryText('');
      setSuggestions([]);
      setOpen(false);
      setCoordMode(false);
      setCoordValidationError(null);
      setGpsError(null);
      resetSession();
      setStatusMessage(`${isHi ? 'स्थान चयनित' : 'Location set'}: ${c.name}, ${c.state} (${c.timezone})`);
    },
    [isHi, onSelect, resetSession],
  );

  const handleSelectCoordinates = useCallback(
    async (lat: number, lng: number) => {
      setIsResolvingPlace(true);
      setGpsError(null);
      setCoordValidationError(null);
      setOpen(false);

      try {
        const nearest = findNearestBuiltInCity(lat, lng);
        const allowRemoteTz = Boolean(placesLib || serverMapsEnabledRef.current);
        const timezone = await resolveTimezoneForCoords(lat, lng, allowRemoteTz);
        const placeLabel = `Custom (${lat.toFixed(4)}°, ${lng.toFixed(4)}°) · Near ${nearest.name}, ${nearest.state}`;

        onSelect({
          placeName: placeLabel,
          latitude: Number(lat.toFixed(4)),
          longitude: Number(lng.toFixed(4)),
          timezone,
        });
        setQueryText('');
        setManualLat('');
        setManualLng('');
        setSuggestions([]);
        setCoordMode(false);
        resetSession();
        setStatusMessage(
          `${isHi ? 'निर्देशांक चयनित' : 'Coordinates set'}: ${lat.toFixed(4)}°, ${lng.toFixed(4)}° (${timezone})`,
        );
      } finally {
        setIsResolvingPlace(false);
      }
    },
    [isHi, onSelect, placesLib, resetSession],
  );

  const handleApplyManualCoords = useCallback(() => {
    const lat = Number(manualLat.trim());
    const lng = Number(manualLng.trim());
    if (
      !manualLat.trim() ||
      !manualLng.trim() ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -89.9 ||
      lat > 89.9 ||
      lng < -180 ||
      lng > 180
    ) {
      setCoordValidationError(
        isHi
          ? 'वैध अक्षांश (-89.9 से 89.9) और देशांतर (-180 से 180) दर्ज करें।'
          : 'Enter valid latitude (-89.9 to 89.9) and longitude (-180 to 180).',
      );
      return;
    }
    void handleSelectCoordinates(lat, lng);
  }, [handleSelectCoordinates, isHi, manualLat, manualLng]);

  const handleSelectSuggestion = useCallback(
    async (item: UnifiedSuggestion) => {
      setIsResolvingPlace(true);
      setStatusMessage(null);
      setGpsError(null);
      setOpen(false);

      try {
        if (item.source === 'text' && item.latitude !== undefined && item.longitude !== undefined) {
          const allowRemoteTz = Boolean(placesLib || serverMapsEnabledRef.current);
          const tz =
            item.timezone || (await resolveTimezoneForCoords(item.latitude, item.longitude, allowRemoteTz));
          const placeLabel = (item.fullText || item.mainText).slice(0, 160);
          onSelect({
            placeName: placeLabel,
            latitude: item.latitude,
            longitude: item.longitude,
            timezone: tz,
          });
          setQueryText('');
          setSuggestions([]);
          setCoordMode(false);
          resetSession();
          setStatusMessage(`${isHi ? 'स्थान चयनित' : 'Location set'}: ${placeLabel} (${tz})`);
          return;
        }

        if (item.source === 'sdk' && item.sdkSuggestion?.placePrediction) {
          const prediction = item.sdkSuggestion.placePrediction;
          const place = prediction.toPlace();
          await place.fetchFields({
            fields: ['displayName', 'formattedAddress', 'location'],
          });
          resetSession();

          const loc = place.location;
          if (!loc) {
            return;
          }

          const latitude = Number(loc.lat().toFixed(4));
          const longitude = Number(loc.lng().toFixed(4));
          const labelText = formatResolvedPlaceLabel(
            place.displayName,
            place.formattedAddress,
            prediction.text.toString(),
          );
          const timezone = await resolveTimezoneForCoords(latitude, longitude, true);

          onSelect({
            placeName: labelText,
            latitude,
            longitude,
            timezone,
          });
          setQueryText('');
          setSuggestions([]);
          setCoordMode(false);
          setStatusMessage(`${isHi ? 'स्थान चयनित' : 'Location set'}: ${labelText} (${timezone})`);
          return;
        }

        const tokenParam = proxySessionTokenRef.current
          ? `&sessionToken=${encodeURIComponent(proxySessionTokenRef.current)}`
          : '';
        const res = await fetch(
          apiUrl(
            `/api/location/place?placeId=${encodeURIComponent(item.id)}&languageCode=${langCode}${tokenParam}`,
          ),
        );
        const data = await res.json().catch(() => null);
        resetSession();

        if (res.status === 429 || data?.quotaExceeded || data?.error === 'RESOURCE_EXHAUSTED') {
          dispatchQuotaEvent();
          return;
        }
        if (!res.ok || !Number.isFinite(Number(data?.latitude)) || !Number.isFinite(Number(data?.longitude))) {
          return;
        }

        const latitude = Number(Number(data.latitude).toFixed(4));
        const longitude = Number(Number(data.longitude).toFixed(4));
        const labelText = String(data.placeName || item.fullText).slice(0, 160);
        const timezone =
          typeof data.timezone === 'string' && data.timezone.length > 0
            ? data.timezone
            : findNearestCityTimezone(latitude, longitude);

        onSelect({
          placeName: labelText,
          latitude,
          longitude,
          timezone,
        });
        setQueryText('');
        setSuggestions([]);
        setCoordMode(false);
        setStatusMessage(`${isHi ? 'स्थान चयनित' : 'Location set'}: ${labelText} (${timezone})`);
      } catch (err) {
        if (isQuotaError(err)) {
          dispatchQuotaEvent();
        }
      } finally {
        setIsResolvingPlace(false);
      }
    },
    [isHi, langCode, onSelect, placesLib, resetSession],
  );

  const selectBestCsvFallback = useCallback(() => {
    if (exactCities.length === 1) {
      handleSelectCity(exactCities[0]);
      return true;
    }
    if (exactCities.length === 0 && fuzzyCities.length === 1) {
      handleSelectCity(fuzzyCities[0]);
      return true;
    }
    if (exactCities.length > 0 || fuzzyCities.length > 0) {
      setOpen(true);
      return true;
    }
    setCoordMode(true);
    setOpen(true);
    return false;
  }, [exactCities, fuzzyCities, handleSelectCity]);

  // Explicit Enter / Search trigger (Coordinates -> Live Maps if configured -> CSV Exact/Fuzzy -> Coordinate Drawer)
  const handleDirectTextSearch = useCallback(async () => {
    if (isResolvingPlace) return;

    if (parsedCoords) {
      await handleSelectCoordinates(parsedCoords.latitude, parsedCoords.longitude);
      return;
    }

    if (trimmed.length < 2) return;

    if (!placesLib && !serverMapsEnabledRef.current) {
      selectBestCsvFallback();
      return;
    }

    setIsSearching(true);
    setOpen(true);

    try {
      const res = await fetch(apiUrl('/api/location/search'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          languageCode: langCode,
        }),
      });
      const data = await res.json().catch(() => null);

      if (data?.mapsConfigured === false || data?.source === 'offline_csv') {
        serverMapsEnabledRef.current = false;
        selectBestCsvFallback();
        return;
      }

      if (res.status === 429 || data?.quotaExceeded || data?.error === 'RESOURCE_EXHAUSTED') {
        dispatchQuotaEvent();
        selectBestCsvFallback();
        return;
      }

      if (!res.ok) {
        if (placesLib) {
          try {
            const sdkRes = await placesLib.Place.searchByText({
              textQuery: trimmed,
              fields: ['id', 'displayName', 'formattedAddress', 'location'],
              language: langCode,
              region: 'in',
              maxResultCount: 8,
            });
            const sdkMapped: UnifiedSuggestion[] = (sdkRes.places ?? [])
              .filter((p) => Boolean(p.location))
              .map((p) => {
                const lat = Number(p.location!.lat().toFixed(4));
                const lng = Number(p.location!.lng().toFixed(4));
                const mainText = p.displayName || p.formattedAddress || trimmed;
                const secondaryText =
                  p.formattedAddress && p.formattedAddress !== mainText ? p.formattedAddress : '';
                return {
                  id: p.id || `${lat},${lng}`,
                  source: 'text' as const,
                  mainText,
                  secondaryText,
                  fullText: formatResolvedPlaceLabel(p.displayName, p.formattedAddress, trimmed),
                  latitude: lat,
                  longitude: lng,
                  timezone: null,
                };
              });
            if (sdkMapped.length === 1) {
              await handleSelectSuggestion(sdkMapped[0]);
              return;
            }
            if (sdkMapped.length > 0) {
              setSuggestions(sdkMapped);
              setActiveIndex(0);
              return;
            }
          } catch (sdkErr) {
            if (isQuotaError(sdkErr)) {
              dispatchQuotaEvent();
            }
          }
        }
        selectBestCsvFallback();
        return;
      }

      const rawPlaces = Array.isArray(data?.places) ? data.places : [];
      const mapped: UnifiedSuggestion[] = rawPlaces.map(
        (p: {
          placeId: string;
          mainText: string;
          secondaryText?: string;
          fullText?: string;
          latitude: number;
          longitude: number;
          timezone?: string | null;
        }) => ({
          id: p.placeId,
          source: 'text' as const,
          mainText: p.mainText,
          secondaryText: p.secondaryText || '',
          fullText: p.fullText || [p.mainText, p.secondaryText].filter(Boolean).join(', '),
          latitude: p.latitude,
          longitude: p.longitude,
          timezone: p.timezone ?? null,
        }),
      );

      if (mapped.length === 1) {
        await handleSelectSuggestion(mapped[0]);
        return;
      }

      if (mapped.length > 0) {
        setSuggestions(mapped);
        setActiveIndex(0);
      } else {
        setSuggestions([]);
        selectBestCsvFallback();
      }
    } catch {
      selectBestCsvFallback();
    } finally {
      setIsSearching(false);
    }
  }, [
    handleSelectCoordinates,
    handleSelectSuggestion,
    isResolvingPlace,
    langCode,
    parsedCoords,
    placesLib,
    selectBestCsvFallback,
    trimmed,
  ]);

  const handleDetectGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsError(
        isHi
          ? 'इस ब्राउज़र में GPS समर्थित नहीं है। शहर खोजें या निर्देशांक दर्ज करें।'
          : 'Geolocation is not supported by this browser. Search a city or enter coordinates.',
      );
      return;
    }

    setIsDetectingGps(true);
    setStatusMessage(null);
    setGpsError(null);
    setOpen(false);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = Number(position.coords.latitude.toFixed(4));
        const longitude = Number(position.coords.longitude.toFixed(4));
        const nearest = findNearestBuiltInCity(latitude, longitude);
        const offlinePlaceLabel = `Near ${nearest.name}, ${nearest.state} (${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°)`;

        try {
          if (!placesLib && !serverMapsEnabledRef.current) {
            onSelect({
              placeName: offlinePlaceLabel,
              latitude,
              longitude,
              timezone: nearest.timezone,
            });
            setQueryText('');
            setStatusMessage(
              `${isHi ? 'लाइव GPS स्थान' : 'Live GPS detected'}: ${offlinePlaceLabel} (${nearest.timezone})`,
            );
            return;
          }

          const res = await fetch(
            apiUrl(`/api/location/reverse?lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}&language=${langCode}`),
          );
          if (res.status === 429) {
            dispatchQuotaEvent();
          }
          const data = await res.json().catch(() => null);
          if (data?.quotaExceeded || data?.error === 'RESOURCE_EXHAUSTED') {
            dispatchQuotaEvent();
          }

          const placeName =
            typeof data?.placeName === 'string' &&
            data.placeName.trim().length > 0 &&
            data?.source !== 'fallback'
              ? data.placeName.trim().slice(0, 160)
              : offlinePlaceLabel;

          const timezone =
            typeof data?.timezone === 'string' && data.timezone.trim().length > 0
              ? data.timezone.trim()
              : nearest.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;

          onSelect({
            placeName,
            latitude,
            longitude,
            timezone,
          });
          setQueryText('');
          setStatusMessage(`${isHi ? 'लाइव GPS स्थान' : 'Live GPS detected'}: ${placeName} (${timezone})`);
        } catch {
          const fallbackTz = nearest.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
          onSelect({
            placeName: offlinePlaceLabel,
            latitude,
            longitude,
            timezone: fallbackTz,
          });
          setStatusMessage(`${isHi ? 'लाइव GPS स्थान' : 'Live GPS detected'}: ${offlinePlaceLabel} (${fallbackTz})`);
        } finally {
          setIsDetectingGps(false);
        }
      },
      (geoErr) => {
        setIsDetectingGps(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGpsError(
            isHi
              ? 'स्थान अनुमति अस्वीकृत। स्थान एक्सेस चालू करें या नीचे जन्म स्थान खोजें।'
              : 'Location permission denied. Enable location access or search for your birthplace.',
          );
        } else if (geoErr.code === geoErr.TIMEOUT) {
          setGpsError(
            isHi ? 'स्थान अनुरोध का समय समाप्त। पुनः प्रयास करें।' : 'Location request timed out. Try again or search manually.',
          );
        } else {
          setGpsError(
            isHi
              ? 'वर्तमान स्थान पता नहीं चल सका। कृपया जन्म स्थान खोजें।'
              : 'Unable to detect current location. Search for your birthplace instead.',
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, [isHi, langCode, onSelect, placesLib]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown' && suggestions.length > 0) {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
      return;
    }
    if (e.key === 'ArrowUp' && suggestions.length > 0) {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (parsedCoords) {
        void handleSelectCoordinates(parsedCoords.latitude, parsedCoords.longitude);
      } else if (open && activeIndex >= 0 && activeIndex < suggestions.length) {
        void handleSelectSuggestion(suggestions[activeIndex]);
      } else {
        void handleDirectTextSearch();
      }
    }
  };

  const hasZeroMatches =
    trimmed.length >= 2 &&
    !isSearching &&
    !parsedCoords &&
    suggestions.length === 0 &&
    exactCities.length === 0 &&
    fuzzyCities.length === 0;

  const showDropdown =
    open &&
    (coordMode ||
      trimmed.length >= 1 &&
        (Boolean(parsedCoords) ||
          suggestions.length > 0 ||
          exactCities.length > 0 ||
          fuzzyCities.length > 0 ||
          isSearching ||
          hasZeroMatches));

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      {hasMapsProvider && <PlacesLibraryBridge onLib={setPlacesLib} />}
      {label && (
        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
          {label}
        </label>
      )}
      <div className="flex items-stretch gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 dark:text-zinc-400 pointer-events-none" />
          <input
            type="text"
            enterKeyHint="search"
            value={queryText}
            onFocus={() => setOpen(true)}
            onKeyDown={handleInputKeyDown}
            onChange={(e) => {
              setQueryText(e.target.value);
              setGpsError(null);
              setOpen(true);
            }}
            placeholder={
              placeholder ||
              (value
                ? isHi
                  ? `शहर, कस्बा या अक्षांश, देशांतर (वर्तमान: ${value})`
                  : `Search city, town, or lat, lng... (${value})`
                : isHi
                  ? 'शहर, कस्बा या अक्षांश, देशांतर खोजें (उदा. 28.61, 77.20)...'
                  : 'Search Indian city, town, or coordinates (e.g. 28.61, 77.20)...')
            }
            className={`w-full pl-9 pr-10 ${
              compact ? 'py-2 text-xs min-h-[40px]' : 'py-2.5 text-sm min-h-[44px]'
            } rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 dark:focus:ring-white/20`}
          />
          {isSearching || isResolvingPlace ? (
            <Loader2 className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-zinc-600 dark:text-zinc-300" />
          ) : parsedCoords || trimmed.length >= 2 ? (
            <button
              type="button"
              onClick={() => void handleDirectTextSearch()}
              aria-label={isHi ? 'स्थान खोजें' : 'Find location'}
              title={isHi ? 'स्थान चुनें (Enter)' : 'Find location (Enter)'}
              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>

        <LiquidButton
          type="button"
          variant="default"
          size="sm"
          disabled={isDetectingGps || isResolvingPlace}
          onClick={handleDetectGps}
          title="Detect current GPS coordinates, place name, and timezone"
          className={`${compact ? 'min-h-[40px] px-3 py-1.5' : 'min-h-[44px] px-3.5 py-2'} whitespace-nowrap shrink-0`}
        >
          {isDetectingGps ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5" />
          )}
          <span>{isDetectingGps ? (isHi ? 'खोज रहे हैं...' : 'Locating...') : isHi ? 'लाइव GPS' : 'Live GPS'}</span>
        </LiquidButton>
      </div>

      {statusMessage && (
        <div className="text-xs text-[#15803D] dark:text-[#4ADE80] truncate">{statusMessage}</div>
      )}
      {gpsError && (
        <div role="alert" className="text-xs text-[#B45309] dark:text-[#F59E0B]">
          {gpsError}
        </div>
      )}

      {showDropdown && (
        <div
          role="listbox"
          className="absolute z-40 left-0 right-0 mt-1.5 rounded-[18px] gg-glass-overlay max-h-80 overflow-y-auto divide-y divide-zinc-900/10 dark:divide-white/10"
        >
          {parsedCoords && nearestToParsed && (
            <div>
              <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 bg-zinc-100/60 dark:bg-white/[0.04]">
                {isHi ? 'सीधे निर्देशांक प्रविष्टि' : 'Direct Coordinate Match'}
              </div>
              <button
                type="button"
                role="option"
                aria-selected={true}
                onClick={() => void handleSelectCoordinates(parsedCoords.latitude, parsedCoords.longitude)}
                className="w-full min-h-[44px] px-3 py-2 text-left flex items-center justify-between gap-2.5 bg-zinc-900/[0.05] dark:bg-white/[0.07] hover:bg-zinc-900/[0.09] dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <Compass className="w-4 h-4 text-zinc-700 dark:text-zinc-200 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 font-mono tabular-nums truncate">
                      {isHi ? 'निर्देशांक चुनें' : 'Use Coordinates'}: {parsedCoords.latitude.toFixed(4)}°, {parsedCoords.longitude.toFixed(4)}°
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {isHi ? 'निकटतम' : 'Near'} {nearestToParsed.name}, {nearestToParsed.state} ·{' '}
                      <span className="font-mono tabular-nums">{nearestToParsed.timezone}</span>
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-300 shrink-0" />
              </button>
            </div>
          )}

          {suggestions.length > 0 && (
            <div>
              <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 bg-zinc-100/60 dark:bg-white/[0.04] flex items-center justify-between gap-2">
                <span>{isHi ? 'लाइव मानचित्र स्थान परिणाम' : 'Places Search (India First · Global)'}</span>
                <span>{isHi ? 'स्वतः अक्षांश व समय क्षेत्र' : 'Auto coordinates & timezone'}</span>
              </div>
              {suggestions.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    key={`${item.source}-${item.id}-${idx}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => void handleSelectSuggestion(item)}
                    className={`w-full min-h-[44px] px-3 py-2 text-left flex items-start justify-between gap-2.5 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-zinc-900/[0.08] dark:bg-white/[0.11]'
                        : 'hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <MapPin className="w-4 h-4 text-zinc-600 dark:text-zinc-300 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                          {item.mainText}
                        </div>
                        {item.secondaryText && (
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {item.secondaryText}
                          </div>
                        )}
                      </div>
                    </div>
                    {item.latitude !== undefined && item.longitude !== undefined && (
                      <span className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0 mt-0.5">
                        {item.latitude.toFixed(2)}°, {item.longitude.toFixed(2)}°
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {exactCities.length > 0 && (
            <div>
              <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 bg-zinc-100/60 dark:bg-white/[0.04]">
                {isHi
                  ? `अंतर्निर्मित CSV शहर निर्देशिका (${CITIES.length} स्थान · ऑफ़लाइन)`
                  : `Built-in CSV City Gazetteer (${CITIES.length} Places · Offline Ready)`}
              </div>
              {exactCities.map((c) => (
                <button
                  type="button"
                  key={`exact-${c.name}-${c.state}-${c.country}-${c.latitude}`}
                  onClick={() => handleSelectCity(c)}
                  className="w-full min-h-[44px] px-3 py-2 text-left text-xs hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {c.name}, {c.state}, {c.country}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                    {c.latitude.toFixed(2)}°, {c.longitude.toFixed(2)}° · {c.timezone}
                  </span>
                </button>
              ))}
            </div>
          )}

          {fuzzyCities.length > 0 && (
            <div>
              <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 bg-zinc-100/60 dark:bg-white/[0.04]">
                {isHi ? 'मिलते-जुलते शहर और वर्तनी सुझाव' : 'Similar Towns & Spelling Matches'}
              </div>
              {fuzzyCities.map((c) => (
                <button
                  type="button"
                  key={`fuzzy-${c.name}-${c.state}-${c.country}-${c.latitude}`}
                  onClick={() => handleSelectCity(c)}
                  className="w-full min-h-[44px] px-3 py-2 text-left text-xs hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {c.name}, {c.state}, {c.country}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                    {c.latitude.toFixed(2)}°, {c.longitude.toFixed(2)}° · {c.timezone}
                  </span>
                </button>
              ))}
            </div>
          )}

          {isSearching && suggestions.length === 0 && exactCities.length === 0 && fuzzyCities.length === 0 && (
            <div className="px-3 py-3 text-xs text-zinc-600 dark:text-zinc-400 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{isHi ? 'स्थान खोज रहे हैं...' : 'Searching places...'}</span>
            </div>
          )}

          {hasZeroMatches && (
            <div className="px-3 py-2.5 text-xs text-zinc-600 dark:text-zinc-400">
              {isHi
                ? 'उपलब्ध सूची में कोई शहर नहीं मिला — नीचे अक्षांश/देशांतर दर्ज करें या लाइव GPS का उपयोग करें।'
                : 'No matching town in built-in gazetteer — enter coordinates below or use Live GPS.'}
            </div>
          )}

          {(coordMode || hasZeroMatches) && (
            <div className="p-3 space-y-2.5 bg-zinc-50/50 dark:bg-white/[0.02]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  <span>{isHi ? 'निर्देशांक दर्ज करें (अक्षांश, देशांतर)' : 'Enter Coordinates (Lat, Lng)'}</span>
                </span>
                {coordMode && !hasZeroMatches && (
                  <button
                    type="button"
                    onClick={() => {
                      setCoordMode(false);
                      setCoordValidationError(null);
                    }}
                    className="text-[11px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    {isHi ? 'बंद करें' : 'Close'}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {isHi ? 'अक्षांश (Latitude)' : 'Latitude (-89.9 to 89.9)'}
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min="-89.9"
                    max="89.9"
                    value={manualLat}
                    onChange={(e) => {
                      setManualLat(e.target.value);
                      setCoordValidationError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyManualCoords();
                      }
                    }}
                    placeholder="28.6139"
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 dark:focus:ring-white/20"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {isHi ? 'देशांतर (Longitude)' : 'Longitude (-180 to 180)'}
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min="-180"
                    max="180"
                    value={manualLng}
                    onChange={(e) => {
                      setManualLng(e.target.value);
                      setCoordValidationError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyManualCoords();
                      }
                    }}
                    placeholder="77.2090"
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 dark:focus:ring-white/20"
                  />
                </div>
              </div>
              {coordValidationError && (
                <div className="text-[11px] text-[#B45309] dark:text-[#F59E0B]">
                  {coordValidationError}
                </div>
              )}
              <div className="flex justify-end">
                <LiquidButton
                  type="button"
                  size="sm"
                  onClick={handleApplyManualCoords}
                  className="min-h-[40px] px-3 text-xs"
                >
                  {isHi ? 'निर्देशांक लागू करें' : 'Apply Coordinates'}
                </LiquidButton>
              </div>
            </div>
          )}

          {!coordMode && !hasZeroMatches && (
            <div className="px-3 py-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center justify-between gap-2 bg-zinc-50/40 dark:bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setCoordMode(true)}
                className="inline-flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-zinc-50 cursor-pointer py-0.5"
              >
                <Compass className="w-3 h-3" />
                <span>{isHi ? 'अक्षांश, देशांतर दर्ज करें' : 'Enter lat, lng manually'}</span>
              </button>
              {suggestions.length > 0 && <span className="text-[10px] font-medium">Powered by Google</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

