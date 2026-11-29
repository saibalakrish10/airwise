import { GoogleGenAI, Type, type Schema } from "@google/genai";
import type {
  AirQualitySnapshot,
  AssistantPlanResponse,
  ChatMessage,
  HouseholdProfile,
} from "./types";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3-flash-preview";

const MODEL_CANDIDATES = Array.from(
  new Set([
    DEFAULT_MODEL,
    "gemini-3-flash-preview",
    "gemini-3.1-flash-lite-preview",
    "gemini-flash-latest",
    "gemini-3.8-flash",
  ])
);

const PLAN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    urgencyLevel: {
      type: Type.STRING,
      enum: ["low", "moderate", "high", "critical"],
    },
    dailyRoutines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          period: { type: Type.STRING, enum: ["Morning", "Afternoon", "Evening"] },
          timeWindow: { type: Type.STRING },
          recommendation: { type: Type.STRING },
          whyThisTime: { type: Type.STRING },
          emissionSavedHint: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ["high", "medium", "low"] },
        },
        required: [
          "period",
          "timeWindow",
          "recommendation",
          "whyThisTime",
          "emissionSavedHint",
          "priority",
        ],
      },
    },
    indoorGuidance: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          action: { type: Type.STRING },
          reason: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ["immediate", "daily", "preventive"] },
          costLevel: { type: Type.STRING, enum: ["Zero cost", "Low cost", "Equipment"] },
        },
        required: ["title", "action", "reason", "priority", "costLevel"],
      },
    },
    sustainableAlternatives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          currentHabit: { type: Type.STRING },
          suggestedAlternative: { type: Type.STRING },
          whyRecommended: { type: Type.STRING },
          directImpact: { type: Type.STRING },
          estimatedCo2SavedKgPerWeek: { type: Type.NUMBER },
          exposureReductionPercent: { type: Type.NUMBER },
        },
        required: [
          "currentHabit",
          "suggestedAlternative",
          "whyRecommended",
          "directImpact",
          "estimatedCo2SavedKgPerWeek",
          "exposureReductionPercent",
        ],
      },
    },
    maskAndHealthGuidance: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "summary",
    "urgencyLevel",
    "dailyRoutines",
    "indoorGuidance",
    "sustainableAlternatives",
    "maskAndHealthGuidance",
  ],
};

function describePersona(profile: HouseholdProfile): string {
  const personaMap: Record<HouseholdProfile["persona"], string> = {
    family_kids: "Family with children",
    commuter: "Daily working commuter",
    senior_care: "Household caring for senior citizens / respiratory-sensitive members",
    student_active: "Student / active outdoor schedule",
  };
  return personaMap[profile.persona];
}

function buildContextPrompt(
  airQuality: AirQualitySnapshot,
  profile: HouseholdProfile
): string {
  const hourlyPreview = airQuality.hourly
    .slice(0, 16)
    .map((h) => `${h.timeIstLabel}: NAQI ${h.naqi} (PM2.5 ${h.pm25} ug/m3)`)
    .join(" | ");

  return [
    `LOCATION: ${airQuality.locationLabel}, ${airQuality.stateLabel} (Lat ${airQuality.latitude}, Lon ${airQuality.longitude})`,
    `LIVE TIMESTAMP (IST): ${airQuality.fetchedAtIst}`,
    `DATA SOURCE: ${airQuality.sourceName}`,
    `ESTIMATED CPCB-STYLE NAQI: ${airQuality.naqi.index} (${airQuality.naqi.category}), Dominant Pollutant: ${airQuality.naqi.dominantPollutant}`,
    `POLLUTANTS: PM2.5=${airQuality.current.pm25 ?? "N/A"} ug/m3, PM10=${airQuality.current.pm10 ?? "N/A"} ug/m3, NO2=${airQuality.current.no2 ?? "N/A"} ug/m3, O3=${airQuality.current.o3 ?? "N/A"} ug/m3, SO2=${airQuality.current.so2 ?? "N/A"} ug/m3, CO=${airQuality.current.coUgM3 ?? "N/A"} ug/m3`,
    `CLEANEST 3-HOUR WINDOW (next 24h): ${
      airQuality.cleanestWindow
        ? `${airQuality.cleanestWindow.startLabel} to ${airQuality.cleanestWindow.endLabel} (avg NAQI ${airQuality.cleanestWindow.avgNaqi}, PM2.5 ${airQuality.cleanestWindow.avgPm25} ug/m3)`
        : "Unavailable"
    }`,
    `PEAK SMOG 3-HOUR WINDOW (next 24h): ${
      airQuality.peakSmogWindow
        ? `${airQuality.peakSmogWindow.startLabel} to ${airQuality.peakSmogWindow.endLabel} (avg NAQI ${airQuality.peakSmogWindow.avgNaqi}, PM2.5 ${airQuality.peakSmogWindow.avgPm25} ug/m3)`
        : "Unavailable"
    }`,
    `HOURLY CURVE: ${hourlyPreview}`,
    `HOUSEHOLD PROFILE:`,
    `- Persona: ${describePersona(profile)}`,
    `- Household Size: ${profile.householdSize}`,
    `- Young Children at home: ${profile.hasYoungChildren ? "Yes" : "No"}`,
    `- Seniors or Asthma/Respiratory sensitivity: ${profile.hasSeniorsOrAsthma ? "Yes" : "No"}`,
    `- Commute Mode & One-way Distance: ${profile.commuteMode} (${profile.commuteDistanceKm} km)`,
    `- Has HEPA Air Purifier: ${profile.hasAirPurifier ? "Yes" : "No"}`,
    `- Cooking Fuel: ${profile.cookingFuel}`,
    `- Extra User Notes: ${profile.notes?.trim() || "None"}`,
  ].join("\n");
}

