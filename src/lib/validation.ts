import { z } from "zod";

export const citySearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters to search an Indian city")
    .max(80, "Search query is too long"),
});

export const aqiQuerySchema = z.object({
  lat: z.coerce
    .number()
    .min(-90, "Invalid latitude")
    .max(90, "Invalid latitude"),
  lon: z.coerce
    .number()
    .min(-180, "Invalid longitude")
    .max(180, "Invalid longitude"),
  city: z.string().trim().min(1).max(100).default("Selected Location"),
  state: z.string().trim().max(100).default("India"),
});

export const householdProfileSchema = z.object({
  persona: z.enum(["family_kids", "commuter", "senior_care", "student_active"]),
  householdSize: z.number().int().min(1).max(20),
  hasYoungChildren: z.boolean(),
  hasSeniorsOrAsthma: z.boolean(),
  commuteMode: z.enum([
    "car_solo",
    "two_wheeler",
    "public_transit",
    "walk_cycle",
    "work_from_home",
  ]),
  commuteDistanceKm: z.number().min(0).max(200),
  hasAirPurifier: z.boolean(),
  cookingFuel: z.enum(["lpg_png", "electric_induction", "solid_biomass"]),
  notes: z.string().trim().max(400).optional(),
});

const airWindowSchema = z
  .object({
    startLabel: z.string(),
    endLabel: z.string(),
    avgNaqi: z.number(),
    avgPm25: z.number(),
  })
  .nullable();

export const airQualitySnapshotSchema = z.object({
  locationLabel: z.string().min(1).max(120),
  stateLabel: z.string().max(120),
  latitude: z.number(),
  longitude: z.number(),
  fetchedAtIso: z.string(),
  fetchedAtIst: z.string(),
  sourceName: z.string(),
  sourceUrl: z.string(),
  methodologyNote: z.string(),
  current: z.object({
    pm25: z.number().nullable(),
    pm10: z.number().nullable(),
    no2: z.number().nullable(),
    so2: z.number().nullable(),
    coUgM3: z.number().nullable(),
    o3: z.number().nullable(),
    europeanAqi: z.number().nullable(),
    usAqi: z.number().nullable(),
  }),
  naqi: z.object({
    index: z.number(),
    category: z.enum([
      "Good",
      "Satisfactory",
      "Moderate",
      "Poor",
      "Very Poor",
      "Severe",
    ]),
    dominantPollutant: z.string(),
    healthStatement: z.string(),
    subIndices: z.record(z.string(), z.number()),
  }),
  hourly: z
    .array(
      z.object({
        timeIso: z.string(),
        timeIstLabel: z.string(),
        hourIst: z.number(),
        pm25: z.number(),
        pm10: z.number(),
        naqi: z.number(),
        category: z.enum([
          "Good",
          "Satisfactory",
          "Moderate",
          "Poor",
          "Very Poor",
          "Severe",
        ]),
      })
    )
    .max(48),
  cleanestWindow: airWindowSchema,
  peakSmogWindow: airWindowSchema,
});

export const assistantRequestSchema = z.object({
  airQuality: airQualitySnapshotSchema,
  profile: householdProfileSchema,
});

export const chatRequestSchema = z.object({
  airQuality: airQualitySnapshotSchema,
  profile: householdProfileSchema,
  message: z
    .string()
    .trim()
    .min(2, "Please enter a question")
    .max(500, "Question must be 500 characters or fewer"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1500),
      })
    )
    .max(10)
    .default([]),
});

