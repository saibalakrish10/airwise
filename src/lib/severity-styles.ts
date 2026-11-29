import type { NaqiCategory } from "./types";

export interface CategoryStyle {
  badgeClass: string;
  barClass: string;
  borderClass: string;
  surfaceClass: string;
  textClass: string;
  rangeLabel: string;
}

const CATEGORY_STYLES: Record<NaqiCategory, CategoryStyle> = {
  Good: {
    badgeClass: "bg-[#E8F1EB] text-[#224B34] border-[#C9DFD0]",
    barClass: "bg-[#4F8A67]",
    borderClass: "border-stone-200",
    surfaceClass: "bg-[#F3F8F5]",
    textClass: "text-[#224B34]",
    rangeLabel: "0–50",
  },
  Satisfactory: {
    badgeClass: "bg-[#EAF2F0] text-[#234C48] border-[#CBE0DC]",
    barClass: "bg-[#558B84]",
    borderClass: "border-stone-200",
    surfaceClass: "bg-[#F3F7F6]",
    textClass: "text-[#234C48]",
    rangeLabel: "51–100",
  },
  Moderate: {
    badgeClass: "bg-[#F6EFE2] text-[#684C1E] border-[#E5D5B5]",
    barClass: "bg-[#B88940]",
    borderClass: "border-stone-200",
    surfaceClass: "bg-[#FAF6EE]",
    textClass: "text-[#684C1E]",
    rangeLabel: "101–200",
  },
  Poor: {
    badgeClass: "bg-[#F7EAE2] text-[#7A3F21] border-[#E8C9B7]",
    barClass: "bg-[#C26A3D]",
    borderClass: "border-stone-200",
    surfaceClass: "bg-[#FBF4F0]",
    textClass: "text-[#7A3F21]",
    rangeLabel: "201–300",
  },
  "Very Poor": {
    badgeClass: "bg-[#F5E6E7] text-[#782C33] border-[#E3C1C4]",
    barClass: "bg-[#AD4B54]",
    borderClass: "border-stone-200",
    surfaceClass: "bg-[#FAF2F3]",
    textClass: "text-[#782C33]",
    rangeLabel: "301–400",
  },
  Severe: {
    badgeClass: "bg-[#EFE0E2] text-[#5C1D24] border-[#D8B4B8]",
    barClass: "bg-[#8B2F39]",
    borderClass: "border-stone-200",
    surfaceClass: "bg-[#F7ECEE]",
    textClass: "text-[#5C1D24]",
    rangeLabel: "401–500",
  },
};

export function getNaqiStyle(category: NaqiCategory): CategoryStyle {
  return CATEGORY_STYLES[category];
}
