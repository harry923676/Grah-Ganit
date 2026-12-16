import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2, LocateFixed, MapPin, Search } from 'lucide-react';
import { CITIES } from '../engine/cities.ts';
import type { LanguageCode } from '../engine/types.ts';
import { apiUrl } from '../lib/platform.ts';

export interface ResolvedLocation {
  placeName: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

interface LiveLocationInputProps {
  value: string;
  onSelect: (loc: ResolvedLocation) => void;
  language?: LanguageCode;
  placeholder?: string;
  compact?: boolean;
  label?: string;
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
  const [googleSuggestions, setGoogleSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isResolvingPlace, setIsResolvingPlace] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmed = queryText.trim();
  const langCode = language === 'hi' ? 'hi' : 'en';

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

  // Debounced Places API (New) AutocompleteSuggestion with session token reuse
  useEffect(() => {
    if (!placesLib || trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setGoogleSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    const requestKey = `${trimmed}::${langCode}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsSearching(true);
      setSearchError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        language: langCode,
        includedPrimaryTypes: ['(regions)'],
      })
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setGoogleSuggestions(res.suggestions ?? []);
          setIsSearching(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setGoogleSuggestions([]);
          setIsSearching(false);
          if (isQuotaError(err)) {
            dispatchQuotaEvent();
          }
          setSearchError('Live search unavailable; showing built-in city gazetteer.');
        });
    }, 300);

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
  }, [placesLib, trimmed, langCode]);

  // Built-in gazetteer matches (always available offline or as fallback)
  const localCities = useMemo(() => {
    if (!trimmed) return [];
    const q = trimmed.toLowerCase();
    return CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q),
    ).slice(0, 6);
  }, [trimmed]);

  const handleSelectGooglePrediction = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      const prediction = suggestion.placePrediction;
      if (!prediction) return;

      setIsResolvingPlace(true);
      setStatusMessage(null);
      setSearchError(null);
      setOpen(false);

      try {
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        // Reset session token after Place Details call to complete billing session
        sessionTokenRef.current = null;
        lastFetchedKeyRef.current = null;

        const loc = place.location;
        if (!loc) {
          setSearchError('Selected place did not return coordinates. Try another city.');
          return;
        }

        const latitude = Number(loc.lat().toFixed(4));
        const longitude = Number(loc.lng().toFixed(4));
        const labelText = (place.formattedAddress || place.displayName || prediction.text.toString()).slice(0, 160);
        const timezone = await resolveTimezoneForCoords(latitude, longitude);

        onSelect({
          placeName: labelText,
          latitude,
          longitude,
          timezone,
        });
        setQueryText('');
        setGoogleSuggestions([]);
        setStatusMessage(`Location set: ${labelText} (${timezone})`);
      } catch (err) {
        if (isQuotaError(err)) {
          dispatchQuotaEvent();
        }
        setSearchError('Unable to fetch place details. Select a city from the built-in gazetteer or enter coordinates.');
      } finally {
        setIsResolvingPlace(false);
      }
    },
    [onSelect],
  );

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
          setStatusMessage(`Live GPS detected: ${placeName} (${timezone})`);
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
          setSearchError('Location permission denied. Enable browser location access or search for your birthplace.');
        } else if (geoErr.code === geoErr.TIMEOUT) {
          setSearchError('Location request timed out. Try again or search manually.');
        } else {
          setSearchError('Unable to detect current location. Search for your birthplace instead.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, [langCode, onSelect]);

  const showDropdown = open && trimmed.length >= 1 && (googleSuggestions.length > 0 || localCities.length > 0 || isSearching);

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      {hasMapsProvider && <PlacesLibraryBridge onLib={setPlacesLib} />}
      {label && (
        <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3]">
          {label}
        </label>
      )}
      <div className="flex items-stretch gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8073]" />
          <input
            type="text"
            value={queryText}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQueryText(e.target.value);
              setOpen(true);
            }}
            placeholder={
              placeholder ||
              (value
                ? `Search birthplace or city (Current: ${value})`
                : 'Search any city, town, or village worldwide...')
            }
            className={`w-full pl-9 pr-8 ${
              compact ? 'py-1.5 text-xs' : 'py-2 text-sm'
            } rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815] text-[#1C1917] dark:text-[#F2EDE4] focus:outline-none focus:ring-1 focus:ring-[#9A3412] dark:focus:ring-[#D97706]`}
          />
          {(isSearching || isResolvingPlace) && (
            <Loader2 className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-[#9A3412] dark:text-[#F59E0B]" />
          )}
        </div>

        <button
          type="button"
          disabled={isDetectingGps || isResolvingPlace}
          onClick={handleDetectGps}
          title="Detect current GPS coordinates, place name, and timezone"
          className={`inline-flex items-center gap-1.5 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
          } font-medium rounded-md border border-[#9A3412]/50 dark:border-[#D97706]/50 text-[#9A3412] dark:text-[#F59E0B] bg-[#F3EFE6]/70 dark:bg-[#1E1B17] hover:bg-[#EFE9DC] dark:hover:bg-[#28231D] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50`}
        >
          {isDetectingGps ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5" />
          )}
          <span>{isDetectingGps ? 'Locating...' : 'Live GPS'}</span>
        </button>
      </div>

      {statusMessage && (
        <div className="text-[11px] text-[#15803D] dark:text-[#4ADE80] truncate">{statusMessage}</div>
      )}
      {searchError && (
        <div className="text-[11px] text-[#B45309] dark:text-[#F59E0B]">{searchError}</div>
      )}

      {showDropdown && (
        <div className="absolute z-40 left-0 right-0 mt-1 border border-[#D8CEBC] dark:border-[#342E27] rounded-md bg-white dark:bg-[#1B1815] shadow-md max-h-60 overflow-y-auto divide-y divide-[#EFE9DC] dark:divide-[#2A2520]">
          {googleSuggestions.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[10px] font-medium text-[#7C7163] dark:text-[#8F867A] bg-[#F3EFE6]/60 dark:bg-[#151310] flex items-center justify-between">
                <span>Live Google Maps Places</span>
                <span>Auto coordinates & timezone</span>
              </div>
              {googleSuggestions.map((s, idx) => {
                const pred = s.placePrediction;
                if (!pred) return null;
                return (
                  <button
                    type="button"
                    key={pred.placeId || idx}
                    onClick={() => handleSelectGooglePrediction(s)}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-[#F3EFE6] dark:hover:bg-[#24201C] flex items-center gap-2 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#9A3412] dark:text-[#F59E0B] shrink-0" />
                    <span className="font-medium text-[#1C1917] dark:text-[#F2EDE4] truncate">
                      {pred.text.toString()}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {localCities.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[10px] font-medium text-[#7C7163] dark:text-[#8F867A] bg-[#F3EFE6]/60 dark:bg-[#151310]">
                Built-in City Gazetteer
              </div>
              {localCities.map((c) => (
                <button
                  type="button"
                  key={`${c.name}-${c.country}`}
                  onClick={() => {
                    onSelect({
                      placeName: `${c.name}, ${c.country}`,
                      latitude: c.latitude,
                      longitude: c.longitude,
                      timezone: c.timezone,
                    });
                    setQueryText('');
                    setOpen(false);
                    setStatusMessage(`Selected: ${c.name}, ${c.country} (${c.timezone})`);
                  }}
                  className="w-full px-3 py-2 text-left text-xs hover:bg-[#F3EFE6] dark:hover:bg-[#24201C] flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="font-medium text-[#1C1917] dark:text-[#F2EDE4] truncate">
                    {c.name}, {c.state}, {c.country}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-[#6B6257] dark:text-[#A39A8E] whitespace-nowrap shrink-0">
                    {c.latitude.toFixed(2)}°, {c.longitude.toFixed(2)}° · {c.timezone}
                  </span>
                </button>
              ))}
            </div>
          )}

          {isSearching && googleSuggestions.length === 0 && localCities.length === 0 && (
            <div className="px-3 py-3 text-xs text-[#6B6257] dark:text-[#A39A8E] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Searching places...</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
