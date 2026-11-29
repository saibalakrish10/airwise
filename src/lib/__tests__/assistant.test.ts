import { describe, expect, it } from "vitest";
import { EVALUATOR_PRESETS } from "../cities";
import { buildFallbackPlan } from "../gemini-assistant";
import type { AirQualitySnapshot } from "../types";

const SAMPLE_SNAPSHOT: AirQualitySnapshot = {
  locationLabel: "New Delhi",
  stateLabel: "Delhi",
  latitude: 28.6139,
  longitude: 77.209,
  fetchedAtIso: "2026-11-27T08:30:00.000Z",
  fetchedAtIst: "27 Nov 2026, 2:00 pm",
  sourceName: "Open-Meteo Air Quality API (CAMS Global / ECMWF)",
  sourceUrl: "https://open-meteo.com/en/docs/air-quality-api",
  methodologyNote: "CPCB NAQI",
  current: {
    pm25: 165,
    pm10: 250,
    no2: 72,
    so2: 15,
    coUgM3: 1500,
    o3: 48,
    europeanAqi: 120,
    usAqi: 215,
  },
  naqi: {
    index: 335,
    category: "Very Poor",
    dominantPollutant: "PM2.5",
    healthStatement: "Respiratory illness risk on prolonged exposure.",
    subIndices: { "PM2.5": 335, PM10: 200 },
  },
  hourly: [],
  cleanestWindow: {
    startLabel: "1:00 PM",
    endLabel: "3:00 PM",
    avgNaqi: 240,
    avgPm25: 102,
  },
  peakSmogWindow: {
    startLabel: "7:00 AM",
    endLabel: "9:00 AM",
    avgNaqi: 365,
    avgPm25: 205,
  },
};

describe("buildFallbackPlan personalization", () => {
  it("tailors guidance differently for purifier vs non-purifier households", () => {
    const withPurifier = buildFallbackPlan(
      SAMPLE_SNAPSHOT,
      EVALUATOR_PRESETS[0].profile,
      "Test fallback"
    );
    const withoutPurifier = buildFallbackPlan(
      SAMPLE_SNAPSHOT,
      EVALUATOR_PRESETS[1].profile,
      "Test fallback"
    );

    expect(withPurifier.urgencyLevel).toBe("critical");
    expect(withPurifier.indoorGuidance[0].title).toContain("HEPA Purifier");
    expect(withoutPurifier.indoorGuidance[0].title).toContain("DIY Low-Cost");
    expect(withPurifier.dataCitation).toContain("335");
  });
});