export function buildFallbackPlan(
  airQuality: AirQualitySnapshot,
  profile: HouseholdProfile,
  reason: string
): AssistantPlanResponse {
  const index = airQuality.naqi.index;
  const urgencyLevel: AssistantPlanResponse["urgencyLevel"] =
    index > 300 ? "critical" : index > 200 ? "high" : index > 100 ? "moderate" : "low";

  const cleanText = airQuality.cleanestWindow
    ? `${airQuality.cleanestWindow.startLabel}–${airQuality.cleanestWindow.endLabel} (avg NAQI ${airQuality.cleanestWindow.avgNaqi})`
    : "mid-afternoon (1:00 PM–4:00 PM)";
  const peakText = airQuality.peakSmogWindow
    ? `${airQuality.peakSmogWindow.startLabel}–${airQuality.peakSmogWindow.endLabel} (avg NAQI ${airQuality.peakSmogWindow.avgNaqi})`
    : "early morning & late evening";

  const vulnerable = profile.hasYoungChildren || profile.hasSeniorsOrAsthma;

  return {
    generatedBy: "fallback",
    modelUsed: "deterministic-safety-engine",
    fallbackReason: reason,
    summary: `In ${airQuality.locationLabel}, the estimated CPCB-style NAQI is ${index} (${airQuality.naqi.category}, led by ${airQuality.naqi.dominantPollutant}). ${
      vulnerable
        ? "Because your household includes vulnerable members, keep outdoor exertion minimal outside the cleanest afternoon window and focus on sealing & filtering indoor air."
        : "Schedule essential outdoor errands in the lowest-smog window and shift travel away from solo combustion vehicles."
    }`,
    urgencyLevel,
    dailyRoutines: [
      {
        period: "Morning",
        timeWindow: "6:00 AM – 10:30 AM",
        recommendation:
          index > 200
            ? "Skip early-morning outdoor walks or playground visits; keep school drop-off carpools with windows closed and AC on recirculate."
            : "Wear a snug mask for morning transit and avoid high-traffic arterial roads.",
        whyThisTime: `Winter thermal inversion traps PM2.5 close to the ground in the morning; peak smog hits around ${peakText}.`,
        emissionSavedHint: "Combining school + work drop-off avoids 1 cold-start vehicle trip.",
        priority: "high",
      },
      {
        period: "Afternoon",
        timeWindow: cleanText,
        recommendation:
          index > 300
            ? "Even in the cleanest window, limit outdoor errands to essential trips with an N95 mask; run brief 10-minute cross-ventilation only if indoor cooking smoke accumulates."
            : "Use this cleanest 3-hour window for short outdoor errands, controlled cross-ventilation, or light outdoor time.",
        whyThisTime:
          "Boundary-layer mixing is highest in the afternoon, dispersing trapped surface particulate matter.",
        emissionSavedHint: "Batch errands into a single loop to cut stop-and-go tailpipe emissions.",
        priority: "medium",
      },
      {
        period: "Evening",
        timeWindow: "5:30 PM – 10:00 PM",
        recommendation: vulnerable
          ? "Move children's play and senior evening walks indoors; keep exterior doors sealed with wet-towel door-gap strips if gaps exist."
          : "Avoid outdoor jogging near traffic after sunset and complete errands before 6 PM.",
        whyThisTime:
          "Cooling evening temperatures rapidly shrink the mixing layer, causing PM2.5 and NO2 from evening rush hour to spike.",
        emissionSavedHint: "Shifting 1 evening errand to daytime or delivery consolidation cuts peak-hour idling.",
        priority: "high",
      },
    ],
    indoorGuidance: [
      {
        title: profile.hasAirPurifier
          ? "Optimize HEPA Purifier Placement & Recirculation"
          : "DIY Low-Cost Indoor Filtration & Door Sealing",
        action: profile.hasAirPurifier
          ? "Run the HEPA purifier in the main bedroom/living room with doors closed on high for 45 mins before sleep, then medium overnight."
          : "Seal under-door gaps with damp draft stoppers, switch dry sweeping to wet mopping twice daily, and consider a box-fan + MERV-13 filter setup.",
        reason: `Outdoor PM2.5 is ${airQuality.current.pm25 ?? "elevated"} ug/m3; preventing infiltration and re-suspension of settled dust cuts indoor exposure dramatically.`,
        priority: "immediate",
        costLevel: profile.hasAirPurifier ? "Zero cost" : "Low cost",
      },
      {
        title: "Kitchen Exhaust & Zero-Smoke Cooking Habits",
        action: `Turn on chimney/exhaust fan 5 minutes before cooking on ${profile.cookingFuel.replace("_", "/")}, cover pots with lids, and avoid agarbatti/dhoop/candles during high-AQI days.`,
        reason:
          "Indoor combustion and frying spike ultrafine particles (PM2.5) 3–5x indoors when windows are shut for winter smog.",
        priority: "daily",
        costLevel: "Zero cost",
      },
      {
        title: "Balanced Role of Indoor Plants",
        action:
          "Keep low-maintenance plants (Areca Palm, Snake Plant) wiped clean of dust for humidity & visual comfort, while relying on source control and filtration for PM2.5.",
        reason:
          "Plants do not meaningfully remove PM2.5 particulates at room scale during severe smog; honest mitigation relies on sealing, wet mopping, and HEPA filtration.",
        priority: "preventive",
        costLevel: "Low cost",
      },
    ],
    sustainableAlternatives: [
      {
        currentHabit:
          profile.commuteMode === "car_solo"
            ? `Solo car commute (${profile.commuteDistanceKm} km each way)`
            : profile.commuteMode === "two_wheeler"
              ? `Open two-wheeler commute (${profile.commuteDistanceKm} km each way)`
              : "Separate daily shopping and commute trips",
        suggestedAlternative:
          profile.commuteMode === "car_solo"
            ? "Switch 3 days/week to Metro/bus or 3-person carpool + last-mile e-rickshaw"
            : profile.commuteMode === "two_wheeler"
              ? "Shift to Metro/AC bus on Poor+ AQI days and wear a certified N95 under helmet on short rides"
              : "Chain grocery, school, and pharmacy stops into one consolidated low-traffic loop",
        whyRecommended:
          "Reduces both community tailpipe PM2.5/NOx emissions and your personal respiratory dose along congested corridors.",
        directImpact:
          "Cuts per-person commute emissions by ~60–75% while lowering time spent in roadside exhaust plumes.",
        estimatedCo2SavedKgPerWeek: profile.commuteDistanceKm > 0 ? Math.max(4, Math.round(profile.commuteDistanceKm * 1.1)) : 6,
        exposureReductionPercent: profile.commuteMode === "two_wheeler" ? 55 : 40,
      },
      {
        currentHabit: "Unplanned outdoor ventilation & dry dusting",
        suggestedAlternative: `Ventilate strictly during ${cleanText} for 10–15 mins and switch to damp microfiber wiping`,
        whyRecommended:
          "Opening windows at peak smog pulls outdoor PM2.5 indoors, while dry brooming re-aerosolizes settled heavy dust.",
        directImpact:
          "Keeps indoor PM2.5 substantially lower without extra electricity spend.",
        estimatedCo2SavedKgPerWeek: 2,
        exposureReductionPercent: 35,
      },
    ],
    maskAndHealthGuidance: [
      index > 200
        ? "Use a well-fitted N95/FFP2 mask (no loose surgical/cloth masks) for any outdoor stay over 10 minutes."
        : "Keep an N95 mask handy near high-traffic junctions or construction zones.",
      vulnerable
        ? "Keep prescribed inhalers/spacers accessible and monitor children or seniors for wheezing, dry cough, or eye irritation."
        : "Stay hydrated and rinse face/nasal passages with clean water or saline after returning from traffic.",
    ],
    dataCitation: `${airQuality.sourceName} • Fetched ${airQuality.fetchedAtIst} IST • Estimated CPCB-style NAQI ${airQuality.naqi.index}`,
  };
}

