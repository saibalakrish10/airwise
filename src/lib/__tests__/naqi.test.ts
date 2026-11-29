import { describe, expect, it } from "vitest";
import { calculateIndianNaqi, classifyNaqi } from "../naqi";

describe("calculateIndianNaqi", () => {
  it("computes Good category for low pollutant levels", () => {
    const result = calculateIndianNaqi({
      pm25: 15,
      pm10: 30,
      no2: 20,
      so2: 10,
      coUgM3: 500,
      o3: 25,
      europeanAqi: null,
      usAqi: null,
    });

    expect(result.index).toBe(30);
    expect(result.category).toBe("Good");
    expect(result.dominantPollutant).toBe("PM10");
  });

  it("identifies Severe category and PM2.5 dominance during winter smog", () => {
    const result = calculateIndianNaqi({
      pm25: 280,
      pm10: 340,
      no2: 95,
      so2: 18,
      coUgM3: 1800,
      o3: 40,
      europeanAqi: null,
      usAqi: null,
    });

    expect(result.index).toBeGreaterThan(400);
    expect(result.category).toBe("Severe");
    expect(result.dominantPollutant).toBe("PM2.5");
  });

  it("converts CO from ug/m3 to mg/m3 accurately", () => {
    const result = calculateIndianNaqi({
      pm25: null,
      pm10: null,
      no2: null,
      so2: null,
      coUgM3: 2000, // 2.0 mg/m3 -> CPCB NAQI 100
      o3: null,
      europeanAqi: null,
      usAqi: null,
    });

    expect(result.subIndices.CO).toBe(100);
    expect(result.category).toBe("Satisfactory");
  });

  it("ignores negative or null sensor readings safely", () => {
    const result = calculateIndianNaqi({
      pm25: -5,
      pm10: null,
      no2: 40,
      so2: null,
      coUgM3: null,
      o3: null,
      europeanAqi: null,
      usAqi: null,
    });

    expect(result.subIndices["PM2.5"]).toBeUndefined();
    expect(result.index).toBe(50);
    expect(result.dominantPollutant).toBe("NO2");
  });
});

describe("classifyNaqi", () => {
  it("maps boundary values to all 6 official CPCB categories", () => {
    expect(classifyNaqi(50).category).toBe("Good");
    expect(classifyNaqi(100).category).toBe("Satisfactory");
    expect(classifyNaqi(200).category).toBe("Moderate");
    expect(classifyNaqi(300).category).toBe("Poor");
    expect(classifyNaqi(400).category).toBe("Very Poor");
    expect(classifyNaqi(450).category).toBe("Severe");
  });
});

