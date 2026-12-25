import { computeRoute } from "@/lib/places/server";
import { decodeStops } from "@/lib/orders/stops";
import { sameRouteLocation } from "@/lib/orders/format-address";
import { earliestArrival, tripSchedule } from "@/lib/orders/arrival-time";
import { tripDurationDays } from "@/lib/orders/trip-duration";
import { dictionaries, parseLocale } from "@/lib/i18n/dictionary";
import { sendNewOrderEmail } from "@/lib/email/send-order-email";
import { sendOrderThankYouEmail } from "@/lib/email/send-order-thank-you";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import {
  orderFromQuoteInput,
  type QuoteOrderInput,
} from "@/lib/orders/session-orders";
import type { StaffOrder } from "@/types/dashboard";

export const ORDER_PLANS_BUCKET = "order-plans";
export const ORDERS_TABLE = "orders";

const maxPlanBytes = 4 * 1024 * 1024;
const allowedExtensions = new Set([".pdf", ".doc", ".docx", ".txt"]);

export type SaveOrderResult =
  | { ok: true; order: StaffOrder }
  | { ok: false; error: string };

function sanitizeFileName(name: string) {
  const base = name.replace(/[/\\?%*:|"<>]/g, "_").trim() || "plan";
  return base.slice(0, 180);
}

function extensionOf(name: string) {
  const index = name.lastIndexOf(".");
  return index >= 0 ? name.slice(index).toLowerCase() : "";
}

async function ensureOrderPlansBucket(
  supabase: NonNullable<ReturnType<typeof createServiceSupabaseClient>>,
) {
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) {
    console.error("[orders] list buckets failed", listError.message);
    return { ok: false as const, error: listError.message };
  }
  if (buckets?.some((bucket) => bucket.name === ORDER_PLANS_BUCKET)) {
    return { ok: true as const };
  }

  const { error: createError } = await supabase.storage.createBucket(ORDER_PLANS_BUCKET, {
    public: false,
    fileSizeLimit: maxPlanBytes,
    allowedMimeTypes: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
    ],
  });

  if (createError && !/already exists|duplicate/i.test(createError.message)) {
    console.error("[orders] create bucket failed", createError.message);
    return {
      ok: false as const,
      error:
        "Storage bucket `order-plans` is missing. Run supabase/migrations/004_order_plan_documents.sql in the Supabase SQL Editor.",
    };
  }

  return { ok: true as const };
}

