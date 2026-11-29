"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  CloudSun,
  HeartPulse,
  Home,
  Leaf,
  Menu,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrainFront,
  Wind,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { AirwiseChatWidget } from "@/components/AirwiseChatWidget";
import { HouseholdDrawer } from "@/components/HouseholdDrawer";
import { LocationSelector } from "@/components/LocationSelector";
import { EVALUATOR_PRESETS } from "@/lib/cities";
import { getNaqiStyle } from "@/lib/severity-styles";
import type {
  AirQualitySnapshot,
  AssistantPlanResponse,
  HouseholdPersona,
  HouseholdProfile,
  IndianCity,
  NaqiCategory,
} from "@/lib/types";

type AppSection = "home" | "indoor" | "travel" | "learn" | "plan";
type IndoorField = "pm25" | "pm10" | "co2" | "voc" | "humidity" | "purifier";
type HomeReading = {
  entityId: string;
  state?: string;
  unit?: string;
  label?: string;
  deviceClass?: string;
  lastUpdated?: string | null;
  error?: string;
};
type ManualReadings = { pm25: number; co2?: number; capturedAt: string };

const INITIAL_PRESET = EVALUATOR_PRESETS[0];
const PERSONA_LABELS: Record<HouseholdPersona, string> = {
  family_kids: "Family & kids",
  commuter: "Daily commuter",
  senior_care: "Senior care",
  student_active: "Student / active",
};
const SECTION_TITLES: Record<AppSection, { title: string; subtitle: string }> = {
  home: { title: "Your air, at a glance", subtitle: "Outdoor conditions and simple next steps for your area." },
  indoor: { title: "Indoor air", subtitle: "Connect a room monitor or enter a reading from your own device." },
  travel: { title: "Cleaner travel", subtitle: "Make the trip easier on your lungs and the air around you." },
  learn: { title: "Small changes, explained", subtitle: "Practical indoor and everyday choices, without the guilt." },
  plan: { title: "Your personal plan", subtitle: "Optional guidance tailored to your household and current readings." },
};
const PRIMARY_NAV: Array<{ id: AppSection; label: string; icon: typeof Home }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "indoor", label: "Indoor air", icon: Wind },
  { id: "travel", label: "Cleaner travel", icon: TrainFront },
  { id: "learn", label: "Learn", icon: BookOpen },
];
const CATEGORIES: Record<NaqiCategory, string> = {
  Good: "#48876B",
  Satisfactory: "#639A8C",
  Moderate: "#C08B3E",
  Poor: "#C46C48",
  "Very Poor": "#B6545B",
  Severe: "#8D3741",
};
const EMPTY_HA_FIELDS: Record<IndoorField, string> = {
  pm25: "",
  pm10: "",
  co2: "",
  voc: "",
  humidity: "",
  purifier: "",
};

