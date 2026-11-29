export function tripDurationDays(departure: string | null, arrival: string | null): number | null {
  if (!departure || !arrival) return null;
  const start = Date.parse(`${departure}T00:00:00Z`);
  const end = Date.parse(`${arrival}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.round((end - start) / 86_400_000) + 1;
}

export function formatTripDuration(
  days: number | null,
  locale: string,
  plural: string,
  departureAt?: string | null,
  arrivalAt?: string | null,
): string {
  if (days === null) return "—";
  const singular = new Intl.PluralRules(locale).select(days) === "one";
  const word = singular ? ({ lv: "kalendārā diena", en: "calendar day", fr: "jour calendaire" }[locale] ?? plural) : plural;
  const calendarDays = `${days} ${word}`;
  const start = bookingTimestamp(departureAt);
  const end = bookingTimestamp(arrivalAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return calendarDays;
  const minutes = Math.floor((end - start) / 60_000);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${calendarDays} (${hours} h${remainder ? ` ${remainder} min` : ""})`;
}

function bookingTimestamp(value: string | null | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return NaN;
  // Order timestamps use Riga wall time, including values stored with a UTC suffix.
  return Date.parse(`${value.slice(0, 16)}:00Z`);
}
