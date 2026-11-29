"use client";

import { useEffect, useState } from "react";
import { Loader2, LocateFixed, MapPin, Search, X } from "lucide-react";
import { POPULAR_INDIAN_CITIES } from "@/lib/cities";
import type { IndianCity } from "@/lib/types";

interface LocationSelectorProps {
  selectedCity: IndianCity;
  onSelectCity: (city: IndianCity) => void;
  isLoadingAqi: boolean;
}

export function LocationSelector({
  selectedCity,
  onSelectCity,
  isLoadingAqi,
}: LocationSelectorProps) {
  const [isSearchingMode, setIsSearchingMode] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IndianCity[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/cities?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { cities: IndianCity[] };
          setResults(data.cities);
        }
      } catch {
        // Ignore aborted requests
      } finally {
        setIsSearching(false);
      }
    }, 240);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const visibleResults = query.trim().length < 2 ? [] : results;

  function handlePickCity(city: IndianCity) {
    onSelectCity(city);
    setQuery("");
    setResults([]);
    setIsSearchingMode(false);
    setGeoError(null);
  }

  function handleUseGps() {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError("Location access is unavailable in this browser.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        onSelectCity({
          name: "Current Location",
          state: "India",
          latitude: Number(position.coords.latitude.toFixed(4)),
          longitude: Number(position.coords.longitude.toFixed(4)),
        });
        setIsSearchingMode(false);
      },
      () => {
        setIsLocating(false);
        setGeoError("Location permission denied. Pick a city below.");
      },
      { timeout: 8000 }
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-700">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-stone-900">
                {selectedCity.name}
              </h1>
              <span className="text-sm text-stone-500">{selectedCity.state}</span>
            </div>
            <p className="text-xs text-stone-500">
              {selectedCity.latitude.toFixed(2)}°N, {selectedCity.longitude.toFixed(2)}°E
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSearchingMode((prev) => !prev)}
            aria-expanded={isSearchingMode}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800"
          >
            {isSearchingMode ? (
              <>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Close
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                Change Location
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleUseGps}
            disabled={isLocating || isLoadingAqi}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800 disabled:opacity-50"
          >
            {isLocating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Use GPS
          </button>
        </div>
      </div>

      {isSearchingMode && (
        <div className="relative rounded-xl border border-stone-200 bg-stone-50/70 p-3 space-y-2.5 transition-all">
          <div className="relative">
            <label htmlFor="indian-city-search" className="sr-only">
              Search any Indian city or town
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              id="indian-city-search"
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any city in India (Delhi, Pune, Jaipur, Patna...)"
              aria-autocomplete="list"
              aria-controls="city-search-results"
              className="w-full rounded-lg border border-stone-200 bg-white py-2 pl-9 pr-9 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none"
            />
            {isSearching && (
              <Loader2
                className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-stone-500"
                aria-label="Searching Indian cities"
              />
            )}
          </div>

          {visibleResults.length > 0 && (
            <ul
              id="city-search-results"
              role="listbox"
              aria-label="Matching Indian cities"
              className="max-h-48 overflow-y-auto rounded-lg border border-stone-200 bg-white p-1 shadow-sm"
            >
              {visibleResults.map((city) => (
                <li key={`${city.name}-${city.latitude}-${city.longitude}`}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={city.name === selectedCity.name}
                    onClick={() => handlePickCity(city)}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm text-stone-800 hover:bg-stone-100 focus-visible:bg-stone-100 focus-visible:outline-none"
                  >
                    <span className="font-medium">{city.name}</span>
                    <span className="text-xs text-stone-500">{city.state}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-1.5" aria-label="Popular Indian cities">
            {POPULAR_INDIAN_CITIES.slice(0, 8).map((city) => {
              const active =
                city.name === selectedCity.name &&
                Math.abs(city.latitude - selectedCity.latitude) < 0.05;
              return (
                <button
                  key={city.name}
                  type="button"
                  onClick={() => handlePickCity(city)}
                  aria-pressed={active}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-stone-900 text-white"
                      : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {city.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {geoError && (
        <p role="alert" className="text-xs text-stone-700 bg-stone-100 rounded-lg px-3 py-2">
          {geoError}
        </p>
      )}
    </div>
  );
}