export function AirwiseApplication() {
  const [section, setSection] = useState<AppSection>("home");
  const [selectedCity, setSelectedCity] = useState<IndianCity>(INITIAL_PRESET.city);
  const [profile, setProfile] = useState<HouseholdProfile>(INITIAL_PRESET.profile);
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(null);
  const [isLoadingAqi, setIsLoadingAqi] = useState(true);
  const [aqiError, setAqiError] = useState<string | null>(null);
  const [isHouseholdOpen, setIsHouseholdOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [plan, setPlan] = useState<AssistantPlanResponse | null>(null);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [haUrl, setHaUrl] = useState("http://homeassistant.local:8123");
  const [haToken, setHaToken] = useState("");
  const [haFields, setHaFields] = useState<Record<IndoorField, string>>(EMPTY_HA_FIELDS);
  const [haReadings, setHaReadings] = useState<Partial<Record<IndoorField, HomeReading>> | null>(null);
  const [haError, setHaError] = useState<string | null>(null);
  const [isConnectingHa, setIsConnectingHa] = useState(false);
  const [isConnectionFormOpen, setIsConnectionFormOpen] = useState(false);
  const [isAdvancedSensorsOpen, setIsAdvancedSensorsOpen] = useState(false);
  const [manualPm25, setManualPm25] = useState("");
  const [manualCo2, setManualCo2] = useState("");
  const [manualReadings, setManualReadings] = useState<ManualReadings | null>(null);

  const loadAqi = useCallback(async (city: IndianCity) => {
    setIsLoadingAqi(true);
    setAqiError(null);
    try {
      const url = new URL("/api/aqi", window.location.origin);
      url.searchParams.set("lat", String(city.latitude));
      url.searchParams.set("lon", String(city.longitude));
      url.searchParams.set("city", city.name);
      url.searchParams.set("state", city.state);
      const response = await fetch(url.toString(), { cache: "no-store" });
      const data = (await response.json()) as { snapshot?: AirQualitySnapshot; error?: string };
      if (!response.ok || !data.snapshot) throw new Error(data.error ?? "Could not load outdoor air readings.");
      setSnapshot(data.snapshot);
      return data.snapshot;
    } catch (caught) {
      setAqiError(caught instanceof Error ? caught.message : "Could not load outdoor air readings.");
      return null;
    } finally {
      setIsLoadingAqi(false);
    }
  }, []);

  useEffect(() => {
    void loadAqi(INITIAL_PRESET.city);
  }, [loadAqi]);

  async function handleChooseCity(city: IndianCity) {
    setSelectedCity(city);
    setPlan(null);
    await loadAqi(city);
  }

  async function handleRefresh() {
    setPlan(null);
    await loadAqi(selectedCity);
  }

  async function makePlan() {
    if (!snapshot) return;
    setIsGeneratingPlan(true);
    setPlanError(null);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ airQuality: snapshot, profile }),
      });
      const data = (await response.json()) as { plan?: AssistantPlanResponse; error?: string };
      if (!response.ok || !data.plan) throw new Error(data.error ?? "Could not make a plan.");
      setPlan(data.plan);
    } catch (caught) {
      setPlanError(caught instanceof Error ? caught.message : "Could not make a plan.");
    } finally {
      setIsGeneratingPlan(false);
    }
  }

  async function connectHomeAssistant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHaError(null);
    setIsConnectingHa(true);
    const entities = Object.fromEntries(
      Object.entries(haFields).filter(([, entityId]) => entityId.trim().length > 0)
    ) as Record<string, string>;
    try {
      const response = await fetch("/api/indoor/home-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ baseUrl: haUrl, token: haToken, entities }),
      });
      const data = (await response.json()) as {
        source?: string;
        checkedAt?: string;
        readings?: Partial<Record<IndoorField, HomeReading>>;
        error?: string;
      };
      if (!response.ok || !data.readings) throw new Error(data.error ?? "Could not read your Home Assistant sensors.");
      setHaReadings(data.readings);
      setIsConnectionFormOpen(false);
    } catch (caught) {
      setHaError(caught instanceof Error ? caught.message : "Could not connect to Home Assistant.");
    } finally {
      setIsConnectingHa(false);
    }
  }

  function saveManualReading(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const pm25 = Number(manualPm25);
    const co2 = manualCo2.trim() ? Number(manualCo2) : undefined;
    if (!Number.isFinite(pm25) || pm25 < 0 || (co2 !== undefined && (!Number.isFinite(co2) || co2 < 0))) return;
    setManualReadings({ pm25, co2, capturedAt: new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) });
  }

  const title = SECTION_TITLES[section];

  return (
    <div className="airwise-root flex h-[100dvh] min-h-0 overflow-hidden bg-[#f4f7f5] text-slate-900">
      <aside className="hidden w-[236px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-[72px] shrink-0 items-center gap-3 border-b border-slate-100 px-5">
          <BrandLogo className="h-9 w-9" />
          <div>
            <div className="text-base font-semibold tracking-[-0.04em] text-slate-950">Airwise</div>
            <div className="text-[10px] text-slate-500">A little more breathing room</div>
          </div>
        </div>
        <nav aria-label="Main menu" className="flex min-h-0 flex-1 flex-col px-3 py-5">
          <p className="px-3 pb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">Your spaces</p>
          <div className="space-y-1">
            {PRIMARY_NAV.map((item) => <NavigationButton key={item.id} item={item} active={section === item.id} onClick={() => setSection(item.id)} />)}
          </div>
          <p className="px-3 pb-2 pt-7 text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">More</p>
          <NavigationButton item={{ id: "plan", label: "Personal plan", icon: Sparkles }} active={section === "plan"} onClick={() => setSection("plan")} />

          <div className="mt-auto rounded-2xl bg-[#f0f6f2] p-3.5">
            <div className="flex items-center gap-2 text-[10px] font-semibold text-emerald-950"><HeartPulse className="h-3.5 w-3.5" aria-hidden="true" /> Made for your household</div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-slate-600">{PERSONA_LABELS[profile.persona]} · {profile.householdSize} {profile.householdSize === 1 ? "person" : "people"}</p>
            <button type="button" onClick={() => setIsHouseholdOpen(true)} className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-[10px] font-semibold text-emerald-900 hover:text-emerald-700">Edit household <ArrowRight className="h-3 w-3" aria-hidden="true" /></button>
          </div>
        </nav>
        <div className="shrink-0 border-t border-slate-100 p-3">
          <button type="button" onClick={() => setIsHouseholdOpen(true)} className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-medium text-slate-600 hover:bg-slate-50">
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Household &amp; preferences
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 min-h-0 flex-1 flex-col overflow-hidden">
        <header className="flex min-h-[58px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-3 sm:px-5 lg:h-[72px] lg:px-7">
          <div className="flex items-center gap-2.5 lg:hidden">
            <BrandLogo className="h-8 w-8" />
            <span className="text-base font-semibold tracking-[-0.04em] text-slate-950">Airwise</span>
          </div>
          <div className="hidden min-w-0 lg:block">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">{selectedCity.name}{selectedCity.state ? ` · ${selectedCity.state}` : ""}</p>
            <h1 className="truncate text-base font-semibold text-slate-950">{title.title}</h1>
          </div>
          <div className="hidden max-w-[450px] flex-1 px-5 lg:block">
            <LocationSelector selectedCity={selectedCity} onSelectCity={(city) => void handleChooseCity(city)} isLoadingAqi={isLoadingAqi} />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1.5 text-[9px] font-semibold text-emerald-900 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" /> OUTDOOR DATA LIVE
            </div>
            <button type="button" onClick={() => setIsHouseholdOpen(true)} className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50" aria-label={`Edit household profile: ${PERSONA_LABELS[profile.persona]}`}>
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" /><span className="hidden sm:inline">{PERSONA_LABELS[profile.persona]}</span><span className="sm:hidden">Profile</span>
            </button>
          </div>
        </header>

        <main id="main-content" className="flex min-h-0 flex-1 flex-col overflow-hidden pb-[68px] lg:pb-0">
          <div className="shrink-0 border-b border-slate-200/60 bg-[#f7f9f8] px-3 py-2.5 sm:px-5 lg:hidden">
            <p className="mb-2 text-xs font-semibold text-slate-800">{title.title}<span className="ml-2 hidden text-[10px] font-normal text-slate-500 sm:inline">{title.subtitle}</span></p>
            <LocationSelector selectedCity={selectedCity} onSelectCity={(city) => void handleChooseCity(city)} isLoadingAqi={isLoadingAqi} />
          </div>
          <div className="hidden shrink-0 px-4 pt-3 sm:block lg:hidden">
            <p className="text-[10px] text-slate-500">{title.subtitle}</p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4 lg:overflow-hidden lg:px-7 lg:py-5">
            {section === "home" && <HomeScreen snapshot={snapshot} loading={isLoadingAqi} error={aqiError} profile={profile} onRefresh={() => void handleRefresh()} onNavigate={setSection} />}
            {section === "indoor" && <IndoorScreen
              haReadings={haReadings}
              haError={haError}
              haUrl={haUrl}
              haToken={haToken}
              haFields={haFields}
              isConnecting={isConnectingHa}
              connectionFormOpen={isConnectionFormOpen}
              advancedOpen={isAdvancedSensorsOpen}
              onToggleForm={() => setIsConnectionFormOpen((open) => !open)}
              onToggleAdvanced={() => setIsAdvancedSensorsOpen((open) => !open)}
              onUrlChange={setHaUrl}
              onTokenChange={setHaToken}
              onFieldChange={(field, value) => setHaFields((current) => ({ ...current, [field]: value }))}
              onConnect={connectHomeAssistant}
              manualPm25={manualPm25}
              manualCo2={manualCo2}
              manualReadings={manualReadings}
              onManualPm25Change={setManualPm25}
              onManualCo2Change={setManualCo2}
              onManualSubmit={saveManualReading}
              onClearManual={() => setManualReadings(null)}
            />}
            {section === "travel" && <TravelScreen snapshot={snapshot} profile={profile} onNavigate={setSection} />}
            {section === "learn" && <LearnScreen onNavigate={setSection} />}
            {section === "plan" && <PlanScreen snapshot={snapshot} profile={profile} plan={plan} loading={isGeneratingPlan} error={planError} onCreate={() => void makePlan()} />}
          </div>
        </main>
      </div>

      <MobileNavigation section={section} isMoreOpen={isMoreOpen} onSetSection={(next) => { setSection(next); setIsMoreOpen(false); }} onToggleMore={() => setIsMoreOpen((open) => !open)} onOpenProfile={() => setIsHouseholdOpen(true)} />
      <HouseholdDrawer
        isOpen={isHouseholdOpen}
        onClose={() => setIsHouseholdOpen(false)}
        profile={profile}
        onChange={(next) => {
          setProfile(next);
          setPlan(null);
        }}
        onApplyAndRefresh={() => {
          if (plan && snapshot) void makePlan();
        }}
      />
      <AirwiseChatWidget airQuality={snapshot} profile={profile} />
    </div>
  );
}

