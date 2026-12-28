import {
  isValidContactEmail,
  isValidContactPhone,
  sanitizeContactPhone,
} from "@/lib/contact/validation";
import { insertOrder } from "@/lib/orders/store";
import { newsletterTopics, upsertNewsletterSubscriber } from "@/lib/newsletter/store";
import { ORDER_REQUEST_NOTES_MAX_LENGTH, type QuoteOrderInput, type QuoteTripMode } from "@/lib/orders/session-orders";
import type { StaffOrder } from "@/types/dashboard";
import { getLocale } from "@/lib/i18n/get-dictionary";
import { parseLocale } from "@/lib/i18n/locale";
import { dictionaries } from "@/lib/i18n/dictionary";
import { getManagedExcursionBySlug } from "@/lib/data/managed-excursions";
import { applyExcursionPlan, readExcursionPlan } from "@/lib/excursions/description-plan";
import { pickLocalizedText } from "@/lib/i18n/localized-content";
import { isPastTravelDate, rigaTravelMinimum } from "@/lib/orders/arrival-time";
import { MAX_PLAN_DESCRIPTION_LENGTH } from "@/lib/plan-document/types";

export type SubmitQuoteOrderState =
  | { ok: true; order: StaffOrder }
  | { ok: false; error: string };

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

export async function submitQuoteOrderFromFormData(
  formData: FormData,
): Promise<SubmitQuoteOrderState> {
  const tripMode = text(formData, "tripMode");
  const rawPhone = text(formData, "phone");
  const phone = sanitizeContactPhone(rawPhone ?? "").trim() || undefined;
  const email = text(formData, "email")?.trim() || undefined;
  const requestedLocale = text(formData, "locale");
  const locale = requestedLocale ? parseLocale(requestedLocale) : await getLocale();
  const requestNotes = text(formData, "requestNotes")?.trim();
  const planDescription = text(formData, "planDescription")?.replaceAll("\u0000", "").replace(/\r\n?/g, "\n").trim();
  if (planDescription && planDescription.length > MAX_PLAN_DESCRIPTION_LENGTH) {
    return { ok: false, error: dictionaries[locale].hero.planDescriptionTooLong };
  }
  if (requestNotes && requestNotes.length > ORDER_REQUEST_NOTES_MAX_LENGTH) {
    return { ok: false, error: dictionaries[locale].hero.requestNotesTooLong };
  }

  const input: QuoteOrderInput = {
    locale,
    trip: text(formData, "trip"),
    tripMode:
      tripMode === "oneWay" || tripMode === "roundTrip"
        ? (tripMode as QuoteTripMode)
        : tripMode,
    name: text(formData, "name"),
    company: text(formData, "company"),
    email,
    phone,
    heardAbout: text(formData, "heardAbout"),
    heardAboutDetail: text(formData, "heardAboutDetail"),
    waterRequested: text(formData, "waterRequested"),
    marketingConsent: text(formData, "marketingConsent"),
    requestNotes,
    travelType: text(formData, "travelType"),
    travelTypeDetail: text(formData, "travelTypeDetail"),
    pickupPlace: text(formData, "pickupPlace"),
    dropoffPlace: text(formData, "dropoffPlace"),
    pickup: text(formData, "pickup"),
    dropoff: text(formData, "dropoff"),
    departure: text(formData, "departure"),
    returnAt: text(formData, "returnAt"),
    passengers: text(formData, "passengers"),
    planDocument: text(formData, "planDocument"),
    planDescription,
    excursionSlug: text(formData, "excursionSlug"),
    excursionTitle: text(formData, "excursionTitle"),
    stops: text(formData, "stops"),
    otherWaitingMinutes: text(formData, "otherWaitingMinutes"),
    waitingMinutes: text(formData, "waitingMinutes"),
  };

  const fileValue = formData.get("planFile");
  const planFile = fileValue instanceof File && fileValue.size > 0 ? fileValue : null;

  const passengers = Number(input.passengers ?? "");
  const minimum = rigaTravelMinimum();
  if (isPastTravelDate(input.departure, minimum) || isPastTravelDate(input.returnAt, minimum)) {
    return { ok: false, error: dictionaries[locale].hero.pastTravelDate };
  }
  if (!Number.isFinite(passengers) || passengers < 1) {
    return { ok: false, error: "Passenger count is required." };
  }
  if (!input.pickup?.trim() && !input.dropoff?.trim()) {
    return { ok: false, error: "Enter a pickup or destination." };
  }
  if (!email && !phone) {
    return { ok: false, error: "Email or phone is required." };
  }
  if (email && !isValidContactEmail(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  const marketingConsent = input.marketingConsent === "true";
  if (marketingConsent && !email) {
    return { ok: false, error: dictionaries[locale].hero.marketingEmailRequired };
  }
  if (rawPhone?.trim() && !isValidContactPhone(phone ?? "", { required: true })) {
    return { ok: false, error: "Enter a phone number using digits only." };
  }

  let orderInput: QuoteOrderInput = input;
  if (input.excursionSlug) {
    const excursion = await getManagedExcursionBySlug(input.excursionSlug);
    if (!excursion) {
      return { ok: false, error: dictionaries[locale].excursions.excursionUnavailable };
    }
    input.excursionSlug = excursion.slug;
    input.excursionTitle = pickLocalizedText(excursion.title, locale);
    // The customer may change the planned date in the booking form.
    const departure = input.departure || excursion.plannedDate || undefined;
    if (isPastTravelDate(departure, minimum)) {
      return { ok: false, error: dictionaries[locale].hero.pastTravelDate };
    }
    const plan = await readExcursionPlan(excursion, departure, locale);
    orderInput = applyExcursionPlan({ ...input, departure }, plan);
  }

  const result = await insertOrder(orderInput, planFile);
  if (result.ok && marketingConsent && email) {
    // Same list as the contact page "Pierakstīties" form. A failure here must not lose the order.
    const subscribed = await upsertNewsletterSubscriber({
      email,
      topics: [...newsletterTopics],
      locale,
      mergeTopics: true,
    });
    if (!subscribed.ok) console.error("[orders] newsletter subscribe failed", subscribed.error);
  }
  return result;
}
