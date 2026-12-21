import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { ArrowRight, Loader2, LocateFixed, MapPin, RefreshCw, Search } from 'lucide-react';
import { CITIES, searchBuiltInCities } from '../engine/cities.ts';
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

function isNonRetryableClientError(status: number, code?: string): boolean {
  return (
    status === 429 ||
    status === 403 ||
    status === 400 ||
    code === 'RESOURCE_EXHAUSTED' ||
    code === 'PERMISSION_DENIED' ||
    code === 'INVALID_ARGUMENT' ||
    code === 'MAPS_KEY_MISSING'
  );
}

function dispatchQuotaEvent() {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
}

function findNearestCityTimezone(lat: number, lng: number): string {
  let best = CITIES[0];
  let bestDist = Infinity;
  for (const c of CITIES) {
    const d = (c.latitude - lat) ** 2 + (c.longitude - lng) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best.timezone;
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

async function resolveTimezoneForCoords(lat: number, lng: number): Promise<string> {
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
  const [searchError, setSearchError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const sdkSessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const proxySessionTokenRef = useRef<string | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmed = queryText.trim();
  const langCode = language === 'hi' ? 'hi' : 'en';
  const isHi = language === 'hi';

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
      if (res.status === 429 || data?.quotaExceeded || data?.error === 'RESOURCE_EXHAUSTED') {
        dispatchQuotaEvent();
        const qErr = new Error('RESOURCE_EXHAUSTED');
        (qErr as Error & { status?: number }).status = 429;
        throw qErr;
      }
      if (!res.ok) {
        const err = new Error(data?.message || data?.error || `HTTP_${res.status}`);
        (err as Error & { status?: number; code?: string }).status = res.status;
        (err as Error & { status?: number; code?: string }).code = data?.error;
        throw err;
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

  // Debounced Places API (New) Autocomplete (Browser SDK primary -> CORS-safe server proxy fallback)
  // No includedPrimaryTypes or includedRegionCodes restriction: searches ALL Google Maps locations
  // (villages, towns, hospitals, streets, landmarks, Plus Codes) with India prioritized first.
  useEffect(() => {
    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setActiveIndex(-1);
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    const requestKey = `${trimmed}::${langCode}::${placesLib ? 'sdk' : 'proxy'}::${retryTick}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(async () => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;
      setIsSearching(true);
      setSearchError(null);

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
              throw sdkErr;
            }
            // Fall back cleanly once to CORS-safe server proxy (e.g., Android localhost or referrer mismatch)
            nextSuggestions = await fetchProxyAutocomplete(trimmed, langCode);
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
        setSuggestions([]);
        setActiveIndex(-1);
        setIsSearching(false);
        const status = (err as { status?: number })?.status ?? 0;
        const code = (err as { code?: string })?.code;
        const hasCsvMatches = searchBuiltInCities(trimmed, 1).length > 0;
        if (isQuotaError(err) || status === 429) {
          dispatchQuotaEvent();
          setSearchError(
            isHi
              ? 'Google Maps खोज सीमा पूरी हो गई है। नीचे उपलब्ध शहर चुनें या पुनः प्रयास करें।'
              : 'Google Maps search quota reached. Pick from fallback cities below or retry later.',
          );
        } else if (hasCsvMatches) {
          setSearchError(null);
        } else if (code === 'MAPS_KEY_MISSING') {
          setSearchError(
            isHi
              ? 'इस होस्ट पर Google Maps कुंजी सेट नहीं है। Vercel Environment Variables में GOOGLE_MAPS_API_KEY जोड़ें, या नीचे शहर चुनें।'
              : 'Google Maps API key is not configured on this deployment. Add GOOGLE_MAPS_API_KEY in Vercel Environment Variables, or pick from built-in cities.',
          );
        } else if (isNonRetryableClientError(status, code)) {
          setSearchError(
            isHi
              ? 'लाइव स्थान खोज उपलब्ध नहीं है; ऑफ़लाइन सूची दिखाई जा रही है।'
              : 'Live Google Maps lookup unavailable; showing built-in city gazetteer.',
          );
        } else {
          setSearchError(
            isHi
              ? 'लाइव स्थान खोज अस्थायी रूप से अनुपलब्ध है; नीचे ऑफ़लाइन सूची देखें या Enter दबाएँ।'
              : 'Live search unavailable; check connection or pick from built-in cities.',
          );
        }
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
  }, [placesLib, trimmed, langCode, retryTick, fetchProxyAutocomplete, isHi]);

  // Built-in CSV gazetteer matches (4,400+ places including all-India towns, ranked India-first)
  const localCities = useMemo(() => searchBuiltInCities(trimmed, 15), [trimmed]);

  const handleSelectSuggestion = useCallback(
    async (item: UnifiedSuggestion) => {
      setIsResolvingPlace(true);
      setStatusMessage(null);
      setSearchError(null);
      setOpen(false);

      try {
        // Direct coordinates from Text Search / Geocoding / lat,lng query
        if (item.source === 'text' && item.latitude !== undefined && item.longitude !== undefined) {
          const tz =
            item.timezone || (await resolveTimezoneForCoords(item.latitude, item.longitude));
          const placeLabel = (item.fullText || item.mainText).slice(0, 160);
          onSelect({
            placeName: placeLabel,
            latitude: item.latitude,
            longitude: item.longitude,
            timezone: tz,
          });
          setQueryText('');
          setSuggestions([]);
          resetSession();
          setStatusMessage(`${isHi ? 'स्थान चयनित' : 'Location set'}: ${placeLabel} (${tz})`);
          return;
        }

        // Browser SDK prediction -> Place.fetchFields() + session completion
        if (item.source === 'sdk' && item.sdkSuggestion?.placePrediction) {
          const prediction = item.sdkSuggestion.placePrediction;
          const place = prediction.toPlace();
          await place.fetchFields({
            fields: ['displayName', 'formattedAddress', 'location'],
          });
          resetSession();

          const loc = place.location;
          if (!loc) {
            setSearchError(
              isHi
                ? 'चयनित स्थान के निर्देशांक नहीं मिले। कोई अन्य निकटतम स्थान चुनें।'
                : 'Selected place did not return coordinates. Try another location.',
            );
            return;
          }

          const latitude = Number(loc.lat().toFixed(4));
          const longitude = Number(loc.lng().toFixed(4));
          const labelText = formatResolvedPlaceLabel(
            place.displayName,
            place.formattedAddress,
            prediction.text.toString(),
          );
          const timezone = await resolveTimezoneForCoords(latitude, longitude);

          onSelect({
            placeName: labelText,
            latitude,
            longitude,
            timezone,
          });
          setQueryText('');
          setSuggestions([]);
          setStatusMessage(`${isHi ? 'स्थान चयनित' : 'Location set'}: ${labelText} (${timezone})`);
          return;
        }

        // Server proxy prediction -> Place Details (New) + Time Zone API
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
          throw new Error('RESOURCE_EXHAUSTED');
        }
        if (!res.ok || !Number.isFinite(Number(data?.latitude)) || !Number.isFinite(Number(data?.longitude))) {
          throw new Error(data?.message || data?.error || 'PLACE_DETAILS_FAILED');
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
        setStatusMessage(`${isHi ? 'स्थान चयनित' : 'Location set'}: ${labelText} (${timezone})`);
      } catch (err) {
        if (isQuotaError(err)) {
          dispatchQuotaEvent();
          setSearchError(
            isHi
              ? 'Google Maps सीमा समाप्त हो गई है। नीचे दिए शहरों का उपयोग करें।'
              : 'Google Maps quota reached. Please pick from built-in cities or retry later.',
          );
        } else {
          setSearchError(
            isHi
              ? 'स्थान विवरण प्राप्त करने में समस्या। Enter दबाकर खोजें या अन्य स्थान चुनें।'
              : 'Unable to fetch place details. Press Enter for full text search or choose another place.',
          );
        }
      } finally {
        setIsResolvingPlace(false);
      }
    },
    [isHi, langCode, onSelect, resetSession],
  );

  // Explicit Enter / Search trigger using Places Text Search (New) + Geocoding fallback
  const handleDirectTextSearch = useCallback(async () => {
    if (trimmed.length < 2 || isResolvingPlace) return;

    setIsSearching(true);
    setSearchError(null);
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

      if (res.status === 429 || data?.quotaExceeded || data?.error === 'RESOURCE_EXHAUSTED') {
        dispatchQuotaEvent();
        setSearchError(
          isHi
            ? 'Google Maps खोज सीमा पूरी हो गई है।'
            : 'Google Maps search quota reached.',
        );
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
              setSearchError(
                isHi ? 'Google Maps खोज सीमा पूरी हो गई है।' : 'Google Maps search quota reached.',
              );
              return;
            }
          }
        }

        if (localCities.length === 1) {
          const c = localCities[0];
          const labelText = `${c.name}, ${c.state}, ${c.country}`;
          onSelect({
            placeName: labelText,
            latitude: c.latitude,
            longitude: c.longitude,
            timezone: c.timezone,
          });
          setQueryText('');
          setSearchError(null);
          setOpen(false);
          resetSession();
          setStatusMessage(`${isHi ? 'स्थान चयनित' : 'Location set'}: ${labelText} (${c.timezone})`);
          return;
        }
        if (localCities.length > 1) {
          setSearchError(null);
          setOpen(true);
          return;
        }

        if (data?.error === 'MAPS_KEY_MISSING') {
          setSearchError(
            isHi
              ? 'इस होस्ट पर Google Maps कुंजी सेट नहीं है। Vercel Environment Variables में GOOGLE_MAPS_API_KEY जोड़ें, या नीचे शहर चुनें।'
              : 'Google Maps API key is not configured on this deployment. Add GOOGLE_MAPS_API_KEY in Vercel Environment Variables, or pick from built-in cities.',
          );
          return;
        }
        setSearchError(
          isHi
            ? 'खोज पूर्ण नहीं हो सकी। कृपया नीचे उपलब्ध शहर देखें।'
            : 'Search could not complete. Check your connection or built-in cities.',
        );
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
      } else if (localCities.length === 1) {
        const c = localCities[0];
        const labelText = `${c.name}, ${c.state}, ${c.country}`;
        onSelect({
          placeName: labelText,
          latitude: c.latitude,
          longitude: c.longitude,
          timezone: c.timezone,
        });
        setQueryText('');
        setSearchError(null);
        setOpen(false);
        resetSession();
        setStatusMessage(`${isHi ? 'स्थान चयनित' : 'Location set'}: ${labelText} (${c.timezone})`);
      } else if (localCities.length > 1) {
        setSuggestions([]);
        setSearchError(null);
        setOpen(true);
      } else {
        setSuggestions([]);
        setSearchError(
          isHi
            ? 'इस नाम से कोई सटीक Google Maps स्थान नहीं मिला। जिला या राज्य साथ लिखकर खोजें।'
            : 'No exact match found. Try adding district, state, or postal code.',
        );
      }
    } catch {
      if (localCities.length === 1) {
        const c = localCities[0];
        const labelText = `${c.name}, ${c.state}, ${c.country}`;
        onSelect({
          placeName: labelText,
          latitude: c.latitude,
          longitude: c.longitude,
          timezone: c.timezone,
        });
        setQueryText('');
        setSearchError(null);
        setOpen(false);
        resetSession();
        setStatusMessage(`${isHi ? 'स्थान चयनित' : 'Location set'}: ${labelText} (${c.timezone})`);
      } else if (localCities.length > 1) {
        setSearchError(null);
        setOpen(true);
      } else {
        setSearchError(
          isHi ? 'नेटवर्क त्रुटि — कृपया पुनः प्रयास करें।' : 'Network error — please try again.',
        );
      }
    } finally {
      setIsSearching(false);
    }
  }, [handleSelectSuggestion, isHi, isResolvingPlace, langCode, localCities, onSelect, placesLib, resetSession, trimmed]);

  const handleDetectGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setSearchError('Geolocation is not supported by this browser.');
      return;
    }

    setIsDetectingGps(true);
    setStatusMessage(null);
    setSearchError(null);
    setOpen(false);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = Number(position.coords.latitude.toFixed(4));
        const longitude = Number(position.coords.longitude.toFixed(4));

        try {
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
            typeof data?.placeName === 'string' && data.placeName.trim().length > 0
              ? data.placeName.trim().slice(0, 160)
              : `GPS (${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°)`;

          const timezone =
            typeof data?.timezone === 'string' && data.timezone.trim().length > 0
              ? data.timezone.trim()
              : Intl.DateTimeFormat().resolvedOptions().timeZone || findNearestCityTimezone(latitude, longitude);

          onSelect({
            placeName,
            latitude,
            longitude,
            timezone,
          });
          setQueryText('');
          setStatusMessage(`${isHi ? 'लाइव GPS स्थान' : 'Live GPS detected'}: ${placeName} (${timezone})`);
        } catch {
          const fallbackTz =
            Intl.DateTimeFormat().resolvedOptions().timeZone || findNearestCityTimezone(latitude, longitude);
          const fallbackName = `GPS (${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°)`;
          onSelect({
            placeName: fallbackName,
            latitude,
            longitude,
            timezone: fallbackTz,
          });
          setStatusMessage(`GPS coordinates set (${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°)`);
        } finally {
          setIsDetectingGps(false);
        }
      },
      (geoErr) => {
        setIsDetectingGps(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setSearchError(
            isHi
              ? 'स्थान अनुमति अस्वीकृत। स्थान एक्सेस चालू करें या जन्म स्थान खोजें।'
              : 'Location permission denied. Enable location access or search for your birthplace.',
          );
        } else if (geoErr.code === geoErr.TIMEOUT) {
          setSearchError(
            isHi ? 'स्थान अनुरोध का समय समाप्त। पुनः प्रयास करें।' : 'Location request timed out. Try again or search manually.',
          );
        } else {
          setSearchError(
            isHi
              ? 'वर्तमान स्थान पता नहीं चल सका। कृपया जन्म स्थान खोजें।'
              : 'Unable to detect current location. Search for your birthplace instead.',
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, [isHi, langCode, onSelect]);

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
      if (open && activeIndex >= 0 && activeIndex < suggestions.length) {
        void handleSelectSuggestion(suggestions[activeIndex]);
      } else {
        void handleDirectTextSearch();
      }
    }
  };

  const showDropdown =
    open &&
    trimmed.length >= 1 &&
    (suggestions.length > 0 || localCities.length > 0 || isSearching);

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
              setSearchError(null);
              setOpen(true);
            }}
            placeholder={
              placeholder ||
              (value
                ? isHi
                  ? `गाँव, शहर, पता या स्थान खोजें (वर्तमान: ${value})`
                  : `Search village, city, hospital, address... (${value})`
                : isHi
                  ? 'किसी भी गाँव, शहर, अस्पताल, पता या स्थान को खोजें...'
                  : 'Search any village, city, hospital, address, or landmark...')
            }
            className={`w-full pl-9 pr-10 ${
              compact ? 'py-2 text-xs min-h-[40px]' : 'py-2.5 text-sm min-h-[44px]'
            } rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 dark:focus:ring-white/20`}
          />
          {isSearching || isResolvingPlace ? (
            <Loader2 className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-zinc-600 dark:text-zinc-300" />
          ) : trimmed.length >= 2 ? (
            <button
              type="button"
              onClick={() => void handleDirectTextSearch()}
              aria-label={isHi ? 'Google Maps में सटीक स्थान खोजें' : 'Search exact place in Google Maps'}
              title={isHi ? 'सटीक स्थान खोजें (Enter)' : 'Find exact place (Enter)'}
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
      {searchError && (
        <div role="alert" className="text-xs text-[#B45309] dark:text-[#F59E0B] flex flex-wrap items-center gap-2">
          <span>{searchError}</span>
          {trimmed.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                lastFetchedKeyRef.current = null;
                setSearchError(null);
                setRetryTick((n) => n + 1);
              }}
              className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{isHi ? 'पुनः प्रयास' : 'Retry'}</span>
            </button>
          )}
        </div>
      )}

      {showDropdown && (
        <div
          role="listbox"
          className="absolute z-40 left-0 right-0 mt-1.5 rounded-[18px] gg-glass-overlay max-h-72 overflow-y-auto divide-y divide-zinc-900/10 dark:divide-white/10"
        >
          {suggestions.length > 0 && (
            <div>
              <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 bg-zinc-100/60 dark:bg-white/[0.04] flex items-center justify-between gap-2">
                <span>{isHi ? 'Google Maps स्थान परिणाम' : 'Google Maps Places (India First · Global)'}</span>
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

          {localCities.length > 0 && (
            <div>
              <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 bg-zinc-100/60 dark:bg-white/[0.04]">
                {isHi
                  ? `अंतर्निर्मित CSV शहर निर्देशिका (${CITIES.length} स्थान · ऑफ़लाइन)`
                  : `Built-in CSV City Gazetteer (${CITIES.length} Places · Offline Ready)`}
              </div>
              {localCities.map((c) => (
                <button
                  type="button"
                  key={`${c.name}-${c.state}-${c.country}`}
                  onClick={() => {
                    onSelect({
                      placeName: `${c.name}, ${c.state}, ${c.country}`,
                      latitude: c.latitude,
                      longitude: c.longitude,
                      timezone: c.timezone,
                    });
                    setQueryText('');
                    setOpen(false);
                    resetSession();
                    setStatusMessage(`${isHi ? 'चयनित' : 'Selected'}: ${c.name}, ${c.state} (${c.timezone})`);
                  }}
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

          {isSearching && suggestions.length === 0 && localCities.length === 0 && (
            <div className="px-3 py-3 text-xs text-zinc-600 dark:text-zinc-400 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{isHi ? 'Google Maps डेटाबेस में खोज रहे हैं...' : 'Searching Google Maps database...'}</span>
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="px-3 py-1.5 text-[10px] text-zinc-500 dark:text-zinc-400 flex items-center justify-between bg-zinc-50/40 dark:bg-white/[0.02]">
              <span>{isHi ? 'सटीक पते या पिन कोड के लिए Enter दबाएँ' : 'Press Enter for exact address, landmark, or Plus Code lookup'}</span>
              <span className="font-medium">Powered by Google</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