function NavigationButton({ item, active, onClick }: { item: { id: AppSection; label: string; icon: typeof Home }; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-xs font-semibold transition ${active ? "bg-emerald-950 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}>
      <Icon className={`h-4 w-4 ${active ? "text-emerald-300" : "text-slate-400"}`} aria-hidden="true" />
      {item.label}
      {item.id === "plan" && <span className={`ml-auto rounded-md px-1.5 py-1 text-[8px] font-bold uppercase ${active ? "bg-white/15 text-emerald-100" : "bg-slate-100 text-slate-500"}`}>Optional</span>}
    </button>
  );
}

function MobileNavigation({ section, isMoreOpen, onSetSection, onToggleMore, onOpenProfile }: { section: AppSection; isMoreOpen: boolean; onSetSection: (section: AppSection) => void; onToggleMore: () => void; onOpenProfile: () => void }) {
  return (
    <>
      {isMoreOpen && <div className="fixed inset-0 z-20 bg-slate-950/10 lg:hidden" onClick={onToggleMore} />}
      {isMoreOpen && (
        <div className="fixed bottom-[76px] right-3 z-30 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl lg:hidden">
          <button type="button" onClick={() => onSetSection("learn")} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"><BookOpen className="h-4 w-4 text-slate-400" aria-hidden="true" /> Learn</button>
          <button type="button" onClick={() => onSetSection("plan")} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"><Sparkles className="h-4 w-4 text-emerald-800" aria-hidden="true" /> Personal plan <span className="ml-auto text-[9px] text-slate-400">Optional</span></button>
          <button type="button" onClick={() => { onOpenProfile(); onToggleMore(); }} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"><SlidersHorizontal className="h-4 w-4 text-slate-400" aria-hidden="true" /> Household settings</button>
        </div>
      )}
      <nav aria-label="Mobile menu" className="fixed inset-x-0 bottom-0 z-20 grid h-[68px] grid-cols-4 border-t border-slate-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {[
          { id: "home" as const, label: "Home", icon: Home },
          { id: "indoor" as const, label: "Indoor", icon: Wind },
          { id: "travel" as const, label: "Travel", icon: TrainFront },
        ].map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return <button key={item.id} type="button" onClick={() => onSetSection(item.id)} aria-current={active ? "page" : undefined} className={`flex min-h-11 flex-col items-center justify-center gap-1 text-[9px] font-semibold ${active ? "text-emerald-950" : "text-slate-400"}`}><Icon className={`h-4 w-4 ${active ? "text-emerald-800" : ""}`} aria-hidden="true" />{item.label}</button>;
        })}
        <button type="button" onClick={onToggleMore} aria-expanded={isMoreOpen} className={`flex min-h-11 flex-col items-center justify-center gap-1 text-[9px] font-semibold ${isMoreOpen || section === "learn" || section === "plan" ? "text-emerald-950" : "text-slate-400"}`}><Menu className="h-4 w-4" aria-hidden="true" />More</button>
      </nav>
    </>
  );
}

