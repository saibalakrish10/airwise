import type { NaqiCategory, NaqiResult, PollutantReadings } from "./types";

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

/**
 * Official Indian CPCB National Air Quality Index (NAQI) 24-hr / 8-hr pollutant breakpoints.
 * Concentrations are in ug/m3 except CO which is in mg/m3.
 */
const PM25_BREAKPOINTS: Breakpoint[] = [
  { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
  { cLow: 30.001, cHigh: 60, iLow: 51, iHigh: 100 },
  { cLow: 60.001, cHigh: 90, iLow: 101, iHigh: 200 },
  { cLow: 90.001, cHigh: 120, iLow: 201, iHigh: 300 },
  { cLow: 120.001, cHigh: 250, iLow: 301, iHigh: 400 },
  { cLow: 250.001, cHigh: 500, iLow: 401, iHigh: 500 },
];

const PM10_BREAKPOINTS: Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 50.001, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 100.001, cHigh: 250, iLow: 101, iHigh: 200 },
  { cLow: 250.001, cHigh: 350, iLow: 201, iHigh: 300 },
  { cLow: 350.001, cHigh: 430, iLow: 301, iHigh: 400 },
  { cLow: 430.001, cHigh: 600, iLow: 401, iHigh: 500 },
];

const NO2_BREAKPOINTS: Breakpoint[] = [
  { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
  { cLow: 40.001, cHigh: 80, iLow: 51, iHigh: 100 },
  { cLow: 80.001, cHigh: 180, iLow: 101, iHigh: 200 },
  { cLow: 180.001, cHigh: 280, iLow: 201, iHigh: 300 },
  { cLow: 280.001, cHigh: 400, iLow: 301, iHigh: 400 },
  { cLow: 400.001, cHigh: 600, iLow: 401, iHigh: 500 },
];

const SO2_BREAKPOINTS: Breakpoint[] = [
  { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
  { cLow: 40.001, cHigh: 80, iLow: 51, iHigh: 100 },
  { cLow: 80.001, cHigh: 380, iLow: 101, iHigh: 200 },
  { cLow: 380.001, cHigh: 800, iLow: 201, iHigh: 300 },
  { cLow: 800.001, cHigh: 1600, iLow: 301, iHigh: 400 },
  { cLow: 1600.001, cHigh: 2400, iLow: 401, iHigh: 500 },
];

const O3_BREAKPOINTS: Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 50.001, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 100.001, cHigh: 168, iLow: 101, iHigh: 200 },
  { cLow: 168.001, cHigh: 208, iLow: 201, iHigh: 300 },
  { cLow: 208.001, cHigh: 748, iLow: 301, iHigh: 400 },
  { cLow: 748.001, cHigh: 1000, iLow: 401, iHigh: 500 },
];

const CO_MG_BREAKPOINTS: Breakpoint[] = [
  { cLow: 0, cHigh: 1.0, iLow: 0, iHigh: 50 },
  { cLow: 1.001, cHigh: 2.0, iLow: 51, iHigh: 100 },
  { cLow: 2.001, cHigh: 10.0, iLow: 101, iHigh: 200 },
  { cLow: 10.001, cHigh: 17.0, iLow: 201, iHigh: 300 },
  { cLow: 17.001, cHigh: 34.0, iLow: 301, iHigh: 400 },
  { cLow: 34.001, cHigh: 50.0, iLow: 401, iHigh: 500 },
];

export function computeSubIndex(value: number | null, breakpoints: Breakpoint[]): number | null {
  if (value === null || !Number.isFinite(value) || value < 0) {
    return null;
  }

  for (const bp of breakpoints) {
    if (value <= bp.cHigh) {
      const ratio = (bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow);
      return Math.round(bp.iLow + ratio * (value - bp.cLow));
    }
  }
  return 500;
}

export function classifyNaqi(index: number): {
  category: NaqiCategory;
  healthStatement: string;
} {
  if (index <= 50) {
    return {
      category: "Good",
      healthStatement: "Minimal impact. Ideal for outdoor activities and natural home ventilation.",
    };
  }
  if (index <= 100) {
    return {
      category: "Satisfactory",
      healthStatement: "Minor breathing discomfort to sensitive people; safe for most daily routines.",
    };
  }
  if (index <= 200) {
    return {
      category: "Moderate",
      healthStatement: "Breathing discomfort for people with asthma, heart conditions, children, and seniors.",
    };
  }
  if (index <= 300) {
    return {
      category: "Poor",
      healthStatement: "Breathing discomfort on prolonged exposure; shift strenuous outdoor activity indoors.",
    };
  }
  if (index <= 400) {
    return {
      category: "Very Poor",
      healthStatement: "Respiratory illness risk on prolonged exposure. Wear N95 outdoors and keep windows sealed.",
    };
  }
  return {
    category: "Severe",
    healthStatement: "Affects healthy people and seriously impacts vulnerable groups. Avoid outdoor exertion.",
  };
}

export function calculateIndianNaqi(readings: PollutantReadings): NaqiResult {
  const candidates: Array<{ label: string; value: number | null }> = [
    { label: "PM2.5", value: computeSubIndex(readings.pm25, PM25_BREAKPOINTS) },
    { label: "PM10", value: computeSubIndex(readings.pm10, PM10_BREAKPOINTS) },
    { label: "NO2", value: computeSubIndex(readings.no2, NO2_BREAKPOINTS) },
    { label: "SO2", value: computeSubIndex(readings.so2, SO2_BREAKPOINTS) },
    { label: "O3", value: computeSubIndex(readings.o3, O3_BREAKPOINTS) },
    {
      label: "CO",
      value: computeSubIndex(
        readings.coUgM3 !== null ? readings.coUgM3 / 1000 : null,
        CO_MG_BREAKPOINTS
      ),
    },
  ];

  const subIndices: Record<string, number> = {};
  let maxIndex = 0;
  let dominantPollutant = "PM2.5";

  for (const item of candidates) {
    if (item.value !== null) {
      subIndices[item.label] = item.value;
      if (item.value >= maxIndex) {
        maxIndex = item.value;
        dominantPollutant = item.label;
      }
    }
  }

  const { category, healthStatement } = classifyNaqi(maxIndex);
  return {
    index: maxIndex,
    category,
    dominantPollutant,
    healthStatement,
    subIndices,
  };
}

