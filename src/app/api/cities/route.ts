import { NextRequest, NextResponse } from "next/server";
import { searchIndianCities } from "@/lib/air-quality";
import { POPULAR_INDIAN_CITIES } from "@/lib/cities";
import { citySearchQuerySchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";

  if (!q.trim()) {
    return NextResponse.json({ cities: POPULAR_INDIAN_CITIES });
  }

  const parsed = citySearchQuerySchema.safeParse({ q });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid search query" },
      { status: 400 }
    );
  }

  const cities = await searchIndianCities(parsed.data.q);
  return NextResponse.json({ cities });
}