export async function generatePersonalizedPlan(
  airQuality: AirQualitySnapshot,
  profile: HouseholdProfile
): Promise<AssistantPlanResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return buildFallbackPlan(
      airQuality,
      profile,
      "GEMINI_API_KEY is not configured in environment; showing grounded deterministic guidance."
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      "You are Airwise, an expert Indian urban air quality & public health assistant.",
      "Analyze the LIVE air quality data and household profile below, and generate practical, non-generic, scientifically accurate guidance tailored to Indian cities (winter smog, inversion, CPCB NAQI thresholds, Indian home layouts, metro/e-rickshaw/carpool options, LPG/PNG cooking, HEPA/DIY MERV-13).",
      "Rules:",
      "1. Never invent or alter the AQI/PM2.5 numbers—reference the exact numbers and windows provided.",
      "2. Explain WHY each recommendation is made and the DIRECT IMPACT of choices.",
      "3. Be scientifically honest: clearly state indoor plants alone cannot filter severe PM2.5; prioritize source control, timed ventilation, wet mopping, and filtration.",
      "4. Keep recommendations crisp, empathetic, and immediately actionable for this exact household.",
      "",
      buildContextPrompt(airQuality, profile),
    ].join("\n");

    let lastError: unknown;
    for (const modelName of MODEL_CANDIDATES) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            temperature: 0.35,
            responseMimeType: "application/json",
            responseSchema: PLAN_RESPONSE_SCHEMA,
          },
        });

        const text = response.text;
        if (!text) {
          throw new Error("Empty response from Gemini");
        }

        const parsed = JSON.parse(text) as Omit<
          AssistantPlanResponse,
          "generatedBy" | "modelUsed" | "dataCitation"
        >;

        return {
          ...parsed,
          generatedBy: "gemini",
          modelUsed: modelName,
          dataCitation: `${airQuality.sourceName} • Fetched ${airQuality.fetchedAtIst} IST • Estimated CPCB-style NAQI ${airQuality.naqi.index}`,
        };
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError instanceof Error ? lastError : new Error("All Gemini models failed");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gemini request failed";
    return buildFallbackPlan(
      airQuality,
      profile,
      `Gemini API fallback triggered (${message})`
    );
  }
}

