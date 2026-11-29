import type { Locale } from "@/lib/i18n/locale";
import { DEFAULT_STOP_WAIT_MINUTES, isUnlocatedPause, localDateTime } from "@/lib/orders/stops";
import type { ExtractedPlanFields, PlanTripKind } from "@/lib/plan-document/types";
import { quoteTripKinds } from "@/lib/quote-trips";
import { isQuoteTravelType, quoteTravelTypes } from "@/lib/quote-travel-types";
import { isQuoteHeardAboutSource, quoteHeardAboutSources } from "@/lib/quote-heard-about";
import { ORDER_REQUEST_NOTES_MAX_LENGTH } from "@/lib/orders/session-orders";

const openaiUrl = "https://api.openai.com/v1/chat/completions";
const defaultModel = "gpt-4o-mini";
const maxPromptChars = 12_000;

const tripKinds: PlanTripKind[] = [...quoteTripKinds];

const summaryLanguages: Record<Locale, string> = {
  lv: "Latvian",
  en: "English",
  fr: "French",
  ru: "Russian",
};

export type AiExtractResult = {
  fields: ExtractedPlanFields | null;
  summary: string;
  status: "ok" | "missing_key" | "empty" | "http" | "invalid" | "failed";
  detail?: string;
};

export async function extractPlanFieldsWithAi(
  text: string,
  locale: Locale = "lv",
  description = "",
): Promise<AiExtractResult> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return { fields: null, summary: "", status: "missing_key" };

  const model = process.env.OPENAI_MODEL?.trim() || defaultModel;
  const attachment = text.replace(/\u0000/g, "").trim().slice(0, maxPromptChars);
  const document = description && attachment
    ? `Traveler's description:\n${description}\n\nAttached document:\n${attachment}`
    : description || attachment;
  if (!document) return { fields: null, summary: "", status: "empty" };

  const summaryLanguage = summaryLanguages[locale];
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Riga", dateStyle: "short" }).format(new Date());

  try {
    const response = await fetch(openaiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: [
              "You extract fields for a Latvian coach booking form from a travel plan.",
              "Use only facts written in the document. Reply with JSON only.",
              "The travel plan can contain a traveler's description, an attached document, or both. Use both sources together. If the description explicitly corrects the attachment, use the correction.",
              "Use null for anything not stated. Do not invent contact details, places, times, or passenger counts.",
              "- Extract name, company, email, and phone for the person or organization requesting the booking.",
              `- travelType is one of ${quoteTravelTypes.join(", ")} or null. Use travelTypeDetail only for "other".`,
              `- heardAbout is one of ${quoteHeardAboutSources.join(", ")} only when the traveler says how they found Berro Travel. Use heardAboutDetail only for "other".`,
              "- waterRequested is true if water on board is requested, false if explicitly declined, or null if unspecified. Put additional requirements that have no dedicated form field into requestNotes, keeping the original language.",
              "Field mapping:",
              '- pickup = journey start place / "Izbraukšana no" / from / origin / first departure point',
              '- dropoff = journey finish place / "Galamērķis" / final destination of the listed itinerary',
              '- For pickup, dropoff, and every stop or returnPickup, the written street address is the authoritative routing location even when it conflicts with a venue name. If both are stated, write "Venue name (full street address, city, country if stated)". Preserve the full street name and house number. If only an address is stated, return that address alone. If only a venue name is stated, keep it and do not guess an address.',
              "- Read the itinerary from start to finish in document order.",
              '- stops = ordered intermediate visits as [{"name":"...","arrivalAt":null,"departureAt":null,"waitMinutes":null}]. Record arrival and onward departure at the stop separately. A guest pickup, boarding, or return departure at an intermediate venue is that stop’s departureAt. Only extract waitMinutes if explicitly stated. Keep separate repeated visits in order. Preserve full written addresses alongside place names.',
              '- For a break with no named physical location, such as "Čuru pauze", include a stop with its label, withoutLocation:true, and the stated waitMinutes or null if unknown. Keep each break as a separate item, even when labels repeat. A named venue like Rakvere Sports Centre is a physical stop even without a street address.',
              '- returnsToPickup = true if the document explicitly says passengers return to the original pickup, including "atpakaļ uz to pašu izbraukšanas vietu". Then copy the entire pickup value into dropoff, including its address. The first destination is an intermediate stop even if the vehicle leaves it between drop-off and collection.',
              '- returnPickup = for a return to the original pickup, separately extract the intermediate venue where guests board to go back and its scheduled departureAt, using the same object shape as a stop. Also include that venue in stops in travel order. Use null for returnPickup if there is no separate return boarding venue.',
              '- departure = trip start date-time at pickup',
              '- returnAt = explicitly stated final arrival at dropoff only. Leave null if unknown. Never copy the departure from the last stop into returnAt. The application calculates missing arrivals and waiting from Google driving times and stop schedules.',
              '- If the plan fixes final arrival and the last stop has only a short pause followed by a generated departure equal to stop arrival plus that pause, treat the pause as a minimum. Leave departureAt null on both the last stop and returnPickup so the application can subtract the final driving leg from returnAt and count the intervening time as waiting. Keep an independently booked boarding or departure time, and set departureIsFixed to true for it.',
              '- Example: leave Daugavas sporta nams on 17 December at 09:00, arrive at Rakvere Sports Centre at 13:25, a 15 minute pause gives 13:40, and the final arrival back in Riga is 20 December at 22:00. Record the Rakvere stop arrival at 17 December 13:25, waitMinutes as 15, its departureAt as null, and returnAt as 20 December 22:00. Do not calculate the last departure yourself.',
              '- Example: depart Radisson Blu Hotel in Riga at 17:40 on 18 December for Hotel Jūrmala Spa, collect guests there at 00:00 and bring them back to Radisson Blu. Output {"pickup":"Radisson Blu Hotel, Rīga","dropoff":"Radisson Blu Hotel, Rīga","departure":"YYYY-12-18T17:40","returnsToPickup":true,"stops":[{"name":"Hotel Jūrmala Spa","arrivalAt":null,"waitMinutes":null,"departureAt":"YYYY-12-19T00:00"}],"returnPickup":{"name":"Hotel Jūrmala Spa","departureAt":"YYYY-12-19T00:00"},"returnAt":null}, replacing YYYY with the booking year.',
              `Local date in Riga is ${today}. For a booking date without a year use the next occurrence unless the document establishes a year. Advance the calendar day when an overnight itinerary crosses midnight, including 00:00 after an evening departure, unless an explicit date says otherwise.`,
              '- trip is one of "Bus Rental", "Minibus Rental", "Transfer", "Excursions", or null; prefer Excursions for tour/excursion plans, Transfer for airport/point-to-point rides, Minibus Rental for smaller vans/VIP, Bus Rental for coach hire without a fixed tour',
              "Dates in the JSON must be YYYY-MM-DD. If a clock time is written, use YYYY-MM-DDTHH:MM (24h). Convert European dates such as 18.11.2026 or 18/11/2026.",
              "passengers is an integer 1-80 or null.",
              "otherWaitingMinutes = waiting minutes mentioned without a named stop, else null.",
              "summary = 1-2 short sentences in the requested language listing what you filled. Mention as missing only fields that are null in your JSON.",
            ].join(" "),
          },
          {
            role: "user",
            content: `Write the summary in ${summaryLanguage}. Extract this JSON shape:\n{"summary":"","trip":null,"name":null,"company":null,"email":null,"phone":null,"travelType":null,"travelTypeDetail":null,"heardAbout":null,"heardAboutDetail":null,"waterRequested":null,"requestNotes":null,"pickup":null,"dropoff":null,"departure":null,"returnsToPickup":null,"returnPickup":null,"returnAt":null,"passengers":null,"stops":[],"otherWaitingMinutes":null}\n\nDocument:\n${document}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(25_000),
    });

    if (!response.ok) {
      const detail = await readApiError(response);
      return { fields: null, summary: "", status: "http", detail };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return { fields: null, summary: "", status: "invalid" };

    let parsed: unknown;
    try {
      parsed = JSON.parse(content) as unknown;
    } catch {
      return { fields: null, summary: "", status: "invalid" };
    }

    const summary = cleanText((parsed as Record<string, unknown>).summary, 320) ?? "";
    const fields = sanitizeFields(parsed);
    if (fields && summary) fields.travelPlan = summary;

    return fields || summary
      ? { fields, summary, status: "ok" }
      : { fields: null, summary: "", status: "invalid" };
  } catch {
    return { fields: null, summary: "", status: "failed" };
  }
}

async function readApiError(response: Response) {
  try {
    const body = (await response.json()) as {
      error?: { type?: string; code?: string; message?: string };
    };
    const type = body.error?.code || body.error?.type || "";
    const message = body.error?.message?.replace(/\s+/g, " ").slice(0, 180) ?? "";
    return [String(response.status), type, message].filter(Boolean).join(": ").slice(0, 220);
  } catch {
    return String(response.status);
  }
}

function sanitizeFields(value: unknown): ExtractedPlanFields | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const fields: ExtractedPlanFields = {};

  if (typeof raw.trip === "string" && tripKinds.includes(raw.trip as PlanTripKind)) {
    fields.trip = raw.trip as PlanTripKind;
  }

  const name = cleanText(raw.name, 80);
  if (name && name.length >= 2 && !/\d{3,}/.test(name)) fields.name = name;
  const company = cleanText(raw.company, 150);
  if (company) fields.company = company;
  if (typeof raw.travelType === "string" && isQuoteTravelType(raw.travelType)) {
    fields.travelType = raw.travelType;
    if (raw.travelType === "other") fields.travelTypeDetail = cleanText(raw.travelTypeDetail, 150);
  }
  if (typeof raw.heardAbout === "string" && isQuoteHeardAboutSource(raw.heardAbout)) {
    fields.heardAbout = raw.heardAbout;
    if (raw.heardAbout === "other") fields.heardAboutDetail = cleanText(raw.heardAboutDetail, 150);
  }
  if (typeof raw.waterRequested === "boolean") fields.waterRequested = raw.waterRequested;
  const requestNotes = cleanText(raw.requestNotes, ORDER_REQUEST_NOTES_MAX_LENGTH);
  if (requestNotes) fields.requestNotes = requestNotes;

  const email = cleanText(raw.email, 120);
  if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email = email;

  const phone = cleanPhone(raw.phone);
  if (phone) fields.phone = phone;

  const pickup = cleanText(raw.pickup, 240);
  if (pickup) fields.pickup = pickup;
  const dropoff = raw.returnsToPickup === true && pickup ? pickup : cleanText(raw.dropoff, 240);
  if (dropoff) fields.dropoff = dropoff;

  const departure = normalizeWhen(raw.departure);
  if (departure) {
    fields.departure = departure;
    fields.pickupDate = departure.slice(0, 10);
  }
  const returnAt = normalizeWhen(raw.returnAt);

  const passengers = Number(raw.passengers);
  if (Number.isInteger(passengers) && passengers >= 1 && passengers <= 80) {
    fields.passengers = passengers;
  }

  const stops = sanitizeStops(raw.stops) ?? [];
  const returnPickup = sanitizeStops([raw.returnPickup])?.[0];
  if (returnPickup && raw.returnsToPickup === true && pickup &&
      normalizePlace(returnPickup.name) !== normalizePlace(pickup)) {
    const name = normalizePlace(returnPickup.name);
    const existing = stops.findLast((stop) => {
      const stopName = normalizePlace(stop.name);
      return stopName === name || stopName.startsWith(`${name} `) || name.startsWith(`${stopName} `);
    });
    if (existing) {
      existing.departureAt ??= returnPickup.departureAt;
    } else {
      stops.push(returnPickup);
    }
  }
  if (stops.length) fields.stops = stops;
  const lastStop = stops.findLast((stop) => !stop.withoutLocation);
  const sourceStops = Array.isArray(raw.stops) ? raw.stops : [];
  const sourceLastStop = sourceStops.findLast((stop) =>
    stop && typeof stop.name === "string" && stop.withoutLocation !== true && !isUnlocatedPause(stop.name));
  const departureIsFixed = sourceLastStop?.departureIsFixed === true ||
    (raw.returnPickup as Record<string, unknown> | null)?.departureIsFixed === true;
  if (lastStop && pickup && dropoff && normalizePlace(pickup) === normalizePlace(dropoff) &&
      !departureIsFixed && lastStop.arrivalAt && lastStop.departureAt &&
      typeof lastStop.waitMinutes === "number" && lastStop.waitMinutes > 0 && lastStop.waitMinutes <= 60) {
    const arrival = Date.parse(`${lastStop.arrivalAt}:00Z`);
    const departure = Date.parse(`${lastStop.departureAt}:00Z`);
    const finalArrival = Date.parse(`${localDateTime(returnAt)}:00Z`);
    if (departure - arrival === lastStop.waitMinutes * 60_000 && finalArrival - departure >= 86_400_000) {
      delete lastStop.departureAt;
    }
  }
  if (returnAt && (returnAt !== lastStop?.departureAt || lastStop.name === dropoff)) {
    fields.returnAt = returnAt;
  }

  const otherWaiting = Number(raw.otherWaitingMinutes);
  if (Number.isFinite(otherWaiting) && otherWaiting > 0 && otherWaiting <= 24 * 60) {
    fields.otherWaitingMinutes = Math.round(otherWaiting);
  }

  return Object.keys(fields).length > 0 ? fields : null;
}

function normalizePlace(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function sanitizeStops(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const stops: NonNullable<ExtractedPlanFields["stops"]> = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const name = cleanText(row.name, 240);
    if (!name) continue;
    const withoutLocation = row.withoutLocation === true || isUnlocatedPause(name);
    const wait = row.waitMinutes;
    const waitMinutes = typeof wait === "number" && wait >= 0 && wait <= 24 * 60
      ? Math.round(wait) : withoutLocation ? DEFAULT_STOP_WAIT_MINUTES : 0;
    const arrivalAt = localDateTime(normalizeWhen(row.arrivalAt));
    const departureAt = localDateTime(normalizeWhen(row.departureAt));
    stops.push({ name, waitMinutes, arrivalAt, departureAt, withoutLocation });
  }
  return stops.length > 0 ? stops : undefined;
}

function cleanPhone(value: unknown) {
  const text = cleanText(value, 40);
  if (!text) return undefined;
  const digits = text.replace(/\D/g, "");
  if (digits.length < 6) return undefined;
  return text;
}

function cleanText(value: unknown, max: number) {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text || text.toLowerCase() === "null") return undefined;
  return text.slice(0, max);
}

function normalizeWhen(value: unknown) {
  if (typeof value !== "string") return undefined;
  const raw = value.trim();
  if (!raw || raw.toLowerCase() === "null") return undefined;

  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{1,2}):(\d{2})(?::\d{2})?)?/);
  if (iso) return buildWhen(Number(iso[1]), Number(iso[2]), Number(iso[3]), iso[4], iso[5]);

  const european = raw.match(
    /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:[T\s]+(?:plkst\.?\s*)?(\d{1,2})[:.](\d{2}))?/i,
  );
  if (european) {
    return buildWhen(
      Number(european[3]),
      Number(european[2]),
      Number(european[1]),
      european[4],
      european[5],
    );
  }

  return undefined;
}

function buildWhen(
  year: number,
  month: number,
  day: number,
  hourText?: string,
  minuteText?: string,
) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return undefined;
  }
  const dayText = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (hourText == null || minuteText == null) return dayText;
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour > 23 || minute > 59) {
    return dayText;
  }
  return `${dayText}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
