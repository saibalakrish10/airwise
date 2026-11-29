import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getHealth } from "../health/route";
import { GET as getCities } from "../cities/route";
import { GET as getAqi } from "../aqi/route";
import { POST as postAssistant } from "../assistant/route";
import { POST as postChat } from "../chat/route";
import { EVALUATOR_PRESETS } from "@/lib/cities";

const SAMPLE_SNAPSHOT = {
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
    pm25: 140,
    pm10: 210,
    no2: 65,
    so2: 14,
    coUgM3: 1200,
    o3: 42,
    europeanAqi: 100,
    usAqi: 195,
  },
  naqi: {
    index: 316,
    category: "Very Poor" as const,
    dominantPollutant: "PM2.5",
    healthStatement: "Respiratory illness risk on prolonged exposure.",
    subIndices: { "PM2.5": 316, PM10: 173 },
  },
  hourly: [],
  cleanestWindow: {
    startLabel: "1:00 PM",
    endLabel: "3:00 PM",
    avgNaqi: 210,
    avgPm25: 93,
  },
  peakSmogWindow: {
    startLabel: "7:00 AM",
    endLabel: "9:00 AM",
    avgNaqi: 345,
    avgPm25: 180,
  },
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("API Route Handlers", () => {
  it("GET /api/health returns service readiness", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const json = (await res.json()) as { status: string; service: string };
    expect(json.status).toBe("ok");
    expect(json.service).toBe("aire-urban-air-assistant");
  });

  it("GET /api/cities returns curated cities when q is omitted and rejects 1-char queries", async () => {
    const defaultRes = await getCities(new NextRequest("http://localhost/api/cities"));
    expect(defaultRes.status).toBe(200);
    const defaultJson = (await defaultRes.json()) as { cities: Array<{ name: string }> };
    expect(defaultJson.cities.length).toBeGreaterThan(5);

    const shortRes = await getCities(new NextRequest("http://localhost/api/cities?q=a"));
    expect(shortRes.status).toBe(400);
  });

  it("GET /api/aqi validates coordinates and parses mocked Open-Meteo response", async () => {
    const badRes = await getAqi(new NextRequest("http://localhost/api/aqi?lat=999&lon=77"));
    expect(badRes.status).toBe(400);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          current: {
            time: "2026-11-27T14:00",
            pm2_5: 85,
            pm10: 140,
            nitrogen_dioxide: 45,
            sulphur_dioxide: 10,
            carbon_monoxide: 900,
            ozone: 50,
          },
          hourly: {
            time: ["2026-11-27T14:00", "2026-11-27T15:00", "2026-11-27T16:00"],
            pm2_5: [85, 75, 95],
            pm10: [140, 120, 150],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const okRes = await getAqi(
      new NextRequest(
        "http://localhost/api/aqi?lat=28.6139&lon=77.209&city=New%20Delhi&state=Delhi"
      )
    );
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as {
      snapshot: { locationLabel: string; naqi: { index: number; category: string } };
    };
    expect(okJson.snapshot.locationLabel).toBe("New Delhi");
    expect(okJson.snapshot.naqi.index).toBeGreaterThan(100);
  });

  it("POST /api/assistant validates payload and returns structured plan", async () => {
    const badRes = await postAssistant(
      new NextRequest("http://localhost/api/assistant", {
        method: "POST",
        body: JSON.stringify({ invalid: true }),
      })
    );
    expect(badRes.status).toBe(400);

    vi.stubEnv("GEMINI_API_KEY", "");
    const okRes = await postAssistant(
      new NextRequest("http://localhost/api/assistant", {
        method: "POST",
        body: JSON.stringify({
          airQuality: SAMPLE_SNAPSHOT,
          profile: EVALUATOR_PRESETS[0].profile,
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as {
      plan: { dailyRoutines: unknown[]; indoorGuidance: unknown[]; sustainableAlternatives: unknown[] };
    };
    expect(okJson.plan.dailyRoutines.length).toBeGreaterThanOrEqual(3);
    expect(okJson.plan.indoorGuidance.length).toBeGreaterThanOrEqual(3);
    expect(okJson.plan.sustainableAlternatives.length).toBeGreaterThanOrEqual(2);
  });

  it("POST /api/chat rejects empty questions and answers grounded queries", async () => {
    const badRes = await postChat(
      new NextRequest("http://localhost/api/chat", {
        method: "POST",
        body: JSON.stringify({
          airQuality: SAMPLE_SNAPSHOT,
          profile: EVALUATOR_PRESETS[0].profile,
          message: "?",
          history: [],
        }),
      })
    );
    expect(badRes.status).toBe(400);

    vi.stubEnv("GEMINI_API_KEY", "");
    const okRes = await postChat(
      new NextRequest("http://localhost/api/chat", {
        method: "POST",
        body: JSON.stringify({
          airQuality: SAMPLE_SNAPSHOT,
          profile: EVALUATOR_PRESETS[0].profile,
          message: "Should kids play outside at 5 PM?",
          history: [],
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as { reply: string; timestampIst: string };
    expect(okJson.reply).toContain("New Delhi");
    expect(okJson.timestampIst).toBeTruthy();
  });
});