export async function answerFollowUpQuestion(params: {
  airQuality: AirQualitySnapshot;
  profile: HouseholdProfile;
  message: string;
  history: ChatMessage[];
}): Promise<{ reply: string; generatedBy: "gemini" | "fallback"; modelUsed: string }> {
  const { airQuality, profile, message, history } = params;
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    const clean = airQuality.cleanestWindow
      ? `${airQuality.cleanestWindow.startLabel}–${airQuality.cleanestWindow.endLabel} (avg NAQI ${airQuality.cleanestWindow.avgNaqi})`
      : "mid-afternoon";
    return {
      generatedBy: "fallback",
      modelUsed: "deterministic-safety-engine",
      reply: `Based on modeled readings for ${airQuality.locationLabel} (estimated CPCB-style NAQI ${airQuality.naqi.index} — ${airQuality.naqi.category}, PM2.5 ${airQuality.current.pm25 ?? "N/A"} ug/m3 as of ${airQuality.fetchedAtIst}): regarding "${message}", prioritize scheduling outdoor exposure during the cleanest window (${clean}), keep N95 protection for traffic corridors, and minimize indoor combustion. (Configure GEMINI_API_KEY on the server for full conversational Gemini reasoning.)`,
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const historyTranscript = history
      .slice(-6)
      .map((item) => `${item.role === "user" ? "User" : "Assistant"}: ${item.content}`)
      .join("\n");

    const prompt = [
      "You are Airwise, an Urban Air Quality Assistant for Indian households.",
      "Answer the user's question concisely (3–6 short bullet points or 2 tight paragraphs), grounded strictly in the live data and household context below.",
      "Always explain *why* and the direct health/emission impact of the choice.",
      "",
      buildContextPrompt(airQuality, profile),
      historyTranscript ? `\nRECENT CHAT:\n${historyTranscript}` : "",
      `\nUSER QUESTION: ${message}`,
    ].join("\n");

    for (const modelName of MODEL_CANDIDATES) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            temperature: 0.4,
          },
        });

        const text = response.text?.trim();
        if (text) {
          return {
            reply: text,
            generatedBy: "gemini",
            modelUsed: modelName,
          };
        }
      } catch {
        // Try next candidate model on transient 503/404
      }
    }

    throw new Error("All Gemini chat models unavailable");
  } catch {
    return {
      generatedBy: "fallback",
      modelUsed: "deterministic-safety-engine",
      reply: `Modeled air quality for ${airQuality.locationLabel}: estimated CPCB-style NAQI is ${airQuality.naqi.index} (${airQuality.naqi.category}), dominant pollutant ${airQuality.naqi.dominantPollutant}. For your household (${describePersona(profile)}), keep high-exertion outdoor tasks out of peak smog hours (${airQuality.peakSmogWindow ? `${airQuality.peakSmogWindow.startLabel}–${airQuality.peakSmogWindow.endLabel}` : "morning/evening"}) and favor N95 filtration + transit shifts.`,
    };
  }
}

