import dns from "node:dns";
import { POPULAR_INDIAN_CITIES } from "./cities";
import { calculateIndianNaqi } from "./naqi";
import type {
  AirQualitySnapshot,
  AirWindow,
  HourlyForecastPoint,
  IndianCity,
  PollutantReadings,
} from "./types";

try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Ignore if unsupported by runtime
}

const OPEN_METEO_GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const OPEN_METEO_AQI_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

interface OpenMeteoGeocodeResponse {
  results?: Array<{
    name?: string;
    admin1?: string;
    country_code?: string;
    latitude?: number;
    longitude?: number;
  }>;
}

interface OpenMeteoAqiResponse {
  current?: {
    time?: string;
    pm10?: number | null;
    pm2_5?: number | null;
    carbon_monoxide?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    ozone?: number | null;
    european_aqi?: number | null;
    us_aqi?: number | null;
  };
  hourly?: {
    time?: string[];
    pm10?: Array<number | null>;
    pm2_5?: Array<number | null>;
  };
}

export function formatIstTimestamp(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatHourLabel(isoLocalTime: string): { label: string; hour: number } {
  // Open-Meteo with timezone=Asia/Kolkata returns strings like "2026-11-27T14:00"
  const match = isoLocalTime.match(/T(\d{2}):(\d{2})/);
  const hour24 = match ? Number.parseInt(match[1], 10) : 0;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return {
    label: `${hour12}:00 ${suffix}`,
    hour: hour24,
  };
}

export function computeRollingWindows(hourly: HourlyForecastPoint[]): {
  cleanestWindow: AirWindow | null;
  peakSmogWindow: AirWindow | null;
} {
  if (hourly.length < 3) {
    return { cleanestWindow: null, peakSmogWindow: null };
  }

  let cleanestWindow: AirWindow | null = null;
  let peakSmogWindow: AirWindow | null = null;

  for (let i = 0; i <= hourly.length - 3; i += 1) {
    const slice = hourly.slice(i, i + 3);
    const avgNaqi = Math.round(
      slice.reduce((sum, item) => sum + item.naqi, 0) / slice.length
    );
    const avgPm25 = Number(
      (slice.reduce((sum, item) => sum + item.pm25, 0) / slice.length).toFixed(1)
    );

    const candidate: AirWindow = {
      startLabel: slice[0].timeIstLabel,
      endLabel: slice[slice.length - 1].timeIstLabel,
      avgNaqi,
      avgPm25,
    };

    if (!cleanestWindow || candidate.avgNaqi < cleanestWindow.avgNaqi) {
      cleanestWindow = candidate;
    }
    if (!peakSmogWindow || candidate.avgNaqi > peakSmogWindow.avgNaqi) {
      peakSmogWindow = candidate;
    }
  }

  return { cleanestWindow, peakSmogWindow };
}

export async function searchIndianCities(query: string): Promise<IndianCity[]> {
  const trimmed = query.trim();
  const localMatches = POPULAR_INDIAN_CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(trimmed.toLowerCase()) ||
      c.state.toLowerCase().includes(trimmed.toLowerCase())
  );

  try {
    const url = new URL(OPEN_METEO_GEOCODE_URL);
    url.searchParams.set("name", trimmed);
    url.searchParams.set("count", "8");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");
    url.searchParams.set("countryCode", "IN");

    const response = await fetch(url.toString(), {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return localMatches;
    }

    const payload = (await response.json()) as OpenMeteoGeocodeResponse;
    const remote: IndianCity[] = (payload.results ?? [])
      .filter(
        (item) =>
          typeof item.name === "string" &&
          typeof item.latitude === "number" &&
          typeof item.longitude === "number"
      )
      .map((item) => ({
        name: item.name as string,
        state: item.admin1 ?? "India",
        latitude: Number((item.latitude as number).toFixed(4)),
        longitude: Number((item.longitude as number).toFixed(4)),
      }));

    if (remote.length === 0) {
      return localMatches;
    }

    const deduped = new Map<string, IndianCity>();
    for (const city of [...remote, ...localMatches]) {
      const key = `${city.name.toLowerCase()}-${city.state.toLowerCase()}`;
      if (!deduped.has(key)) {
        deduped.set(key, city);
      }
    }
    return Array.from(deduped.values()).slice(0, 8);
  } catch {
    return localMatches;
  }
}

export function parseOpenMeteoAirQuality(
  payload: OpenMeteoAqiResponse,
  meta: {
    latitude: number;
    longitude: number;
    locationLabel: string;
    stateLabel: string;
    now?: Date;
  }
): AirQualitySnapshot {
  const now = meta.now ?? new Date();
  const currentRaw = payload.current ?? {};

  const current: PollutantReadings = {
    pm25: typeof currentRaw.pm2_5 === "number" ? Number(currentRaw.pm2_5.toFixed(1)) : null,
    pm10: typeof currentRaw.pm10 === "number" ? Number(currentRaw.pm10.toFixed(1)) : null,
    no2:
      typeof currentRaw.nitrogen_dioxide === "number"
        ? Number(currentRaw.nitrogen_dioxide.toFixed(1))
        : null,
    so2:
      typeof currentRaw.sulphur_dioxide === "number"
        ? Number(currentRaw.sulphur_dioxide.toFixed(1))
        : null,
    coUgM3:
      typeof currentRaw.carbon_monoxide === "number"
        ? Number(currentRaw.carbon_monoxide.toFixed(1))
        : null,
    o3: typeof currentRaw.ozone === "number" ? Number(currentRaw.ozone.toFixed(1)) : null,
    europeanAqi:
      typeof currentRaw.european_aqi === "number"
        ? Math.round(currentRaw.european_aqi)
        : null,
    usAqi: typeof currentRaw.us_aqi === "number" ? Math.round(currentRaw.us_aqi) : null,
  };

  const naqi = calculateIndianNaqi(current);

  const times = payload.hourly?.time ?? [];
  const pm25Series = payload.hourly?.pm2_5 ?? [];
  const pm10Series = payload.hourly?.pm10 ?? [];

  const currentTimePrefix = currentRaw.time?.slice(0, 13) ?? "";
  let startIndex = times.findIndex((t) => t.slice(0, 13) >= currentTimePrefix);
  if (startIndex < 0) {
    startIndex = 0;
  }

  const hourly: HourlyForecastPoint[] = [];
  for (let i = startIndex; i < Math.min(times.length, startIndex + 24); i += 1) {
    const pm25 = typeof pm25Series[i] === "number" ? Number((pm25Series[i] as number).toFixed(1)) : 0;
    const pm10 = typeof pm10Series[i] === "number" ? Number((pm10Series[i] as number).toFixed(1)) : 0;
    const hourNaqi = calculateIndianNaqi({
      pm25,
      pm10,
      no2: null,
      so2: null,
      coUgM3: null,
      o3: null,
      europeanAqi: null,
      usAqi: null,
    });
    const { label, hour } = formatHourLabel(times[i]);
    hourly.push({
      timeIso: times[i],
      timeIstLabel: label,
      hourIst: hour,
      pm25,
      pm10,
      naqi: hourNaqi.index,
      category: hourNaqi.category,
    });
  }

  const { cleanestWindow, peakSmogWindow } = computeRollingWindows(hourly);

  return {
    locationLabel: meta.locationLabel,
    stateLabel: meta.stateLabel,
    latitude: meta.latitude,
    longitude: meta.longitude,
    fetchedAtIso: now.toISOString(),
    fetchedAtIst: formatIstTimestamp(now),
    sourceName: "Open-Meteo Air Quality API (CAMS Global / ECMWF)",
    sourceUrl: "https://open-meteo.com/en/docs/air-quality-api",
    methodologyNote:
      "Open-Meteo CAMS/ECMWF modeled pollutant concentrations are converted to an estimated CPCB-style NAQI (0–500). This is not a CPCB monitoring-station reading.",
    current,
    naqi,
    hourly,
    cleanestWindow,
    peakSmogWindow,
  };
}

export async function fetchLiveAirQuality(params: {
  latitude: number;
  longitude: number;
  locationLabel: string;
  stateLabel: string;
}): Promise<AirQualitySnapshot> {
  const url = new URL(OPEN_METEO_AQI_URL);
  url.searchParams.set("latitude", String(params.latitude));
  url.searchParams.set("longitude", String(params.longitude));
  url.searchParams.set(
    "current",
    "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,european_aqi,us_aqi"
  );
  url.searchParams.set("hourly", "pm10,pm2_5");
  url.searchParams.set("timezone", "Asia/Kolkata");
  url.searchParams.set("forecast_days", "2");

  const response = await fetch(url.toString(), {
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo Air Quality API returned HTTP ${response.status}`);
  }

  const payload = (await response.json()) as OpenMeteoAqiResponse;
  if (!payload.current) {
    throw new Error("Open-Meteo Air Quality API returned empty current readings");
  }

  return parseOpenMeteoAirQuality(payload, params);
}

