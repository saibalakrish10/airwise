"use client";

import { useEffect } from "react";
import { Baby, Briefcase, Check, HeartPulse, UserCheck, X } from "lucide-react";
import type {
  CommuteMode,
  CookingFuel,
  HouseholdPersona,
  HouseholdProfile,
} from "@/lib/types";

interface HouseholdDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  profile: HouseholdProfile;
  onChange: (next: HouseholdProfile) => void;
  onApplyAndRefresh: () => void;
}

const PERSONA_OPTIONS: Array<{
  id: HouseholdPersona;
  label: string;
  hint: string;
  icon: typeof Baby;
}> = [
  { id: "family_kids", label: "Family & Kids", hint: "School & play guidance", icon: Baby },
  { id: "commuter", label: "Daily Commuter", hint: "Transit & mask planning", icon: Briefcase },
  { id: "senior_care", label: "Senior Care", hint: "Respiratory precaution", icon: HeartPulse },
  { id: "student_active", label: "Student / Active", hint: "Outdoor activity timing", icon: UserCheck },
];

export function HouseholdDrawer({
  isOpen,
  onClose,
  profile,
  onChange,
  onApplyAndRefresh,
}: HouseholdDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function updateField<K extends keyof HouseholdProfile>(key: K, value: HouseholdProfile[K]) {
    onChange({ ...profile, [key]: value });
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-stone-950/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="household-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-xl border-l border-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div>
            <h2 id="household-drawer-title" className="text-base font-semibold text-stone-900">
              Household &amp; Lifestyle
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Personalizes routines, indoor care, and commute advice
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close household menu"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <fieldset>
            <legend className="text-xs font-medium text-stone-700 mb-2">Household Profile</legend>
            <div className="grid grid-cols-2 gap-2">
              {PERSONA_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = profile.persona === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateField("persona", option.id)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? "border-stone-900 bg-stone-900 text-white"
                        : "border-stone-200 bg-stone-50/70 text-stone-800 hover:bg-stone-100"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 mt-0.5 ${selected ? "text-stone-200" : "text-stone-500"}`}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="text-xs font-medium">{option.label}</div>
                      <div
                        className={`text-[11px] ${selected ? "text-stone-300" : "text-stone-500"}`}
                      >
                        {option.hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="drawer-commute" className="block text-xs font-medium text-stone-700 mb-1">
                Commute Mode
              </label>
              <select
                id="drawer-commute"
                value={profile.commuteMode}
                onChange={(e) => updateField("commuteMode", e.target.value as CommuteMode)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-500 focus:outline-none"
              >
                <option value="car_solo">Solo Car</option>
                <option value="two_wheeler">Two-Wheeler</option>
                <option value="public_transit">Metro / Bus</option>
                <option value="walk_cycle">Walk / Cycle</option>
                <option value="work_from_home">Work from Home</option>
              </select>
            </div>

            <div>
              <label htmlFor="drawer-distance" className="block text-xs font-medium text-stone-700 mb-1">
                One-Way Distance (km)
              </label>
              <input
                id="drawer-distance"
                type="number"
                min={0}
                max={200}
                value={profile.commuteDistanceKm}
                onChange={(e) =>
                  updateField(
                    "commuteDistanceKm",
                    Math.max(0, Math.min(200, Number(e.target.value) || 0))
                  )
                }
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="drawer-members" className="block text-xs font-medium text-stone-700 mb-1">
                Members
              </label>
              <input
                id="drawer-members"
                type="number"
                min={1}
                max={20}
                value={profile.householdSize}
                onChange={(e) =>
                  updateField(
                    "householdSize",
                    Math.max(1, Math.min(20, Number(e.target.value) || 1))
                  )
                }
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="drawer-fuel" className="block text-xs font-medium text-stone-700 mb-1">
                Cooking Fuel
              </label>
              <select
                id="drawer-fuel"
                value={profile.cookingFuel}
                onChange={(e) => updateField("cookingFuel", e.target.value as CookingFuel)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-500 focus:outline-none"
              >
                <option value="lpg_png">LPG / PNG</option>
                <option value="electric_induction">Electric / Induction</option>
                <option value="solid_biomass">Solid Fuel</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
            <label className="flex items-center gap-2.5 text-xs font-medium text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={profile.hasYoungChildren}
                onChange={(e) => updateField("hasYoungChildren", e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-stone-900 focus:ring-stone-700"
              />
              Young children at home
            </label>
            <label className="flex items-center gap-2.5 text-xs font-medium text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={profile.hasSeniorsOrAsthma}
                onChange={(e) => updateField("hasSeniorsOrAsthma", e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-stone-900 focus:ring-stone-700"
              />
              Senior citizens or respiratory sensitivity
            </label>
            <label className="flex items-center gap-2.5 text-xs font-medium text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={profile.hasAirPurifier}
                onChange={(e) => updateField("hasAirPurifier", e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-stone-900 focus:ring-stone-700"
              />
              HEPA air purifier indoors
            </label>
          </div>

          <div>
            <label htmlFor="drawer-notes" className="block text-xs font-medium text-stone-700 mb-1">
              Daily Routine Notes (optional)
            </label>
            <textarea
              id="drawer-notes"
              rows={3}
              maxLength={400}
              value={profile.notes ?? ""}
              onChange={(e) => updateField("notes", e.target.value)}
              placeholder="e.g., School drop at 7:30 AM, evening walk at 6 PM..."
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="border-t border-stone-200 p-4 flex items-center justify-end gap-2 bg-stone-50">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyAndRefresh();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Save &amp; Update Plan
          </button>
        </div>
      </div>
    </div>
  );
}

