# Airwise — Urban Air Quality Assistant

This is the Airwise redesign copy of the original public project. The dashboard is organized as a viewport-sized workspace with switchable mobile/tablet views so the main experience does not depend on a long page scroll.

Air-quality values come from Open-Meteo's CAMS/ECMWF model. The India index shown in this app is an estimated CPCB-style NAQI derived from modeled concentrations, not a CPCB monitoring-station reading.

A GenAI-powered web application built for **Prompt Wars Virtual — Challenge 6 (Urban Air Quality Assistant)** to help Indian families, commuters, students, and senior citizens navigate severe winter smog and urban air pollution.

## Key Features

- **Live India-Wide Air Quality & CPCB NAQI**: Fetches real-time pollutant concentrations (`PM2.5`, `PM10`, `NO₂`, `O₃`, `SO₂`, `CO`) from the **Open-Meteo Air Quality API (CAMS/ECMWF)** with India geocoding and GPS support, converting readings into India's **CPCB National Air Quality Index (0–500)** and surfacing exact data source + IST timestamps.
- **Cleanest vs. Peak Smog Windows**: Computes 3-hour rolling averages across the next 24 hours in IST to pinpoint safer errand/ventilation windows vs. peak inversion smog hours.
- **Personalized GenAI Action Plans (Google Gemini)**: Uses `@google/genai` server-side (`GEMINI_API_KEY`) to produce structured, justified guidance across:
  1. **Low-Emission Daily Routines** (Morning / Afternoon / Evening)
  2. **Indoor Air Quality Hacks** (HEPA placement, DIY sealing/wet-mopping, kitchen smoke control, scientifically honest plant guidance)
  3. **Sustainable Alternatives & Direct Impact** (transit/carpool/trip-chaining swaps with estimated CO₂ saved and personal PM2.5 exposure reduction)
- **Grounded Follow-Up Copilot**: Interactive Q&A grounded in the selected city's live telemetry and household profile.
- **One-Click Evaluator Presets**: Instant sample scenarios for Delhi, Noida, Kolkata, and Mumbai households.

## Architecture

```text
Browser (Next.js App Router + Tailwind CSS)
  ├── GET /api/cities?q=...    -> Open-Meteo India Geocoding + curated fallback
  ├── GET /api/aqi?lat=&lon=   -> Open-Meteo Live Air Quality -> CPCB NAQI Engine
  ├── POST /api/assistant      -> Gemini API (structured JSON schema) + fallback safety engine
  ├── POST /api/chat           -> Grounded Gemini follow-up Q&A
  └── GET /api/health          -> Readiness probe
```

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env.local
   # Set GEMINI_API_KEY in .env.local
   ```
3. Run tests, typecheck, and development server:
   ```bash
   npm test
   npm run typecheck
   npm run dev
   ```
4. Open `http://localhost:3000`.

## Deployment

### Vercel
Push this repository to GitHub, import into Vercel, and set `GEMINI_API_KEY` in Project Environment Variables.

### Google Cloud Run (Docker)
```bash
gcloud run deploy vayu-mitra \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY=your_key_here
```