export async function uploadOrderPlanDocument(
  orderId: string,
  file: File,
): Promise<{ path: string; name: string } | { error: string }> {
  const supabase = createServiceSupabaseClient();
  if (!supabase) return { error: "Supabase is not configured." };

  const name = sanitizeFileName(file.name);
  const extension = extensionOf(name);
  if (!allowedExtensions.has(extension)) {
    return { error: "Unsupported document type." };
  }
  if (file.size > maxPlanBytes) {
    return { error: "Document is too large (max 4 MB)." };
  }

  const bucket = await ensureOrderPlansBucket(supabase);
  if (!bucket.ok) return { error: bucket.error };

  const path = `${orderId}/${Date.now()}-${name}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error } = await supabase.storage.from(ORDER_PLANS_BUCKET).upload(path, buffer, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });

  if (error) {
    console.error("[orders] plan upload failed", error.message);
    if (/bucket not found/i.test(error.message)) {
      return {
        error:
          "Storage bucket `order-plans` is missing. Run supabase/migrations/004_order_plan_documents.sql in the Supabase SQL Editor.",
      };
    }
    return { error: error.message };
  }

  return { path, name };
}

export function staffOrderToRow(order: StaffOrder, input: QuoteOrderInput) {
  return {
    id: order.id,
    ...(input.locale ? { request_locale: input.locale } : {}),
    ...(order.excursionSlug ? { excursion_slug: order.excursionSlug, excursion_title: order.excursionTitle } : {}),
    ...(order.routeEstimate ? { route_estimate: order.routeEstimate } : {}),
    origin: order.origin,
    destination: order.destination,
    return_to: order.returnTo,
    passenger_count: order.passengerCount,
    requestor_name: order.requestorName,
    requestor_company: order.requestorCompany,
    requestor_email: order.requestorEmail,
    requestor_phone: order.requestorPhone,
    heard_about: order.heardAbout,
    heard_about_detail: order.heardAboutDetail,
    ...(order.waterRequested ? { water_requested: true } : {}),
    ...(order.marketingConsent ? { marketing_consent: true } : {}),
    ...(order.requestNotes ? { request_notes: order.requestNotes } : {}),
    travel_type: order.travelType,
    travel_type_detail: order.travelTypeDetail,
    trip: input.trip?.trim() || null,
    trip_mode:
      input.tripMode === "oneWay" || input.tripMode === "roundTrip" ? input.tripMode : null,
    status: order.status,
    departure_on: order.departureOn,
    return_on: order.returnOn,
    departure_at: toTimestamptz(input.departure),
    return_at: toTimestamptz(order.returnAt ?? undefined),
    stops: order.stops ?? [],
    waiting_minutes: order.waitingMinutes,
    plan_document: order.planDocument,
    ...(order.planDescription ? { plan_description: order.planDescription } : {}),
    plan_document_path: order.planDocumentPath,
    assigned_driver_id: order.assignedDriverId,
    assigned_driver_name: order.assignedDriverName,
    assigned_guide_id: order.assignedGuideId,
    assigned_guide_name: order.assignedGuideName,
    assigned_vehicle_id: order.assignedVehicleId,
    ...(order.assignments ? { assignments: order.assignments } : {}),
    updated_at: new Date().toISOString(),
  };
}

function toTimestamptz(value: string | undefined) {
  const match = value?.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  return `${year}-${month}-${day}T${hour}:${minute}:00.000Z`;
}

export async function insertOrder(
  input: QuoteOrderInput,
  planFile?: File | null,
): Promise<SaveOrderResult> {
  const supabase = createServiceSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const order = orderFromQuoteInput(input);

  const stops = decodeStops(input.stops);
  const routeStops = stops.filter((stop) => !stop.withoutLocation);
  const locale = parseLocale(input.locale);
  const hasEndpoints = input.pickup?.trim() && input.dropoff?.trim();
  const noDriving = Boolean(hasEndpoints && !routeStops.length &&
    sameRouteLocation(input.pickup ?? "", input.dropoff ?? "", input.pickupPlace, input.dropoffPlace));
  let legMinutes: number[] | undefined = noDriving ? [0] : undefined;
  if (hasEndpoints && !noDriving) {
    try {
      const route = await computeRoute(
        { label: input.pickup, place: input.pickupPlace },
        { label: input.dropoff, place: input.dropoffPlace },
        locale,
        routeStops.map((stop) => ({ label: stop.name, place: stop.placeId })),
      );
      if (route && !route.estimated && route.distanceKm !== null) {
        order.routeEstimate = {
          distanceKm: route.distanceKm, durationMinutes: route.durationMinutes, mapsUrl: route.mapsUrl,
          legMinutes: route.legMinutes,
          tightTurnarounds: route.tightTurnarounds,
        };
        legMinutes = route.legMinutes;
      }
    } catch {
      console.warn("[orders] route lookup unavailable");
    }
  }

  const waitingInput = Number(input.otherWaitingMinutes ?? "");
  const otherWaiting = Number.isFinite(waitingInput) ? Math.max(0, Math.round(waitingInput)) : 0;
  const schedule = tripSchedule(input.departure, stops, legMinutes, otherWaiting, input.excursionSlug ? undefined : input.returnAt);
  const minimumEnd = schedule.minimumArrivalAt ?? earliestArrival(
    input.departure,
    order.routeEstimate?.durationMinutes,
    stops,
    otherWaiting,
  );
  if (!input.excursionSlug && schedule.conflict) return { ok: false, error: dictionaries[locale].hero.stopTimeConflict };
  if (!input.excursionSlug && minimumEnd && input.returnAt && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.returnAt) && input.returnAt < minimumEnd) {
    return { ok: false, error: dictionaries[locale].hero.tripEndTooEarly };
  }
  // Excursion stops keep only what was written: no calculated times or waiting.
  order.stops = (input.excursionSlug ? stops : schedule.stops).map(({ name, waitMinutes, arrivalAt, departureAt, withoutLocation }) => ({
    name, waitMinutes, arrivalAt, departureAt, withoutLocation,
  }));
  if (!input.excursionSlug && (schedule.backCalculatedLastStop || stops.some((stop) => stop.departureAt || stop.arrivalAt))) {
    order.waitingMinutes = schedule.stops.reduce((sum, stop) => sum + stop.waitMinutes, schedule.backCalculatedLastStop ? 0 : otherWaiting) || null;
  }
  if (!input.excursionSlug && !input.returnAt && schedule.arrivalAt) {
    order.returnAt = schedule.arrivalAt;
    order.returnOn = schedule.arrivalAt.slice(0, 10);
    order.tripDurationDays = tripDurationDays(order.departureOn, order.returnOn);
  }

  if (planFile && planFile.size > 0) {
    const uploaded = await uploadOrderPlanDocument(order.id, planFile);
    if ("error" in uploaded) {
      return { ok: false, error: uploaded.error };
    }
    order.planDocument = uploaded.name;
    order.planDocumentPath = uploaded.path;
  } else if (input.planDocument?.trim()) {
    order.planDocument = input.planDocument.trim();
  }

  const row = staffOrderToRow(order, input);
  const insertWithReference = () => supabase.from(ORDERS_TABLE).insert(row).select("reference").single();
  let { data, error } = await insertWithReference();
  for (let retry = 0; retry < 2 && error && /column|schema cache/i.test(error.message); retry++) {
    if ("request_locale" in row && /request_locale/i.test(error.message)) {
      delete row.request_locale;
    } else if ("excursion_slug" in row && /excursion_(slug|title)/i.test(error.message)) {
      delete row.excursion_slug;
      delete row.excursion_title;
    } else {
      break;
    }
    console.warn("[orders] optional metadata columns are missing", error.message);
    ({ data, error } = await insertWithReference());
  }
  if (error || !data?.reference) {
    const message = error?.message ?? "Order reference was not returned.";
    console.error("[orders] insert failed", message);
    if (order.planDocumentPath) {
      const cleanup = await supabase.storage.from(ORDER_PLANS_BUCKET).remove([order.planDocumentPath]);
      if (cleanup.error) console.error("[orders] plan cleanup failed", cleanup.error.message);
    }
    return { ok: false, error: message };
  }
  order.reference = data.reference;

  const emailed = await sendNewOrderEmail(order, input);
  if (!emailed.ok) {
    console.error("[orders] notification email failed", emailed.error);
  }

  const thankYou = await sendOrderThankYouEmail(order, input);
  if (!thankYou.ok) {
    console.error("[orders] thank-you email failed", thankYou.error);
  }

  return { ok: true, order };
}

export async function createSignedPlanUrl(
  path: string,
  expiresInSeconds = 60 * 60,
): Promise<string | null> {
  const supabase = createServiceSupabaseClient();
  if (!supabase || !path.trim()) return null;
  const { data, error } = await supabase.storage
    .from(ORDER_PLANS_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error) {
    console.error("[orders] signed url failed", error.message);
    return null;
  }
  return data.signedUrl;
}
