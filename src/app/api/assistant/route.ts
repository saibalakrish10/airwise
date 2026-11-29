import { NextRequest, NextResponse } from "next/server";
import { generatePersonalizedPlan } from "@/lib/gemini-assistant";
import { assistantRequestSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = assistantRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid profile or air quality payload",
        details: parsed.error.issues.map((issue) => issue.message),
      },
      { status: 400 }
    );
  }

  const plan = await generatePersonalizedPlan(parsed.data.airQuality, parsed.data.profile);
  return NextResponse.json({ plan });
}