function HomeScreen({ snapshot, loading, error, profile, onRefresh, onNavigate }: { snapshot: AirQualitySnapshot | null; loading: boolean; error: string | null; profile: HouseholdProfile; onRefresh: () => void; onNavigate: (section: AppSection) => void }) {
  const [homePane, setHomePane] = useState<"air" | "today">("air");
  const style = snapshot ? getNaqiStyle(snapshot.naqi.category) : null;
  const pollutants = snapshot ? [
    { label: "PM2.5", value: snapshot.current.pm25, unit: "µg/m³" },
    { label: "PM10", value: snapshot.current.pm10, unit: "µg/m³" },
    { label: "NO₂", value: snapshot.current.no2, unit: "µg/m³" },
    { label: "O₃", value: snapshot.current.o3, unit: "µg/m³" },
  ] : [];
  const maxForecast = Math.max(150, ...(snapshot?.hourly.map((point) => point.naqi) ?? []));

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[1320px] flex-col gap-2 lg:gap-4">
      <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 lg:hidden" role="tablist" aria-label="Home sections">
        <button type="button" role="tab" aria-selected={homePane === "air"} onClick={() => setHomePane("air")} className={`min-h-11 rounded-lg text-[10px] font-semibold ${homePane === "air" ? "bg-slate-950 text-white" : "text-slate-500"}`}>Outdoor air</button>
        <button type="button" role="tab" aria-selected={homePane === "today"} onClick={() => setHomePane("today")} className={`min-h-11 rounded-lg text-[10px] font-semibold ${homePane === "today" ? "bg-slate-950 text-white" : "text-slate-500"}`}>For your day</button>
      </div>
      <div className="grid min-h-0 flex-1 gap-2.5 lg:grid-cols-12 lg:gap-4">
        <section className={`${homePane === "air" ? "flex" : "hidden"} min-h-0 flex-col gap-2.5 lg:col-span-7 lg:flex lg:gap-3`} aria-label="Outdoor air conditions">
          {error ? (
            <div role="alert" className="flex min-h-72 flex-1 flex-col items-center justify-center rounded-3xl border border-rose-200 bg-white p-6 text-center">
              <CloudSun className="h-8 w-8 text-rose-700" aria-hidden="true" /><h2 className="mt-3 text-base font-semibold">Outdoor readings didn’t load</h2><p className="mt-1 max-w-md text-xs text-slate-600">{error}</p><button type="button" onClick={onRefresh} className="mt-4 min-h-11 rounded-xl bg-slate-950 px-4 text-xs font-semibold text-white">Try again</button>
            </div>
          ) : !snapshot || loading || !style ? (
            <div className="flex min-h-[360px] flex-1 animate-pulse flex-col gap-3"><div className="h-44 rounded-3xl bg-white" /><div className="min-h-24 flex-1 rounded-3xl bg-white" /><div className="h-20 rounded-3xl bg-white" /></div>
          ) : (
            <>
              <div className={`airwise-home-hero relative flex min-h-[205px] shrink-0 items-center justify-between gap-4 overflow-hidden rounded-3xl border border-white p-4 sm:p-6 ${style.surfaceClass}`}>
                <div className="pointer-events-none absolute -right-12 -top-16 h-60 w-60 rounded-full border border-white/70" />
                <div className="relative min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><span className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Estimated CPCB-style NAQI</span><span className={`rounded-full border px-2 py-1 text-[9px] font-bold ${style.badgeClass}`}>{snapshot.naqi.category}</span></div>
                  <div className="mt-2 flex items-baseline gap-2"><span className="text-[64px] font-semibold leading-none tracking-[-0.08em] text-slate-950 sm:text-[76px]">{snapshot.naqi.index}</span><span className="text-xs text-slate-500">/ 500</span></div>
                  <p className="mt-2 max-w-xl text-xs leading-relaxed text-slate-700 sm:text-sm">{snapshot.naqi.healthStatement}</p>
                  <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-[10px] text-slate-600"><Activity className="h-3.5 w-3.5" aria-hidden="true" /> Main pollutant <strong className="text-slate-950">{snapshot.naqi.dominantPollutant}</strong></div>
                </div>
                <div className="relative hidden h-28 w-28 shrink-0 items-center justify-center rounded-full border-[9px] border-white/80 bg-white/60 sm:flex"><div className="absolute inset-[-9px] rounded-full border-[9px] border-transparent" style={{ borderTopColor: CATEGORIES[snapshot.naqi.category], transform: `rotate(${Math.min(359, snapshot.naqi.index * 0.72)}deg)` }} /><div className="text-center"><ShieldCheck className="mx-auto h-5 w-5 text-slate-500" aria-hidden="true" /><span className="mt-1 block text-[8px] font-bold uppercase tracking-wide text-slate-500">India scale</span></div></div>
              </div>
              <div className="airwise-home-metrics grid shrink-0 grid-cols-2 gap-2 min-[480px]:grid-cols-4 sm:grid-cols-4">
                {pollutants.map((item) => <div key={item.label} className="rounded-2xl border border-slate-200/80 bg-white px-3 py-3 shadow-sm"><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">{item.label}</p><p className="mt-1 text-base font-semibold text-slate-900">{item.value ?? "—"}<span className="ml-1 text-[9px] font-medium text-slate-400">{item.unit}</span></p></div>)}
              </div>
              <div className="airwise-home-forecast flex min-h-[90px] flex-1 flex-col rounded-3xl border border-slate-200/80 bg-white p-3 shadow-sm sm:min-h-[120px] sm:p-4">
                <div className="flex items-start justify-between"><div><h2 className="text-xs font-semibold text-slate-900">Outside, through the day</h2><p className="mt-0.5 text-[9px] text-slate-500">CAMS/ECMWF model outlook · lower is better</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-semibold text-emerald-900">24 hour outlook</span></div>
                {snapshot.hourly.length ? <div className="mt-2 flex min-h-0 flex-1 items-end gap-1" role="img" aria-label="Hourly estimated air quality outlook">{snapshot.hourly.slice(0, 24).map((point, index) => <div key={`${point.timeIso}-${index}`} title={`${point.timeIstLabel} · estimated NAQI ${point.naqi}`} className="min-w-0 flex-1 rounded-t-sm" style={{ height: `${Math.max(8, point.naqi / maxForecast * 100)}%`, background: CATEGORIES[point.category] }} />)}</div> : <p className="mt-auto text-[10px] text-slate-500">Hourly forecast unavailable.</p>}
                <div className="mt-1 flex justify-between text-[8px] text-slate-400"><span>{snapshot.hourly[0]?.timeIstLabel ?? "Now"}</span><span>{snapshot.hourly[Math.floor(snapshot.hourly.length / 2)]?.timeIstLabel ?? ""}</span><span>{snapshot.hourly[snapshot.hourly.length - 1]?.timeIstLabel ?? "24h"}</span></div>
              </div>
            </>
          )}
        </section>

        <section className={`${homePane === "today" ? "flex" : "hidden"} min-h-0 flex-col gap-2.5 lg:col-span-5 lg:flex lg:gap-3`} aria-label="Helpful next steps">
          <div className="flex min-h-0 flex-1 flex-col rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-start justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[0.15em] text-emerald-800">A simple place to start</p><h2 className="mt-1 text-base font-semibold text-slate-950">Small steps for today</h2><p className="mt-1 text-[10px] text-slate-500">Personalized for {PERSONA_LABELS[profile.persona].toLowerCase()}</p></div><button type="button" onClick={onRefresh} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50" aria-label="Refresh outdoor readings"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" /></button></div>
            {snapshot ? (
              <div className="mt-4 grid min-h-0 flex-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                <InfoCard icon={Wind} label="Plan outdoor time" title={snapshot.cleanestWindow ? `${snapshot.cleanestWindow.startLabel} – ${snapshot.cleanestWindow.endLabel}` : "Check again later"} detail="The forecast’s lowest three-hour window. It’s a comparison, not clean air." />
                <InfoCard icon={Activity} label="Be more cautious" title={snapshot.peakSmogWindow ? `${snapshot.peakSmogWindow.startLabel} – ${snapshot.peakSmogWindow.endLabel}` : "Forecast unavailable"} detail="Keep strenuous outdoor activity flexible around this period." />
                <InfoCard icon={HeartPulse} label="Your household" title={profile.hasYoungChildren || profile.hasSeniorsOrAsthma ? "Protect sensitive family members" : "Adjust to how you feel"} detail="Use your household settings to tailor health and commute guidance." />
              </div>
            ) : <div className="mt-4 flex flex-1 items-center justify-center rounded-2xl bg-slate-50 p-4 text-center text-xs text-slate-500">The latest outdoor reading will appear here.</div>}
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-2">
            <QuickAction icon={Wind} title="Check indoor air" detail="Use a sensor or enter a reading" onClick={() => onNavigate("indoor")} />
            <QuickAction icon={TrainFront} title="Rethink a trip" detail="Lower-emission commute ideas" onClick={() => onNavigate("travel")} />
          </div>
          {snapshot && <div className="flex shrink-0 items-center justify-between px-1 text-[9px] text-slate-400"><a href={snapshot.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-slate-700">Open-Meteo CAMS/ECMWF model <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></a><span>{snapshot.fetchedAtIst} IST</span></div>}
        </section>
      </div>
    </div>
  );
}

function InfoCard({ icon: Icon, label, title, detail }: { icon: typeof Wind; label: string; title: string; detail: string }) {
  return <div className="flex min-h-0 items-start gap-3 rounded-2xl border border-slate-100 bg-[#fbfcfb] p-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-900"><Icon className="h-4 w-4" aria-hidden="true" /></span><div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-[0.11em] text-slate-400">{label}</p><p className="mt-0.5 text-xs font-semibold text-slate-900">{title}</p><p className="mt-1 text-[10px] leading-relaxed text-slate-500">{detail}</p></div></div>;
}

function QuickAction({ icon: Icon, title, detail, onClick }: { icon: typeof Wind; title: string; detail: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="group flex min-h-[72px] items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3 text-left transition hover:border-emerald-300 hover:bg-emerald-50/50"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-600 group-hover:bg-white group-hover:text-emerald-900"><Icon className="h-4 w-4" aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-[10px] font-semibold text-slate-900">{title}</span><span className="mt-0.5 block text-[9px] leading-relaxed text-slate-500">{detail}</span></span><ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-emerald-800" aria-hidden="true" /></button>;
}

function IndoorScreen(props: {
  haReadings: Partial<Record<IndoorField, HomeReading>> | null;
  haError: string | null;
  haUrl: string;
  haToken: string;
  haFields: Record<IndoorField, string>;
  isConnecting: boolean;
  connectionFormOpen: boolean;
  advancedOpen: boolean;
  onToggleForm: () => void;
  onToggleAdvanced: () => void;
  onUrlChange: (value: string) => void;
  onTokenChange: (value: string) => void;
  onFieldChange: (field: IndoorField, value: string) => void;
  onConnect: (event: FormEvent<HTMLFormElement>) => void;
  manualPm25: string;
  manualCo2: string;
  manualReadings: ManualReadings | null;
  onManualPm25Change: (value: string) => void;
  onManualCo2Change: (value: string) => void;
  onManualSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClearManual: () => void;
}) {
  const [indoorPane, setIndoorPane] = useState<"readings" | "connect">("readings");
  const connectedEntries = Object.entries(props.haReadings ?? {}).filter(([, value]) => value && !value.error) as Array<[IndoorField, HomeReading]>;
  const readingLabels: Record<IndoorField, string> = { pm25: "PM2.5", pm10: "PM10", co2: "CO₂", voc: "VOC", humidity: "Humidity", purifier: "Purifier" };

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-3 lg:h-full lg:min-h-0 lg:flex-row lg:gap-4">
      <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 lg:hidden" role="tablist" aria-label="Indoor air sections">
        <button type="button" role="tab" aria-selected={indoorPane === "readings"} onClick={() => setIndoorPane("readings")} className={`min-h-11 rounded-lg text-[10px] font-semibold ${indoorPane === "readings" ? "bg-slate-950 text-white" : "text-slate-500"}`}>Room readings</button>
        <button type="button" role="tab" aria-selected={indoorPane === "connect"} onClick={() => setIndoorPane("connect")} className={`min-h-11 rounded-lg text-[10px] font-semibold ${indoorPane === "connect" ? "bg-slate-950 text-white" : "text-slate-500"}`}>Connect a device</button>
      </div>
      <section className={`${indoorPane === "readings" ? "flex" : "hidden"} min-h-0 flex-col rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 lg:flex lg:flex-1`} aria-label="Indoor readings" role="tabpanel">
        <div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${connectedEntries.length ? "bg-emerald-500" : props.manualReadings ? "bg-sky-500" : "bg-slate-300"}`} /><p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">{connectedEntries.length ? "Connected monitor" : props.manualReadings ? "Manual monitor entry" : "No indoor monitor connected"}</p></div><h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-950">Your room, as measured</h2><p className="mt-1 max-w-xl text-[10px] leading-relaxed text-slate-500">Airwise only shows indoor measurements received from your device or entered by you. It won’t invent a room AQI.</p></div><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-900"><Wind className="h-5 w-5" aria-hidden="true" /></span></div>

        {connectedEntries.length ? (
          <div className="mt-4 grid flex-1 auto-rows-min grid-cols-2 gap-2 sm:grid-cols-3">
            {connectedEntries.map(([key, reading]) => <ReadingCard key={key} label={readingLabels[key]} reading={reading} />)}
          </div>
        ) : props.manualReadings ? (
          <div className="mt-4 grid flex-1 auto-rows-min grid-cols-2 gap-2 sm:grid-cols-3">
            <ReadingCard label="PM2.5" value={props.manualReadings.pm25} unit="µg/m³" source="Manual" />
            {props.manualReadings.co2 !== undefined && <ReadingCard label="CO₂" value={props.manualReadings.co2} unit="ppm" source="Manual" />}
            <div className="col-span-2 flex items-center justify-between rounded-2xl bg-sky-50/70 px-3 py-3 text-[10px] text-sky-900 sm:col-span-1"><span>Entered at {props.manualReadings.capturedAt}</span><button type="button" onClick={props.onClearManual} className="min-h-9 font-semibold underline underline-offset-2">Clear</button></div>
          </div>
        ) : (
          <div className="mt-4 flex min-h-[130px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-[#fbfcfb] p-5 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm"><Activity className="h-5 w-5" aria-hidden="true" /></span>
            <p className="mt-3 text-xs font-semibold text-slate-800">Waiting for a real indoor reading</p>
            <p className="mt-1 max-w-sm text-[10px] leading-relaxed text-slate-500">A purifier only provides a measurement if it has a sensor and exposes that reading. Connect a Home Assistant sensor or enter values from a separate monitor.</p>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#f4f7f5] px-3 py-2.5 text-[9px] text-slate-600"><span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-emerald-800" aria-hidden="true" /> Read-only connection · no purifier controls</span>{connectedEntries.length > 0 ? <span>Latest device time is shown per reading</span> : <button type="button" onClick={() => setIndoorPane("connect")} className="min-h-9 font-semibold text-emerald-900">Set up a sensor <ArrowRight className="ml-1 inline h-3 w-3" aria-hidden="true" /></button>}</div>
      </section>

      <section className={`${indoorPane === "connect" ? "flex" : "hidden"} min-h-0 flex-col gap-3 lg:flex lg:w-[390px] lg:shrink-0`} aria-label="Connect an indoor monitor" role="tabpanel">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eaf3ed] text-emerald-950"><Home className="h-4 w-4" aria-hidden="true" /></span><div><h2 className="text-xs font-semibold text-slate-950">Connect Home Assistant</h2><p className="text-[9px] text-slate-500">Bring in your existing room sensors</p></div></div>
          <p className="mt-3 text-[10px] leading-relaxed text-slate-600">If your purifier or air monitor is already connected to Home Assistant, Airwise can read its sensor entities. This connection is read-only.</p>
          <button type="button" onClick={props.onToggleForm} aria-expanded={props.connectionFormOpen} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-3 text-xs font-semibold text-white hover:bg-emerald-950"><span>{props.connectionFormOpen ? "Hide connection form" : props.haReadings ? "Update connection" : "Connect a monitor"}</span><ChevronDown className={`h-3.5 w-3.5 transition-transform ${props.connectionFormOpen ? "rotate-180" : ""}`} aria-hidden="true" /></button>
          {props.haError && <p role="alert" className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[10px] text-rose-800">{props.haError}</p>}
          {props.connectionFormOpen && <form onSubmit={props.onConnect} className="mt-3 space-y-2.5 border-t border-slate-100 pt-3">
            <FormField label="Home Assistant address" id="ha-url" value={props.haUrl} onChange={props.onUrlChange} placeholder="http://homeassistant.local:8123" required />
            <FormField label="Long-lived access token" id="ha-token" type="password" value={props.haToken} onChange={props.onTokenChange} placeholder="Paste your token" required autoComplete="off" />
            <FormField label="PM2.5 sensor entity" id="ha-pm25" value={props.haFields.pm25} onChange={(value) => props.onFieldChange("pm25", value)} placeholder="sensor.living_room_pm25" required />
            <button type="button" onClick={props.onToggleAdvanced} aria-expanded={props.advancedOpen} className="flex min-h-10 w-full items-center justify-between text-left text-[10px] font-semibold text-slate-600"><span>Optional sensors and purifier status</span><ChevronDown className={`h-3.5 w-3.5 transition-transform ${props.advancedOpen ? "rotate-180" : ""}`} aria-hidden="true" /></button>
            {props.advancedOpen && <div className="grid grid-cols-2 gap-2"><FormField label="PM10" id="ha-pm10" value={props.haFields.pm10} onChange={(value) => props.onFieldChange("pm10", value)} placeholder="sensor.pm10" /><FormField label="CO₂" id="ha-co2" value={props.haFields.co2} onChange={(value) => props.onFieldChange("co2", value)} placeholder="sensor.co2" /><FormField label="VOC" id="ha-voc" value={props.haFields.voc} onChange={(value) => props.onFieldChange("voc", value)} placeholder="sensor.voc" /><FormField label="Humidity" id="ha-humidity" value={props.haFields.humidity} onChange={(value) => props.onFieldChange("humidity", value)} placeholder="sensor.humidity" /><div className="col-span-2"><FormField label="Purifier state" id="ha-purifier" value={props.haFields.purifier} onChange={(value) => props.onFieldChange("purifier", value)} placeholder="fan.living_room_purifier" /></div></div>}
            <button type="submit" disabled={props.isConnecting || props.haFields.pm25.trim().length < 3 || props.haToken.trim().length < 12} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300">{props.isConnecting ? <><RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Checking connection…</> : <><Check className="h-3.5 w-3.5" aria-hidden="true" /> Connect and read sensors</>}</button>
            <p className="text-[9px] leading-relaxed text-slate-500">The token stays in this page’s memory and is sent to this app’s server only when you connect. It isn’t saved; reconnect after a reload. Create it in your Home Assistant profile under Security.</p>
          </form>}
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-900"><Activity className="h-4 w-4" aria-hidden="true" /></span><div><h2 className="text-xs font-semibold text-slate-950">Enter a monitor reading</h2><p className="text-[9px] text-slate-500">For devices without a Home Assistant link</p></div></div>
          <form onSubmit={props.onManualSubmit} className="mt-3 grid grid-cols-2 gap-2">
            <FormField label="PM2.5 (µg/m³)" id="manual-pm25" type="number" min="0" step="any" value={props.manualPm25} onChange={props.onManualPm25Change} placeholder="e.g. 12.4" required />
            <FormField label="CO₂ (ppm), optional" id="manual-co2" type="number" min="0" step="any" value={props.manualCo2} onChange={props.onManualCo2Change} placeholder="e.g. 650" />
            <button type="submit" disabled={!props.manualPm25.trim()} className="col-span-2 min-h-11 rounded-xl border border-slate-200 bg-white text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Save this reading</button>
          </form>
        </div>
      </section>
    </div>
  );
}

function ReadingCard({ label, reading, value, unit, source }: { label: string; reading?: HomeReading; value?: number; unit?: string; source?: string }) {
  const numericValue = reading?.state !== undefined ? Number(reading.state) : value;
  const formatted = numericValue !== undefined && Number.isFinite(numericValue) ? Number(numericValue.toFixed(1)).toString() : reading?.state ?? "—";
  const actualUnit = reading?.unit || unit || "";
  const changed = reading?.lastUpdated ? new Date(reading.lastUpdated) : null;
  return <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm"><div className="flex items-start justify-between gap-2"><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>{(source || reading?.state) && <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[8px] font-semibold text-emerald-800">{source ?? "Sensor"}</span>}</div>{reading?.error ? <p className="mt-2 text-[10px] text-rose-700">{reading.error}</p> : <><p className="mt-2 truncate text-xl font-semibold tracking-tight text-slate-950">{formatted}<span className="ml-1 text-[9px] font-medium text-slate-400">{actualUnit}</span></p><p className="mt-1 truncate text-[8px] text-slate-500" title={reading?.label}>{reading?.label ?? "Entered by you"}</p>{changed && <p className="mt-1 text-[8px] text-slate-400">Updated {changed.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</p>}</>}</div>;
}

function FormField({ label, id, value, onChange, placeholder, required, type = "text", min, step, autoComplete }: { label: string; id: string; value: string; onChange: (value: string) => void; placeholder?: string; required?: boolean; type?: string; min?: string; step?: string; autoComplete?: string }) {
  return <div className="min-w-0"><label htmlFor={id} className="mb-1 block text-[9px] font-semibold text-slate-700">{label}</label><input id={id} type={type} min={min} step={step} required={required} autoComplete={autoComplete} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="min-h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-[10px] text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10" /></div>;
}

function TravelScreen({ snapshot, profile, onNavigate }: { snapshot: AirQualitySnapshot | null; profile: HouseholdProfile; onNavigate: (section: AppSection) => void }) {
  const [travelPane, setTravelPane] = useState<"routine" | "ideas">("routine");
  const advice = profile.commuteMode === "public_transit"
    ? { title: "Keep the transit part; reduce roadside time", detail: "Wait away from idling traffic where it’s safe, and choose a quieter parallel street for the final walk." }
    : profile.commuteMode === "work_from_home"
      ? { title: "Combine trips when you do go out", detail: "Group errands into one outing and avoid leaving a vehicle idling while you wait." }
      : { title: "Try a shared or public-transport leg", detail: "Replacing even part of a solo motor trip can reduce vehicle emissions and time spent beside traffic." };
  return <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-3 lg:h-full lg:min-h-0 lg:justify-center">
    <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 lg:hidden" role="tablist" aria-label="Travel sections">
      <button type="button" role="tab" aria-selected={travelPane === "routine"} onClick={() => setTravelPane("routine")} className={`min-h-11 rounded-lg text-[10px] font-semibold ${travelPane === "routine" ? "bg-slate-950 text-white" : "text-slate-500"}`}>My routine</button>
      <button type="button" role="tab" aria-selected={travelPane === "ideas"} onClick={() => setTravelPane("ideas")} className={`min-h-11 rounded-lg text-[10px] font-semibold ${travelPane === "ideas" ? "bg-slate-950 text-white" : "text-slate-500"}`}>Trip ideas</button>
    </div>
    <div className="grid min-h-0 gap-3 lg:flex-1 lg:grid-cols-12 lg:gap-4">
      <div className={`${travelPane === "routine" ? "flex" : "hidden"} flex-col rounded-3xl bg-emerald-950 p-5 text-white sm:p-7 lg:col-span-5 lg:flex`}><div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-emerald-200"><TrainFront className="h-5 w-5" aria-hidden="true" /></div><p className="mt-5 text-[9px] font-bold uppercase tracking-[0.15em] text-emerald-200">Your current routine</p><h2 className="mt-1 text-xl font-semibold">{COMMUTE_LABELS[profile.commuteMode]}</h2><p className="mt-2 text-xs text-emerald-100/80">{profile.commuteDistanceKm} km one way · tailored for {PERSONA_LABELS[profile.persona].toLowerCase()}</p><div className="mt-5 rounded-2xl bg-white/10 p-3 text-[10px] leading-relaxed text-emerald-50">{advice.title}<br /><span className="mt-1 block text-emerald-100/75">{advice.detail}</span></div><button type="button" onClick={() => onNavigate("home")} className="mt-auto inline-flex min-h-11 items-center gap-2 pt-4 text-left text-[10px] font-semibold text-emerald-100 hover:text-white">Check today’s outdoor conditions <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></button></div>
      <div className={`${travelPane === "ideas" ? "grid" : "hidden"} grid-cols-2 gap-2 lg:col-span-7 lg:grid lg:gap-3`}>
        <TravelTip icon={Wind} number="01" title="Time your outdoor effort" body={snapshot?.cleanestWindow ? `The model forecast is comparatively lower around ${snapshot.cleanestWindow.startLabel}–${snapshot.cleanestWindow.endLabel}. It is still outdoor air, so use it as a timing cue rather than a safety guarantee.` : "Check the latest forecast before strenuous outdoor activity."} />
        <TravelTip icon={ShieldCheck} number="02" title="Choose a lower-exposure path" body="When practical, favor streets set back from dense traffic and idling vehicles. Avoid assuming a longer route is cleaner without local evidence." />
        <TravelTip icon={Leaf} number="03" title="Share or combine trips" body="Carpool, public transit, walking and cycling can reduce personal vehicle use. Choose an option that is safe for your route and today’s conditions." />
        <TravelTip icon={HeartPulse} number="04" title="Protect sensitive travelers" body={profile.hasYoungChildren || profile.hasSeniorsOrAsthma ? "Your profile includes a sensitive household member. Keep strenuous exertion flexible and follow their clinician’s advice." : "Keep a well-fitting particulate respirator handy for high-pollution trips, especially beside busy roads."} />
      </div>
    </div>
  </div>;
}

const COMMUTE_LABELS: Record<HouseholdProfile["commuteMode"], string> = {
  car_solo: "Solo car",
  two_wheeler: "Two-wheeler",
  public_transit: "Metro or bus",
  walk_cycle: "Walk or cycle",
  work_from_home: "Work from home",
};

function TravelTip({ icon: Icon, number, title, body }: { icon: typeof Wind; number: string; title: string; body: string }) {
  return <article className="flex min-h-[126px] flex-col rounded-3xl border border-slate-200/80 bg-white p-3 shadow-sm sm:min-h-[146px] sm:p-4"><div className="flex items-center justify-between"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-900"><Icon className="h-4 w-4" aria-hidden="true" /></span><span className="text-[9px] font-bold tracking-[0.14em] text-slate-300">{number}</span></div><h3 className="mt-2 text-[10px] font-semibold text-slate-900 sm:mt-3 sm:text-xs">{title}</h3><p className="mt-1 text-[9px] leading-relaxed text-slate-500 sm:text-[10px]">{body}</p></article>;
}

function LearnScreen({ onNavigate }: { onNavigate: (section: AppSection) => void }) {
  const [learnPane, setLearnPane] = useState<"home" | "travel" | "air">("home");
  const cards = [
    { group: "home", icon: Wind, label: "At home", title: "Filter the air you breathe", body: "Choose a correctly sized HEPA purifier, place it where people spend time, and replace filters as directed. Reduce indoor smoke and cooking fumes at their source." },
    { group: "home", icon: CloudSun, label: "Ventilation", title: "Open windows with context", body: "Ventilate when outdoor air is comparatively cleaner. Plants can make a room pleasant, but they cannot replace particle filtration." },
    { group: "travel", icon: TrainFront, label: "On the move", title: "Cut time beside exhaust", body: "Avoid idling, combine errands, and consider a shared ride or transit when it works for your route. Reduce time beside busy roads." },
    { group: "travel", icon: Leaf, label: "Small changes", title: "Progress without perfection", body: "Shared trips, less idling, and a well-maintained purifier are practical choices. City-wide air also depends on community and policy action." },
    { group: "air", icon: HeartPulse, label: "Health", title: "Keep care personal", body: "Children, older adults, and people with heart, lung, or asthma conditions may need extra care. Follow their clinician’s advice and care plan." },
    { group: "air", icon: Activity, label: "Understanding readings", title: "Models and monitors differ", body: "Outdoor model estimates describe a regional grid. Indoor readings come from a device in one room; sensors can vary and should follow maker guidance." },
  ] as const;
  const visibleCards = cards.filter((card) => card.group === learnPane);
  return <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-3 lg:h-full lg:min-h-0 lg:justify-center">
    <div className="grid shrink-0 grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1 lg:hidden" role="tablist" aria-label="Learn topics">
      <button type="button" role="tab" aria-selected={learnPane === "home"} onClick={() => setLearnPane("home")} className={`min-h-11 rounded-lg text-[10px] font-semibold ${learnPane === "home" ? "bg-slate-950 text-white" : "text-slate-500"}`}>At home</button>
      <button type="button" role="tab" aria-selected={learnPane === "travel"} onClick={() => setLearnPane("travel")} className={`min-h-11 rounded-lg text-[10px] font-semibold ${learnPane === "travel" ? "bg-slate-950 text-white" : "text-slate-500"}`}>Travel</button>
      <button type="button" role="tab" aria-selected={learnPane === "air"} onClick={() => setLearnPane("air")} className={`min-h-11 rounded-lg text-[10px] font-semibold ${learnPane === "air" ? "bg-slate-950 text-white" : "text-slate-500"}`}>Air &amp; health</button>
    </div>
    <div className="grid min-h-0 grid-cols-2 gap-2 lg:hidden">
      {visibleCards.map((card) => <LearnCard key={card.title} icon={card.icon} label={card.label} title={card.title} body={card.body} />)}
    </div>
    <div className="hidden min-h-0 grid-cols-3 gap-3 lg:grid">
      {cards.map((card) => <LearnCard key={card.title} icon={card.icon} label={card.label} title={card.title} body={card.body} />)}
    </div>
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-100 bg-[#eef5f0] p-3 sm:p-4"><div><p className="text-[10px] font-semibold text-slate-900">Have a room sensor already?</p><p className="mt-1 text-[9px] text-slate-600">Connect it through Home Assistant or enter a reading from your device.</p></div><button type="button" onClick={() => onNavigate("indoor")} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-950 px-3 text-[10px] font-semibold text-white hover:bg-emerald-900">Set up indoor air <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></button></div>
  </div>;
}

function LearnCard({ icon: Icon, label, title, body }: { icon: typeof Wind; label: string; title: string; body: string }) {
  return <article className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-900"><Icon className="h-4 w-4" aria-hidden="true" /></span><p className="mt-4 text-[9px] font-bold uppercase tracking-[0.13em] text-emerald-800">{label}</p><h2 className="mt-1 text-sm font-semibold text-slate-950">{title}</h2><p className="mt-2 text-[10px] leading-relaxed text-slate-600">{body}</p></article>;
}

function PlanScreen({ snapshot, profile, plan, loading, error, onCreate }: { snapshot: AirQualitySnapshot | null; profile: HouseholdProfile; plan: AssistantPlanResponse | null; loading: boolean; error: string | null; onCreate: () => void }) {
  if (!snapshot) return <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-6 text-center"><CloudSun className="h-8 w-8 text-slate-400" aria-hidden="true" /><h2 className="mt-3 text-sm font-semibold">Waiting for outdoor data</h2><p className="mt-1 text-xs text-slate-500">The optional plan will use the selected city reading when it is available.</p></div>;
  return <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-3 lg:h-full lg:min-h-0 lg:justify-center">
    {!plan ? <div className="mx-auto flex min-h-[360px] w-full max-w-2xl flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-10"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-900"><Sparkles className="h-6 w-6" aria-hidden="true" /></span><p className="mt-4 text-[9px] font-bold uppercase tracking-[0.15em] text-emerald-800">Optional, by request</p><h2 className="mt-1 text-lg font-semibold text-slate-950">Build a plan around your day</h2><p className="mt-2 max-w-md text-xs leading-relaxed text-slate-500">Use your current {snapshot.locationLabel} reading and the household details you chose. You can update the profile at any time.</p>{error && <p role="alert" className="mt-3 text-xs text-rose-700">{error}</p>}<button type="button" onClick={onCreate} disabled={loading} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-950 px-5 text-xs font-semibold text-white hover:bg-emerald-950 disabled:opacity-60">{loading ? <><RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Creating…</> : <>Create my plan <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></>}</button><p className="mt-3 text-[9px] text-slate-400">Nothing runs until you press the button.</p></div> : <>
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"><div><p className="text-[9px] font-bold uppercase tracking-[0.14em] text-emerald-800">For {PERSONA_LABELS[profile.persona].toLowerCase()} · {snapshot.locationLabel}</p><h2 className="mt-1 text-sm font-semibold text-slate-950">{plan.summary}</h2></div><button type="button" onClick={onCreate} disabled={loading} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-slate-200 px-3 text-[10px] font-semibold text-slate-700 hover:bg-slate-50">{loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />} Refresh</button></div>
      <div className="grid min-h-0 gap-3 lg:flex-1 lg:grid-cols-3">{plan.dailyRoutines.map((routine, index) => <article key={`${routine.period}-${index}`} className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm"><p className="text-[9px] font-bold uppercase tracking-[0.13em] text-emerald-800">{routine.period} · {routine.timeWindow}</p><h3 className="mt-2 text-xs font-semibold leading-relaxed text-slate-900">{routine.recommendation}</h3><p className="mt-2 text-[10px] leading-relaxed text-slate-500">{routine.whyThisTime}</p></article>)}</div>
      <div className="grid gap-3 md:grid-cols-2"><article className="rounded-3xl border border-slate-200 bg-white p-4"><div className="flex items-center gap-2 text-[10px] font-semibold text-slate-500"><Wind className="h-3.5 w-3.5" aria-hidden="true" /> Indoor air</div><p className="mt-2 text-xs font-semibold text-slate-900">{plan.indoorGuidance[0]?.title ?? "Indoor guidance"}</p><p className="mt-1 text-[10px] leading-relaxed text-slate-500">{plan.indoorGuidance[0]?.action}</p></article><article className="rounded-3xl border border-slate-200 bg-white p-4"><div className="flex items-center gap-2 text-[10px] font-semibold text-slate-500"><Leaf className="h-3.5 w-3.5" aria-hidden="true" /> Lower-emission option</div><p className="mt-2 text-xs font-semibold text-slate-900">{plan.sustainableAlternatives[0]?.suggestedAlternative ?? "Sustainable alternative"}</p><p className="mt-1 text-[10px] leading-relaxed text-slate-500">{plan.sustainableAlternatives[0]?.directImpact}</p></article></div>
    </>}
  </div>;
}

export { CATEGORIES };
