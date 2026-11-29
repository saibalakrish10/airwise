# Prompt Wars Challenge 6 — Submission Kit

## 1. Pre-Submission Verification Checklist

- [ ] **GitHub Repository**: Push to a public GitHub repo (confirm `.env.local` is NOT committed; `.gitignore` already excludes `.env*.local`).
- [ ] **Deployed Live App**: Deploy to Vercel or Google Cloud Run with server-side environment variables:
  - `GEMINI_API_KEY` = your Gemini API key
  - `GEMINI_MODEL` = `gemini-3-flash-preview`
- [ ] **Screen-Recording Demo Video** (record ~90 seconds showing all features working end-to-end).
- [ ] **Mandatory LinkedIn Post** (draft provided below).

---

## 2. Quick Deployment Commands

### Option A: Vercel (Fastest)
1. Push this repo to GitHub.
2. Import the repository at `https://vercel.com/new`.
3. Add `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3-flash-preview` in **Environment Variables**.
4. Click **Deploy**.

### Option B: Google Cloud Run (Docker)
```bash
gcloud run deploy vayu-mitra \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY=YOUR_KEY,GEMINI_MODEL=gemini-3-flash-preview
```

---

## 3. 90-Second Demo Video Script

1. **0:00 – 0:15 | Problem & Live Data Grounding**
   - Open the deployed app (loads **New Delhi** automatically).
   - Point out the live **Open-Meteo Air Quality API** source link, **IST timestamp**, India **CPCB NAQI** score, dominant pollutant, and 24-hour forecast showing the **Cleanest 3-Hour Window** vs. **Peak Smog Window**.
2. **0:15 – 0:35 | Personalization & Evaluator Presets**
   - Click **Noida Office Commuter** or **Kolkata Senior Care** preset to show live data re-fetching for that Indian city and Gemini regenerating recommendations tailored to the new household profile.
   - Search another Indian city (e.g., **Lucknow** or **Patna**) in the city search box.
3. **0:35 – 1:05 | Three Core Advisory Tabs**
   - Walk through **Daily Routines** (Morning / Afternoon / Evening + *why this timing*), **Indoor Air Hacks** (HEPA/DIY filtration + kitchen exhaust + scientifically honest plant guidance), and **Sustainable Swaps & Impact** (weekly CO₂ saved + respiratory exposure reduction).
4. **1:05 – 1:30 | Grounded Follow-Up Copilot**
   - Click a sample question in **Ask VayuMitra Copilot** (or type *"Should kids play outside at 5 PM today?"*) and show the Gemini reply referencing the exact live city AQI and household context.

---

## 4. Mandatory LinkedIn Post Draft

> Built **Aire** — an Urban Air Quality Assistant for **Prompt Wars Virtual (Challenge 6)** to help Indian families, commuters, and senior citizens navigate winter smog with actionable, justified choices.
>
> **Tools Used & Why:**
> - **Antigravity + Gemini (`gemini-3-flash-preview`)**: Used for structured JSON reasoning (`responseSchema`) and grounded follow-up Q&A so recommendations adapt cleanly to each household profile.
> - **Next.js (App Router, TypeScript) + Tailwind CSS**: Keeps `GEMINI_API_KEY` strictly server-side in Route Handlers while delivering a fast, accessible dashboard.
> - **Open-Meteo Air Quality & Geocoding APIs + CPCB NAQI Engine**: Provides zero-key, India-wide real-time pollutant data (`PM2.5`, `PM10`, `NO₂`, `O₃`, `SO₂`, `CO`) and 24-hour hourly forecasts converted into India's 0–500 CPCB NAQI scale.
>
> **Architecture & Prompt Flow Evolution:**
> 1. **Ground truth first**: Rather than letting an LLM guess AQI numbers, `/api/aqi` fetches live Open-Meteo readings, computes CPCB NAQI sub-indices deterministically, and extracts the next 24h cleanest & peak-smog 3-hour windows.
> 2. **Context injection + structured schema**: `/api/assistant` combines live telemetry with the household profile (children, seniors/asthma, commute mode/distance, purifier, cooking fuel) and constrains Gemini with a strict JSON schema covering Morning/Afternoon/Evening routines, indoor hacks, and sustainable swaps with quantified CO₂/exposure impact.
> 3. **Refinements across iterations**: Added explicit *why this timing / direct impact* fields, honest scientific framing around indoor plants vs. filtration, automatic Gemini model fallback for transient 503 spikes, and Zod validation + Vitest unit/route tests.
>
> **What GenAI Handled vs. What I Built & Verified:**
> - **GenAI handled**: Natural-language synthesis, household-specific routine trade-offs, and conversational follow-up reasoning in `/api/chat`.
> - **I engineered & verified**: CPCB NAQI breakpoint math, live Open-Meteo geocoding/forecast windowing, Zod API validation, server-side key isolation, accessibility (ARIA tabs/live regions), Docker/Cloud Run packaging, and Vitest test coverage.
>
> Live Demo: <PASTE_DEPLOYED_URL>
> GitHub: <PASTE_GITHUB_REPO_URL>
> #PromptWars #GenAI #AirQuality #BuildInPublic #VibeCoding

