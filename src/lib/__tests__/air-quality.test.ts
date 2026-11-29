import { describe, expect, it } from "vitest";
import { computeRollingWindows, formatHourLabel, parseOpenMeteoAirQuality } from "../air-quality";

describe("formatHourLabel", () => {
  it("formats ISO local timestamps into 12-hour IST labels", () => {
    expect(formatHourLabel("2026-11-27T00:00")).toEqual({ label: "12:00 AM", hour: 0 });
    expect(formatHourLabel("2026-11-27T14:00")).toEqual({ label: "2:00 PM", hour: 14 });
    expect(formatHourLabel("2026-11-27T21:00")).toEqual({ label: "9:00 PM", hour: 21 });
  });
});

describe("parseOpenMeteoAirQuality and rolling windows", () => {
  it("parses live pollutant readings and identifies cleanest and peak smog windows", () => {
    const snapshot = parseOpenMeteoAirQuality(
      {
        current: {
          time: "2026-11-27T08:00",
          pm2_5: 140,
          pm10: 210,
          nitrogen_dioxide: 65,
          sulphur_dioxide: 14,
          carbon_monoxide: 1200,
          ozone: 42,
        },
        hourly: {
          time: [
            "2026-11-27T08:00",
            "2026-11-27T09:00",
            "2026-11-27T10:00",
            "2026-11-27T13:00",
            "2026-11-27T14:00",
            "2026-11-27T15:00",
          ],
          pm2_5: [180, 190, 200, 45, 40, 48],
          pm10: [240, 250, 260, 75, 70, 80],
        },
      },
      {
        latitude: 28.6139,
        longitude: 77.209,
        locationLabel: "New Delhi",
        stateLabel: "Delhi",
        now: new Date("2026-11-27T08:05:00Z"),
      }
    );

    expect(snapshot.locationLabel).toBe("New Delhi");
    expect(snapshot.naqi.category).toBe("Very Poor");
    expect(snapshot.hourly).toHaveLength(6);
    expect(snapshot.cleanestWindow?.startLabel).toBe("1:00 PM");
    expect(snapshot.cleanestWindow?.endLabel).toBe("3:00 PM");
    expect(snapshot.peakSmogWindow?.startLabel).toBe("8:00 AM");
  });

  it("returns null windows when fewer than 3 hourly points exist", () => {
    expect(computeRollingWindows([])).toEqual({
      cleanestWindow: null,
      peakSmogWindow: null,
    });
  });
});

