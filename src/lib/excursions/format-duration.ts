import type { ManagedExcursion } from "@/lib/content/managed-excursion";
import type { Dictionary } from "@/lib/i18n/dictionary";

export function formatExcursionDuration(
  { durationDays, teaser, title }: Pick<ManagedExcursion, "durationDays" | "teaser" | "title">,
  { locale, excursions: text }: Dictionary,
) {
  if (durationDays != null) return text.days(durationDays);

  // Older listings store a labelled duration in the summary, including ranges and hours.
  const summary = teaser[locale]?.match(/^\s*(?:Ilgums|Duration|Durée|Продолжительность|Длительность)\s*[:·–-]\s*(.+)$/im);
  if (summary && (locale === "lv" || !/^\s*Ilgums/i.test(summary[0]))) {
    return summary[1].trim();
  }

  const days = teaser.lv.match(/^\s*Ilgums\s*[:·–-]\s*(\d+)(?:\s*[-–]\s*(\d+))?\s+dienas?\b/im);
  if (days) {
    return days[2] ? `${days[1]}–${text.days(Number(days[2]))}` : text.days(Number(days[1]));
  }
  return /vienā dienā/i.test(title.lv) ? text.days(1) : text.durationUnset;
}
