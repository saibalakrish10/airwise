import { NextRequest, NextResponse } from "next/server";
import { answerFollowUpQuestion } from "@/lib/gemini-assistant";
import { formatIstTimestamp } from "@/lib/air-quality";
import { chatRequestSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid chat request",
      },
      { status: 400 }
    );
  }

  const result = await answerFollowUpQuestion({
    airQuality: parsed.data.airQuality,
    profile: parsed.data.profile,
    message: parsed.data.message,
    history: parsed.data.history,
  });

  return NextResponse.json({
    ...result,
    timestampIst: formatIstTimestamp(new Date()),
  });
}
