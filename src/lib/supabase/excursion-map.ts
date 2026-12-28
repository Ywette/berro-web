import {
  isExcursionLogoVariant,
  parseExcursionDurationDays,
  parseExcursionPlannedDate,
  parseExcursionPrice,
  type ManagedExcursion,
} from "@/lib/content/managed-excursion";
import {
  isExcursionRegion,
  parseExcursionRegions,
  type ExcursionRegion,
} from "@/lib/content/excursions";
import type { Localized } from "@/lib/i18n/locale";
import { parseLocalizedText } from "@/lib/i18n/localized-content";

export type ExcursionRow = {
  id: string;
  slug: string;
  title: Localized | string;
  images: unknown;
  logo_variant: string;
  route: Localized | string;
  teaser: Localized | string;
  details: Localized | string;
  excoursion_plan?: ManagedExcursion["descriptionDocument"];
  region: string | null;
  regions?: unknown;
  price?: number | string | null;
  duration_days?: number | string | null;
  planned_date?: string | null;
  video_url?: string | null;
  is_active: boolean;
  /** Written only by reordering, so ordinary saves keep the position. */
  sort_order?: number | null;
};

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function regionsFromRow(row: ExcursionRow): ExcursionRegion[] {
  const fromList = parseExcursionRegions(row.regions);
  if (fromList.length > 0) return fromList;
  return isExcursionRegion(row.region) ? [row.region] : [];
}

export function excursionFromRow(row: ExcursionRow): ManagedExcursion {
  const regions = regionsFromRow(row);
  return {
    id: row.id,
    slug: row.slug,
    title: parseLocalizedText(row.title),
    images: asStringArray(row.images),
    logoVariant: isExcursionLogoVariant(row.logo_variant) ? row.logo_variant : "dark",
    route: parseLocalizedText(row.route),
    teaser: parseLocalizedText(row.teaser),
    details: parseLocalizedText(row.details),
    descriptionDocument: row.excoursion_plan ?? null,
    regions,
    price: parseExcursionPrice(row.price),
    durationDays: parseExcursionDurationDays(row.duration_days),
    plannedDate: parseExcursionPlannedDate(row.planned_date),
    videoUrl: row.video_url ?? null,
    isActive: row.is_active !== false,
  };
}

export function excursionToRow(excursion: ManagedExcursion): ExcursionRow {
  return {
    id: excursion.id,
    slug: excursion.slug,
    title: excursion.title,
    images: excursion.images,
    logo_variant: excursion.logoVariant,
    route: excursion.route,
    teaser: excursion.teaser,
    details: excursion.details,
    ...(excursion.descriptionDocument !== undefined && {
      excoursion_plan: excursion.descriptionDocument,
    }),
    // Keep legacy single column for older readers; prefer first selected region.
    region: excursion.regions[0] ?? null,
    regions: excursion.regions,
    price: excursion.price,
    duration_days: excursion.durationDays,
    planned_date: excursion.plannedDate ?? null,
    is_active: excursion.isActive,
    // Left out when unused, so saving still works before migration 034.
    ...(excursion.videoUrl !== undefined && { video_url: excursion.videoUrl }),
  };
}
