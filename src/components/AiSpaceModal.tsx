"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Compass,
  Home,
  Leaf,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  AirQualitySnapshot,
  AssistantPlanResponse,
  ChatMessage,
  HouseholdProfile,
} from "@/lib/types";

interface AiSpaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  airQuality: AirQualitySnapshot | null;
  profile: HouseholdProfile;
  plan: AssistantPlanResponse | null;
  isGenerating: boolean;
  error: string | null;
  onRegenerate: () => void;
}

type SpaceTab = "routines" | "indoor" | "swaps" | "chat";

const SAMPLE_QUESTIONS = [
  "Is it safe for kids to play outside at 5 PM?",
  "When should I open windows today?",
  "Which commute swap cuts exposure most?",
  "Low-cost indoor hacks without a purifier?",
];

export function AiSpaceModal({
  isOpen,
  onClose,
  airQuality,
  profile,
  plan,
  isGenerating,
  error,
  onRegenerate,
}: AiSpaceModalProps) {
  const [activeTab, setActiveTab] = useState<SpaceTab>("routines");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function submitQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || !airQuality || isSending) return;

    setChatError(null);
    const userMsg: ChatMessage = { role: "user", content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setIsSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          airQuality,
          profile,
          message: trimmed,
          history: messages.slice(-6),
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        timestampIst?: string;
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error ?? "Unable to answer right now");
      }
      setMessages([
        ...nextHistory,
        { role: "assistant", content: data.reply, timestampIst: data.timestampIst },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Could not send message");
    } finally {
      setIsSending(false);
    }
  }

  function handleChatSubmit(event: FormEvent) {
    event.preventDefault();
    void submitQuestion(input);
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-stone-950/35 p-3 sm:p-5 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-space-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Header without Developer/Model Badges */}
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100 text-stone-800">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="ai-space-title" className="text-base font-semibold text-stone-900">
                Airwise assistant
              </h2>
              <p className="text-xs text-stone-500">
                {airQuality
                  ? `Tailored for ${airQuality.locationLabel} • AQI ${airQuality.naqi.index} (${airQuality.naqi.category})`
                  : "Personalized guidance"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isGenerating || !airQuality}
              className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-50"
            >
              Refresh Plan
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Space"
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="AI Space sections"
          className="flex flex-wrap gap-1.5 border-b border-stone-200 bg-stone-50/70 px-5 py-2.5"
        >
          {[
            { id: "routines" as const, label: "Daily Plan", icon: CalendarClock },
            { id: "indoor" as const, label: "Indoor Care", icon: Home },
            { id: "swaps" as const, label: "Eco Swaps", icon: Leaf },
            { id: "chat" as const, label: "Ask Assistant", icon: MessageCircle },
          ].map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  selected
                    ? "bg-stone-900 text-white"
                    : "text-stone-600 hover:bg-stone-200/60 hover:text-stone-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab !== "chat" && (
            <>
              {error && (
                <div role="alert" className="rounded-xl bg-stone-100 p-4 text-xs text-stone-800">
                  {error}
                </div>
              )}

              {isGenerating ? (
                <div className="space-y-3 animate-pulse py-4">
                  <div className="h-16 rounded-xl bg-stone-100" />
                  <div className="h-28 rounded-xl bg-stone-100" />
                  <div className="h-28 rounded-xl bg-stone-100" />
                </div>
              ) : plan ? (
                <div className="space-y-4">
                  <p className="rounded-xl border border-stone-200 bg-stone-50/80 p-3.5 text-sm leading-relaxed text-stone-800">
                    {plan.summary}
                  </p>

                  {activeTab === "routines" && (
                    <div role="tabpanel" className="space-y-3">
                      {plan.dailyRoutines.map((slot) => (
                        <article
                          key={`${slot.period}-${slot.timeWindow}`}
                          className="rounded-xl border border-stone-200 bg-white p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-stone-900">
                              {slot.period} •{" "}
                              <span className="font-normal text-stone-500">{slot.timeWindow}</span>
                            </span>
                            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600 capitalize">
                              {slot.priority}
                            </span>
                          </div>
                          <p className="text-sm text-stone-900">{slot.recommendation}</p>
                          <div className="grid gap-2 sm:grid-cols-2 text-xs text-stone-600 pt-1">
                            <div className="rounded-lg bg-stone-50 p-2.5">
                              <strong className="text-stone-800">Why this time:</strong>{" "}
                              {slot.whyThisTime}
                            </div>
                            <div className="rounded-lg bg-stone-50 p-2.5">
                              <strong className="text-stone-800">Emission impact:</strong>{" "}
                              {slot.emissionSavedHint}
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}

                  {activeTab === "indoor" && (
                    <div role="tabpanel" className="space-y-3">
                      {plan.indoorGuidance.map((hack) => (
                        <article
                          key={hack.title}
                          className="rounded-xl border border-stone-200 bg-white p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-stone-900">{hack.title}</h3>
                            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-700">
                              {hack.costLevel}
                            </span>
                          </div>
                          <p className="text-sm text-stone-800">{hack.action}</p>
                          <p className="rounded-lg bg-stone-50 p-2.5 text-xs text-stone-600">
                            <strong className="text-stone-800">Why it helps:</strong> {hack.reason}
                          </p>
                        </article>
                      ))}

                      {plan.maskAndHealthGuidance.length > 0 && (
                        <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-2">
                          <h3 className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                            <ShieldCheck className="h-4 w-4 text-stone-600" aria-hidden="true" />
                            Mask &amp; Health Precautions
                          </h3>
                          <ul className="space-y-1.5 text-xs text-stone-700">
                            {plan.maskAndHealthGuidance.map((item) => (
                              <li key={item} className="flex items-start gap-2">
                                <CheckCircle2
                                  className="h-3.5 w-3.5 shrink-0 text-stone-500 mt-0.5"
                                  aria-hidden="true"
                                />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === "swaps" && (
                    <div role="tabpanel" className="space-y-3">
                      {plan.sustainableAlternatives.map((alt) => (
                        <article
                          key={alt.suggestedAlternative}
                          className="rounded-xl border border-stone-200 bg-white p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="rounded-md bg-stone-100 px-2.5 py-1 text-stone-600 line-through">
                              {alt.currentHabit}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
                            <span className="rounded-md bg-stone-900 px-2.5 py-1 font-medium text-white">
                              {alt.suggestedAlternative}
                            </span>
                          </div>

                          <div className="grid gap-2 sm:grid-cols-2 text-xs text-stone-600">
                            <div className="rounded-lg bg-stone-50 p-2.5">
                              <strong className="text-stone-800">Why recommended:</strong>{" "}
                              {alt.whyRecommended}
                            </div>
                            <div className="rounded-lg bg-stone-50 p-2.5">
                              <strong className="text-stone-800">Direct impact:</strong>{" "}
                              {alt.directImpact}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 text-xs font-medium text-stone-700">
                            <span className="rounded-full bg-stone-100 px-3 py-1">
                              ~{alt.estimatedCo2SavedKgPerWeek} kg CO₂ saved / week
                            </span>
                            <span className="rounded-full bg-stone-100 px-3 py-1">
                              ~{alt.exposureReductionPercent}% lower PM2.5 exposure
                            </span>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-stone-600 py-6 text-center">
                  Select a location to generate your personalized plan.
                </p>
              )}
            </>
          )}

          {activeTab === "chat" && (
            <div role="tabpanel" className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={!airQuality || isSending}
                    onClick={() => void submitQuestion(q)}
                    className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {messages.length > 0 ? (
                <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50/70 p-3">
                  {messages.map((msg, idx) => (
                    <div
                      key={`${msg.role}-${idx}`}
                      className={`rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-line ${
                        msg.role === "user"
                          ? "ml-8 bg-stone-900 text-white"
                          : "mr-4 border border-stone-200 bg-white text-stone-800"
                      }`}
                    >
                      {msg.content}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-stone-200 p-6 text-center text-xs text-stone-500">
                  Ask anything about outdoor timing, school travel, masks, or indoor air care for{" "}
                  {airQuality?.locationLabel ?? "your city"}.
                </div>
              )}

              {chatError && (
                <p role="alert" className="text-xs text-stone-800 bg-stone-100 rounded-lg px-3 py-2">
                  {chatError}
                </p>
              )}

              <form onSubmit={handleChatSubmit} className="flex gap-2">
                <label htmlFor="ai-space-chat-input" className="sr-only">
                  Ask a question
                </label>
                <input
                  id="ai-space-chat-input"
                  type="text"
                  maxLength={500}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={!airQuality || isSending}
                  placeholder="Ask a question..."
                  className="flex-1 rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!airQuality || isSending || input.trim().length < 2}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                >
                  {isSending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Send
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
