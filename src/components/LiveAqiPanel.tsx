"use client";

import { useState } from "react";
import { Clock, Compass, RefreshCw, ShieldAlert, Sun, Wind } from "lucide-react";
import { LocationSelector } from "@/components/LocationSelector";
import { EVALUATOR_PRESETS } from "@/lib/cities";
import { getNaqiStyle } from "@/lib/severity-styles";
import type { AirQualitySnapshot, EvaluatorPreset, IndianCity } from "@/lib/types";

interface LiveAqiPanelProps {
  selectedCity: IndianCity;
  onSelectCity: (city: IndianCity) => void;
  activePresetId: string | null;
  onSelectPreset: (preset: EvaluatorPreset) => void;
  snapshot: AirQualitySnapshot | null;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOpenAiSpace: () => void;
  hasPlanReady: boolean;
}

export function LiveAqiPanel({
  selectedCity,
  onSelectCity,
  activePresetId,
  onSelectPreset,
  snapshot,
  isLoading,
  error,
  onRefresh,
  onOpenAiSpace,
  hasPlanReady,
}: LiveAqiPanelProps) {
  const [selectedHourIndex, setSelectedHourIndex] = useState<number | null>(null);

  const activeHour =
    snapshot && selectedHourIndex !== null && snapshot.hourly[selectedHourIndex]
      ? snapshot.hourly[selectedHourIndex]
      : snapshot?.hourly[0] ?? null;

  return (
    <section
      aria-labelledby="live-aqi-heading"
      className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7 shadow-xs space-y-6"
    >
      {/* Integrated Location Picker */}
      <LocationSelector
        selectedCity={selectedCity}
        onSelectCity={(city) => {
          setSelectedHourIndex(null);
          onSelectCity(city);
        }}
        isLoadingAqi={isLoading}
      />

      {/* Quick Bar directly under Location Status */}
      <div className="border-t border-stone-100 pt-3">
        <div className="flex flex-wrap items-center gap-2" aria-label="Quick lifestyle presets">
          <span className="text-[11px] font-medium text-stone-500 mr-1">Quick select:</span>
          {EVALUATOR_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedHourIndex(null);
                  onSelectPreset(preset);
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800 ${
                  active
                    ? "bg-stone-900 text-white"
                    : "border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                }`}
              >
                {preset.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Air Quality Body */}
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-stone-200 bg-stone-50 p-5 text-stone-800 flex items-center justify-between gap-4"
        >
          <div>
            <h2 id="live-aqi-heading" className="text-sm font-semibold">
              Unable to load live readings
            </h2>
            <p className="text-xs text-stone-600 mt-1">{error}</p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white hover:bg-stone-800"
          >
            Retry
          </button>
        </div>
      ) : !snapshot || isLoading ? (
        <div aria-live="polite" aria-busy="true" className="animate-pulse space-y-4">
          <div className="h-28 rounded-xl bg-stone-100" />
          <div className="grid grid-cols-3 gap-3">
            <div className="h-16 rounded-xl bg-stone-100" />
            <div className="h-16 rounded-xl bg-stone-100" />
            <div className="h-16 rounded-xl bg-stone-100" />
          </div>
        </div>
      ) : (
        <div aria-live="polite" className="space-y-5">
          {(() => {
            const style = getNaqiStyle(snapshot.naqi.category);
            const maxHourlyNaqi = Math.max(150, ...snapshot.hourly.map((h) => h.naqi));
            const pollutantCards = [
              { label: "PM2.5", value: snapshot.current.pm25, unit: "µg/m³" },
              { label: "PM10", value: snapshot.current.pm10, unit: "µg/m³" },
              { label: "NO₂", value: snapshot.current.no2, unit: "µg/m³" },
              { label: "O₃", value: snapshot.current.o3, unit: "µg/m³" },
              { label: "SO₂", value: snapshot.current.so2, unit: "µg/m³" },
              {
                label: "CO",
                value:
                  snapshot.current.coUgM3 !== null
                    ? Number((snapshot.current.coUgM3 / 1000).toFixed(2))
                    : null,
                unit: "mg/m³",
              },
            ];

            return (
              <>
                {/* Main Hero Status Card */}
                <div className={`rounded-xl border border-stone-200 ${style.surfaceClass} p-5`}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <h2 id="live-aqi-heading" className="text-xs font-medium text-stone-600">
                        Air Quality Index
                      </h2>
                      <div className="flex items-baseline gap-3">
                        <span className="text-5xl font-semibold tracking-tight text-stone-950">
                          {snapshot.naqi.index}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.badgeClass}`}
                        >
                          {snapshot.naqi.category}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600">
                        Primary pollutant:{" "}
                        <span className="font-medium text-stone-900">
                          {snapshot.naqi.dominantPollutant}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-col items-start sm:items-end justify-between gap-3 max-w-sm">
                      <p className="text-sm leading-relaxed text-stone-800 sm:text-right">
                        {snapshot.naqi.healthStatement}
                      </p>

                      {/* Small Pop-out Button for AI Space */}
                      <button
                        type="button"
                        onClick={onOpenAiSpace}
                        className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white shadow-xs transition-all hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                      >
                        <Compass className="h-3.5 w-3.5 text-stone-300" aria-hidden="true" />
                        {hasPlanReady ? "AI Space" : "Open AI Space"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Clean Pollutant Strip */}
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {pollutantCards.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-stone-200 bg-stone-50/50 p-3"
                    >
                      <div className="text-[11px] font-medium text-stone-500">{item.label}</div>
                      <div className="mt-1 text-base font-semibold text-stone-900">
                        {item.value !== null ? item.value : "—"}
                        <span className="ml-1 text-[10px] font-normal text-stone-500">
                          {item.unit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Timing Windows */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {snapshot.cleanestWindow && (
                    <div className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3.5">
                      <Sun className="h-4 w-4 shrink-0 text-stone-600 mt-0.5" aria-hidden="true" />
                      <div>
                        <div className="text-xs font-medium text-stone-500">
                          Cleanest window (next 24h)
                        </div>
                        <div className="text-sm font-semibold text-stone-900 mt-0.5">
                          {snapshot.cleanestWindow.startLabel} – {snapshot.cleanestWindow.endLabel}
                        </div>
                        <div className="text-xs text-stone-600 mt-0.5">
                          Avg AQI {snapshot.cleanestWindow.avgNaqi} • PM2.5{" "}
                          {snapshot.cleanestWindow.avgPm25} µg/m³
                        </div>
                      </div>
                    </div>
                  )}

                  {snapshot.peakSmogWindow && (
                    <div className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3.5">
                      <ShieldAlert
                        className="h-4 w-4 shrink-0 text-stone-600 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <div className="text-xs font-medium text-stone-500">
                          Peak smog window (next 24h)
                        </div>
                        <div className="text-sm font-semibold text-stone-900 mt-0.5">
                          {snapshot.peakSmogWindow.startLabel} – {snapshot.peakSmogWindow.endLabel}
                        </div>
                        <div className="text-xs text-stone-600 mt-0.5">
                          Avg AQI {snapshot.peakSmogWindow.avgNaqi} • PM2.5{" "}
                          {snapshot.peakSmogWindow.avgPm25} µg/m³
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Reactive 24-Hour Forecast */}
                {snapshot.hourly.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-stone-700 flex items-center gap-1.5">
                        <Wind className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
                        24-Hour Outlook
                      </span>
                      {activeHour && (
                        <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700">
                          {activeHour.timeIstLabel} • AQI {activeHour.naqi} ({activeHour.category}) •
                          PM2.5 {activeHour.pm25} µg/m³
                        </span>
                      )}
                    </div>

                    <div
                      className="grid grid-cols-12 sm:grid-cols-24 gap-1 items-end h-20 rounded-xl border border-stone-200 bg-stone-50/70 px-2.5 pt-3 pb-2"
                      role="group"
                      aria-label="Hourly air quality forecast"
                    >
                      {snapshot.hourly.slice(0, 24).map((point, index) => {
                        const barStyle = getNaqiStyle(point.category);
                        const heightPct = Math.max(
                          14,
                          Math.round((point.naqi / maxHourlyNaqi) * 100)
                        );
                        const isSelected = selectedHourIndex === index;
                        return (
                          <button
                            key={point.timeIso}
                            type="button"
                            onMouseEnter={() => setSelectedHourIndex(index)}
                            onFocus={() => setSelectedHourIndex(index)}
                            onClick={() => setSelectedHourIndex(index)}
                            aria-label={`${point.timeIstLabel}: AQI ${point.naqi}, ${point.category}`}
                            className="flex flex-col items-center justify-end h-full focus:outline-none"
                          >
                            <div
                              className={`w-full rounded-t transition-opacity ${barStyle.barClass} ${
                                isSelected ? "opacity-100 ring-1 ring-stone-900" : "opacity-80 hover:opacity-100"
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex justify-between text-[11px] text-stone-500 px-1">
                      <span>{snapshot.hourly[0]?.timeIstLabel}</span>
                      <span>
                        {snapshot.hourly[Math.floor(snapshot.hourly.length / 2)]?.timeIstLabel}
                      </span>
                      <span>{snapshot.hourly[snapshot.hourly.length - 1]?.timeIstLabel}</span>
                    </div>
                  </div>
                )}

                {/* Subtle Data Source & Timestamp Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-[11px] text-stone-500">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      Updated {snapshot.fetchedAtIst} IST
                    </span>
                    <span>
                      Source:{" "}
                      <a
                        href={snapshot.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="underline hover:text-stone-800"
                      >
                        Open-Meteo
                      </a>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={onRefresh}
                    className="inline-flex items-center gap-1 text-stone-600 hover:text-stone-900"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Refresh
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}
    </section>
  );
}
