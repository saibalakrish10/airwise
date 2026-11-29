export interface IndianCity {
  name: string;
  state: string;
  latitude: number;
  longitude: number;
}

export interface PollutantReadings {
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  coUgM3: number | null;
  o3: number | null;
  europeanAqi: number | null;
  usAqi: number | null;
}

export type NaqiCategory =
  | "Good"
  | "Satisfactory"
  | "Moderate"
  | "Poor"
  | "Very Poor"
  | "Severe";

export interface NaqiResult {
  index: number;
  category: NaqiCategory;
  dominantPollutant: string;
  healthStatement: string;
  subIndices: Record<string, number>;
}

export interface HourlyForecastPoint {
  timeIso: string;
  timeIstLabel: string;
  hourIst: number;
  pm25: number;
  pm10: number;
  naqi: number;
  category: NaqiCategory;
}

export interface AirWindow {
  startLabel: string;
  endLabel: string;
  avgNaqi: number;
  avgPm25: number;
}

export interface AirQualitySnapshot {
  locationLabel: string;
  stateLabel: string;
  latitude: number;
  longitude: number;
  fetchedAtIso: string;
  fetchedAtIst: string;
  sourceName: string;
  sourceUrl: string;
  methodologyNote: string;
  current: PollutantReadings;
  naqi: NaqiResult;
  hourly: HourlyForecastPoint[];
  cleanestWindow: AirWindow | null;
  peakSmogWindow: AirWindow | null;
}

export type HouseholdPersona =
  | "family_kids"
  | "commuter"
  | "senior_care"
  | "student_active";

export type CommuteMode =
  | "car_solo"
  | "two_wheeler"
  | "public_transit"
  | "walk_cycle"
  | "work_from_home";

export type CookingFuel = "lpg_png" | "electric_induction" | "solid_biomass";

export interface HouseholdProfile {
  persona: HouseholdPersona;
  householdSize: number;
  hasYoungChildren: boolean;
  hasSeniorsOrAsthma: boolean;
  commuteMode: CommuteMode;
  commuteDistanceKm: number;
  hasAirPurifier: boolean;
  cookingFuel: CookingFuel;
  notes?: string;
}

export interface EvaluatorPreset {
  id: string;
  title: string;
  subtitle: string;
  city: IndianCity;
  profile: HouseholdProfile;
}

export interface RoutineSlot {
  period: "Morning" | "Afternoon" | "Evening";
  timeWindow: string;
  recommendation: string;
  whyThisTime: string;
  emissionSavedHint: string;
  priority: "high" | "medium" | "low";
}

export interface IndoorHack {
  title: string;
  action: string;
  reason: string;
  priority: "immediate" | "daily" | "preventive";
  costLevel: "Zero cost" | "Low cost" | "Equipment";
}

export interface SustainableAlternative {
  currentHabit: string;
  suggestedAlternative: string;
  whyRecommended: string;
  directImpact: string;
  estimatedCo2SavedKgPerWeek: number;
  exposureReductionPercent: number;
}

export interface AssistantPlanResponse {
  generatedBy: "gemini" | "fallback";
  modelUsed: string;
  fallbackReason?: string;
  summary: string;
  urgencyLevel: "low" | "moderate" | "high" | "critical";
  dailyRoutines: RoutineSlot[];
  indoorGuidance: IndoorHack[];
  sustainableAlternatives: SustainableAlternative[];
  maskAndHealthGuidance: string[];
  dataCitation: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestampIst?: string;
}

