"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowUp, Leaf, MessageCircle, Sparkles, X } from "lucide-react";
import type { AirQualitySnapshot, ChatMessage, HouseholdProfile } from "@/lib/types";

const PROMPTS = [
  "Can my kids play outside now?",
  "What should I do when I get home?",
  "How can I make my commute cleaner?",
];

export function AirwiseChatWidget({
  airQuality,
  profile,
}: {
  airQuality: AirQualitySnapshot | null;
  profile: HouseholdProfile;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending]);

  async function sendMessage(text: string) {
    const question = text.trim();
    if (question.length < 2 || !airQuality || isSending) return;

    setError(null);
    setDraft("");
    setIsSending(true);
    const userMessage: ChatMessage = { role: "user", content: question };
    const history = messages.slice(-6);
    setMessages((current) => [...current, userMessage]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ airQuality, profile, message: question, history }),
      });
      const data = (await response.json()) as { reply?: string; error?: string; timestampIst?: string };
      if (!response.ok || !data.reply) throw new Error(data.error ?? "I couldn’t answer that just now.");
      setMessages((current) => [...current, { role: "assistant", content: data.reply!, timestampIst: data.timestampIst }]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "I couldn’t answer that just now.");
    } finally {
      setIsSending(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  return (
    <>
      {isOpen && (
        <section
          aria-label="Ask Airwise chat"
          className="fixed bottom-[86px] right-3 z-50 flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.22)] sm:right-5 lg:bottom-5"
          style={{ width: "min(390px, calc(100vw - 24px))", maxHeight: "min(620px, calc(100dvh - 110px))" }}
        >
          <div className="flex shrink-0 items-center gap-3 border-b border-slate-100 bg-slate-950 px-4 py-3.5 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">Ask Airwise</h2>
              <p className="truncate text-[10px] text-slate-300">
                {airQuality ? `${airQuality.locationLabel} · estimated NAQI ${airQuality.naqi.index}` : "Waiting for local air data"}
              </p>
            </div>
            <button type="button" onClick={() => setIsOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white" aria-label="Close assistant">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-[#f7f9f8] p-3.5 sm:p-4" aria-live="polite">
            {messages.length === 0 ? (
              <div className="my-auto space-y-4">
                <div className="max-w-[88%] rounded-2xl rounded-tl-md border border-slate-200 bg-white p-3.5 text-xs leading-relaxed text-slate-700 shadow-sm">
                  Hi, I’m Airwise. Ask about the current outdoor reading, your household, or practical ways to reduce exposure. I’ll use the latest available data for {airQuality?.locationLabel ?? "your area"}.
                </div>
                <div className="flex flex-col gap-2">
                  {PROMPTS.map((prompt) => (
                    <button key={prompt} type="button" disabled={!airQuality || isSending} onClick={() => void sendMessage(prompt)} className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-left text-[11px] font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 disabled:opacity-50">
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((message, index) => (
                  <div key={`${message.role}-${index}`} className={`max-w-[90%] whitespace-pre-wrap rounded-2xl p-3 text-xs leading-relaxed ${message.role === "user" ? "ml-auto rounded-br-md bg-emerald-950 text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-700 shadow-sm"}`}>
                    {message.content}
                  </div>
                ))}
                {isSending && <div className="w-fit rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3.5 py-3 text-[11px] text-slate-500">Checking your context…</div>}
                {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-800">{error}</div>}
                <div ref={endRef} />
              </>
            )}
            {!airQuality && <p className="text-center text-[10px] text-slate-500">Live outdoor data has not loaded yet.</p>}
          </div>

          <form onSubmit={onSubmit} className="flex shrink-0 items-end gap-2 border-t border-slate-100 bg-white p-3">
            <label className="sr-only" htmlFor="airwise-chat-input">Your question</label>
            <textarea id="airwise-chat-input" rows={1} maxLength={500} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void sendMessage(draft);
              }
            }} placeholder="Ask about your air…" className="max-h-24 min-h-11 flex-1 resize-none rounded-xl border border-slate-200 px-3 py-3 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10" />
            <button type="submit" disabled={!airQuality || draft.trim().length < 2 || isSending} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-300" aria-label="Send question">
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close Ask Airwise" : "Open Ask Airwise chat"}
        className="fixed bottom-[82px] right-3 z-40 inline-flex h-12 min-h-12 w-12 items-center justify-center rounded-full bg-slate-950 p-0 text-xs font-semibold text-white shadow-[0_8px_28px_rgba(15,23,42,0.25)] transition hover:-translate-y-0.5 hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:right-5 lg:bottom-6 lg:w-auto lg:gap-2 lg:px-4"
      >
        {isOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <MessageCircle className="h-4 w-4 text-emerald-300" aria-hidden="true" />}
        <span className="hidden lg:inline">{isOpen ? "Close" : "Ask Airwise"}</span>
        {!isOpen && <Leaf className="hidden h-3.5 w-3.5 text-emerald-300 lg:block" aria-hidden="true" />}
      </button>
    </>
  );
}
