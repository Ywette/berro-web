import type { ManagedExcursion } from "@/lib/content/managed-excursion";
import { COMPANY_DOCUMENTS_BUCKET } from "@/lib/documents/upload";
import { shiftDatetimeLocal } from "@/lib/excursions/booking-prefill";
import type { Locale } from "@/lib/i18n/locale";
import type { QuoteOrderInput } from "@/lib/orders/session-orders";
import { createStop, decodeStops, encodeStops } from "@/lib/orders/stops";
import { extractPlanFieldsWithAi } from "@/lib/plan-document/ai-extract";
import { readPlanDocumentFile } from "@/lib/plan-document/read-file";
import type { ExtractedPlanFields } from "@/lib/plan-document/types";
import { createServiceSupabaseClient } from "@/lib/supabase/server";

/** Reads the excursion's attached description document; null if there is none or it cannot be read. */
export async function readExcursionPlan(
  excursion: ManagedExcursion,
  departure: string | undefined,
  locale: Locale,
): Promise<ExtractedPlanFields | null> {
  const document = excursion.descriptionDocument;
  const supabase = createServiceSupabaseClient();
  if (!document || !supabase) return null;

  try {
    const { data, error } = await supabase.storage.from(COMPANY_DOCUMENTS_BUCKET).download(document.filePath);
    if (error || !data) throw new Error(error?.message ?? "empty download");
    const text = await readPlanDocumentFile(new File([data], document.fileName));
    const date = departure?.slice(0, 10);
    const result = await extractPlanFieldsWithAi(text, locale, date ? `The trip departs on ${date}.` : "");
    if (result.status !== "ok") throw new Error(result.detail ?? result.status);
    return result.fields;
  } catch (error) {
    console.warn("[orders] excursion description not read", error instanceof Error ? error.message : error);
    return null;
  }
}

/**
 * Times of a ready excursion come only from its description, and it never has waiting times.
 * Without a description the order keeps the selected date and the catalog route.
 */
export function applyExcursionPlan(input: QuoteOrderInput, plan: ExtractedPlanFields | null): QuoteOrderInput {
  const date = input.departure?.slice(0, 10);
  // Move the document's dates onto the booked departure date.
  const offset = date && plan?.departure
    ? (Date.parse(date) - Date.parse(plan.departure.slice(0, 10))) / 86_400_000
    : 0;
  const shift = (value: string | undefined) => value ? shiftDatetimeLocal(value, offset) : undefined;
  const time = plan?.departure?.slice(10);
  const departure = date && time ? `${date}${time}` : input.departure;
  const returnAt = shift(plan?.returnAt);
  const planStops = plan?.stops?.length
    ? encodeStops(plan.stops.map((stop) => ({
        ...createStop(stop.name, 0),
        arrivalAt: shift(stop.arrivalAt),
        departureAt: shift(stop.departureAt),
        withoutLocation: stop.withoutLocation,
      })))
    : undefined;
  const catalogStops = encodeStops(decodeStops(input.stops).map((stop) => ({ ...stop, waitMinutes: 0 })));

  return {
    ...input,
    departure,
    returnAt: returnAt && date && returnAt.slice(0, 10) >= date ? returnAt : undefined,
    // Take the route as a whole, so document stops are not mixed with catalog endpoints.
    ...(planStops && {
      stops: planStops,
      ...(plan?.pickup && { pickup: plan.pickup, pickupPlace: undefined }),
      ...(plan?.dropoff && { dropoff: plan.dropoff, dropoffPlace: undefined }),
    }),
    ...(!planStops && { stops: catalogStops }),
    otherWaitingMinutes: undefined,
    waitingMinutes: undefined,
  };
}
