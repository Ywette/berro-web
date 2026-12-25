import { isValidContactPhone, sanitizeContactPhone } from "@/lib/contact/validation";
import { tripDurationDays } from "@/lib/orders/trip-duration";
import { decodeStops, totalWaitingMinutes } from "@/lib/orders/stops";
import type { StaffOrder } from "@/types/dashboard";
import { isPastTravelDate, rigaTravelMinimum } from "@/lib/orders/arrival-time";

export const ORDER_REQUEST_NOTES_MAX_LENGTH = 2000;

export type QuoteTripMode = "oneWay" | "roundTrip";

export type QuoteOrderInput = {
  locale?: string;
  trip?: string;
  tripMode?: QuoteTripMode | string;
  name?: string;
  company?: string;
  email?: string;
  phone?: string;
  heardAbout?: string;
  heardAboutDetail?: string;
  waterRequested?: string;
  marketingConsent?: string;
  requestNotes?: string;
  travelType?: string;
  travelTypeDetail?: string;
  pickupPlace?: string;
  dropoffPlace?: string;
  pickup?: string;
  dropoff?: string;
  departure?: string;
  returnAt?: string;
  passengers?: string;
  planDocument?: string;
  planDescription?: string;
  planDocumentPath?: string;
  /** Selected catalog excursion (quote from excursion view). */
  excursionSlug?: string;
  excursionTitle?: string;
  /** JSON array of { name, waitMinutes }. */
  stops?: string;
  otherWaitingMinutes?: string;
  waitingMinutes?: string;
};

export type QuoteRequiredField =
  | "name"
  | "email"
  | "phone"
  | "pickup"
  | "dropoff"
  | "passengers"
  | "departure"
  | "return";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function quoteFieldErrors(
  input: QuoteOrderInput,
  options?: { requireContact?: boolean },
): QuoteRequiredField[] {
  const errors: QuoteRequiredField[] = [];
  const requireContact = options?.requireContact !== false;

  if (requireContact) {
    const name = input.name?.trim() ?? "";
    if (name.length < 2 || name.length > 80) errors.push("name");

    const email = input.email?.trim() ?? "";
    if (!emailPattern.test(email)) errors.push("email");
  }

  const phone = sanitizeContactPhone(input.phone ?? "").trim();
  if (input.phone?.trim() && !isValidContactPhone(phone, { required: true })) {
    errors.push("phone");
  }

  if (!input.pickup?.trim()) errors.push("pickup");
  if (!input.dropoff?.trim()) errors.push("dropoff");

  const passengers = input.passengers?.trim() ?? "";
  const count = Number(passengers);
  if (!/^\d+$/.test(passengers) || count < 1 || count > 80) errors.push("passengers");

  const departure = travelDate(input.departure);
  const minimum = rigaTravelMinimum();
  if (!departure || isPastTravelDate(input.departure, minimum)) errors.push("departure");

  if (input.returnAt?.trim()) {
    const returning = travelDate(input.returnAt);
    if (!returning || isPastTravelDate(input.returnAt, minimum) || (departure && returning < departure)) errors.push("return");
  }

  return errors;
}

function travelDate(value: string | undefined) {
  const match = value?.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2})?$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function orderFromQuoteInput(input: QuoteOrderInput): StaffOrder {
  const { destination, returnTo } = splitDropoff(input.dropoff);
  const stamp = Date.now();
  const stops = decodeStops(input.stops);
  const otherWaiting = Number(input.otherWaitingMinutes ?? "");
  const waiting =
    Number(input.waitingMinutes ?? "") ||
    totalWaitingMinutes(stops, Number.isFinite(otherWaiting) ? otherWaiting : 0);
  const id = crypto.randomUUID();

  return {
    id,
    reference: "",
    requestLocale: input.locale ?? null,
    excursionSlug: input.excursionSlug?.trim() || null,
    excursionTitle: input.excursionSlug ? input.excursionTitle?.trim() || null : null,
    createdAt: new Date(stamp).toISOString(),
    origin: (input.pickup || "—").trim() || "—",
    destination: destination || "—",
    returnTo,
    passengerCount: Number(input.passengers),
    requestorName: input.name?.trim() || null,
    requestorCompany: input.company?.trim() || null,
    requestorEmail: input.email?.trim() || null,
    requestorPhone: input.phone?.trim() || null,
    heardAbout: input.heardAbout?.trim() || null,
    heardAboutDetail: input.heardAboutDetail?.trim() || null,
    waterRequested: input.waterRequested === "true",
    marketingConsent: input.marketingConsent === "true",
    requestNotes: input.requestNotes?.trim() || null,
    travelType: input.travelType?.trim() || null,
    travelTypeDetail: input.travelTypeDetail?.trim() || null,
    planDocument: input.planDocument?.trim() || null,
    planDescription: input.planDescription?.trim() || null,
    planDocumentPath: input.planDocumentPath?.trim() || null,
    status: "new",
    completedStatuses: ["new"],
    departureOn: toDateOnly(input.departure),
    departureAt: input.departure ?? null,
    returnOn: toDateOnly(input.returnAt),
    returnAt: input.returnAt ?? null,
    tripDurationDays: tripDurationDays(toDateOnly(input.departure), toDateOnly(input.returnAt)),
    stops: stops.map(({ name, waitMinutes, arrivalAt, departureAt, withoutLocation }) => ({ name, waitMinutes, arrivalAt, departureAt, withoutLocation })),
    waitingMinutes: waiting > 0 ? waiting : null,
    assignedDriverId: null,
    assignedDriverName: null,
    assignedGuideId: null,
    assignedGuideName: null,
    assignedVehicleId: null,
  };
}

function splitDropoff(dropoff: string | undefined) {
  const value = (dropoff || "").trim();
  if (!value) {
    return { destination: "", returnTo: null as string | null };
  }

  const separators = [" → ", "->", " – ", " - back to ", " back to "];
  for (const separator of separators) {
    const index = value.toLowerCase().indexOf(separator.toLowerCase());
    if (index >= 0) {
      return {
        destination: value.slice(0, index).trim(),
        returnTo: value.slice(index + separator.length).trim() || null,
      };
    }
  }

  return { destination: value, returnTo: null as string | null };
}

function toDateOnly(value: string | undefined) {
  if (!value) return null;
  const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}
