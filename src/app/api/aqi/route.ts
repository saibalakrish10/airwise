import { NextRequest, NextResponse } from "next/server";
import { fetchLiveAirQuality } from "@/lib/air-quality";
import { aqiQuerySchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const params = {
    lat: request.nextUrl.searchParams.get("lat"),
    lon: request.nextUrl.searchParams.get("lon"),
    city: request.nextUrl.searchParams.get("city") ?? "Selected Location",
    state: request.nextUrl.searchParams.get("state") ?? "India",
  };

  const parsed = aqiQuerySchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid coordinates" },
      { status: 400 }
    );
  }

  try {
    const snapshot = await fetchLiveAirQuality({
      latitude: parsed.data.lat,
      longitude: parsed.data.lon,
      locationLabel: parsed.data.city,
      stateLabel: parsed.data.state,
    });
    return NextResponse.json({ snapshot });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to retrieve live air quality data";
    return NextResponse.json(
      { error: `Live AQI source unavailable: ${message}` },
      { status: 502 }
    );
  }
}
