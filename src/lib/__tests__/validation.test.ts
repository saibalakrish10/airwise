import { describe, expect, it } from "vitest";
import {
  aqiQuerySchema,
  citySearchQuerySchema,
  householdProfileSchema,
} from "../validation";

describe("validation schemas", () => {
  it("rejects out-of-range coordinates", () => {
    const invalid = aqiQuerySchema.safeParse({ lat: 120, lon: 77.2 });
    expect(invalid.success).toBe(false);
  });

  it("accepts valid Indian city coordinates", () => {
    const valid = aqiQuerySchema.safeParse({
      lat: "19.076",
      lon: "72.8777",
      city: "Mumbai",
      state: "Maharashtra",
    });
    expect(valid.success).toBe(true);
  });

  it("rejects overly short city search queries", () => {
    expect(citySearchQuerySchema.safeParse({ q: "a" }).success).toBe(false);
    expect(citySearchQuerySchema.safeParse({ q: "Pune" }).success).toBe(true);
  });

  it("validates household profile boundaries", () => {
    const valid = householdProfileSchema.safeParse({
      persona: "family_kids",
      householdSize: 4,
      hasYoungChildren: true,
      hasSeniorsOrAsthma: false,
      commuteMode: "public_transit",
      commuteDistanceKm: 14,
      hasAirPurifier: true,
      cookingFuel: "lpg_png",
    });
    expect(valid.success).toBe(true);

    const invalid = householdProfileSchema.safeParse({
      persona: "family_kids",
      householdSize: 0,
      hasYoungChildren: true,
      hasSeniorsOrAsthma: false,
      commuteMode: "public_transit",
      commuteDistanceKm: 14,
      hasAirPurifier: true,
      cookingFuel: "lpg_png",
    });
    expect(invalid.success).toBe(false);
  });
});

