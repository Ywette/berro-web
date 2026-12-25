"use client";

import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import { useDictionary } from "@/components/i18n/locale-provider";
import { DateTimeField, formatDateTimeDisplay } from "@/components/landing/datetime-field";
import { RouteDayDivider } from "@/components/ui/route-day-divider";
import { RouteBusIcon } from "@/components/ui/route-bus-icon";
import { routeDayDividers } from "@/lib/orders/route-days";
import {
  OfferRequestDialog,
  type OfferContactSubmit,
} from "@/components/landing/offer-request-dialog";
import {
  PassengerField,
  totalPassengers,
  type PassengerCounts,
} from "@/components/landing/passenger-field";
import { TravelTypeField } from "@/components/landing/travel-type-field";
import { submitQuoteOrder } from "@/lib/orders/client";
import { earliestArrival, isPastTravelDate, rigaTravelMinimum, sameDayScheduledLegs, tripSchedule } from "@/lib/orders/arrival-time";
import { sameRouteLocation } from "@/lib/orders/format-address";
import { formatDuration } from "@/lib/quote";
import type { TripRoute } from "@/lib/places/types";
import { parsePlanDocument } from "@/lib/plan-document/client";
import { MAX_PLAN_DESCRIPTION_LENGTH, type ExtractedPlanFields } from "@/lib/plan-document/types";
import {
  type QuoteOrderInput,
  type QuoteTripMode,
} from "@/lib/orders/session-orders";
import { createStop, DEFAULT_STOP_WAIT_MINUTES, encodeStops, formatWaitingHours, isUnlocatedStop, MAX_STOP_WAIT_MINUTES, type QuoteStop } from "@/lib/orders/stops";
import {
  splitDateTime,
  toDatetimeLocalInput,
} from "@/lib/orders/route-points";
import {
  returnAtFromDeparture,
  type ExcursionQuoteOption,
} from "@/lib/excursions/booking-prefill";
import type { QuoteTripKind } from "@/lib/quote-trips";
import type { QuoteTravelType } from "@/lib/quote-travel-types";

import { PlaceField } from "@/components/landing/place-field";

// The "Plāns" (travel plan) button and popup are hidden for now; set to true to show them again.
const PLAN_POPUP_ENABLED = false;
// Document upload inside the travel-plan popup is hidden; set to true to show it again.
const PLAN_DOCUMENT_UPLOAD_ENABLED = false;

type ServiceId = "bus" | "minibus" | "transfer";

type HeroStop = {
  id: string;
  place: string;
  placeId?: string;
  duration: string;
  withoutLocation?: boolean;
  manuallyEntered?: boolean;
  arrivalAt?: string;
  departureAt?: string;
};

type HeroTripDraft = {
  passengers: PassengerCounts;
  pickup: string;
  pickupPlace?: string;
  dropoffPlace?: string;
  dropoff: string;
  tripMode: QuoteTripMode;
  departureAt: string;
  arrivalAt: string;
  returnAt: string;
  stops: HeroStop[];
  planDocumentName: string | null;
  planNote: string;
  otherWaitingMinutes?: number;
};

function scheduleInput(draft: HeroTripDraft) {
  return JSON.stringify([
    draft.tripMode, draft.pickup, draft.pickupPlace, draft.dropoff, draft.dropoffPlace, draft.departureAt,
    draft.stops.filter((stop) => stop.place.trim() || stop.duration || stop.withoutLocation),
  ]);
}

const emptyPassengers = (): PassengerCounts => ({
  adults: 0,
  teens: 0,
  children: 0,
  infants: 0,
});

type HeroFieldError =
  | "passengers"
  | "travelType"
  | "travelTypeOther"
  | "pickup"
  | "dropoff"
  | "departureAt"
  | "arrivalAt"
  | "returnAt";

function clearFieldError(
  setter: Dispatch<SetStateAction<Set<HeroFieldError>>>,
  ...keys: HeroFieldError[]
) {
  setter((current) => {
    const next = new Set(current);
    for (const key of keys) next.delete(key);
    return next;
  });
}

const BUS_MAX_PASSENGERS = 49;
const maxDocumentBytes = 4 * 1024 * 1024;
const documentTypes = [".pdf", ".doc", ".docx", ".txt"];

const serviceTrip: Record<ServiceId, QuoteTripKind> = {
  bus: "Bus Rental",
  minibus: "Minibus Rental",
  transfer: "Transfer",
};

function parseService(value: string | null): ServiceId {
  if (value === "transfer" || value === "minibus" || value === "bus") return value;
  if (value === "excursions") return "minibus";
  return "bus";
}

function serviceFromTrip(trip: QuoteTripKind | undefined): ServiceId | null {
  if (trip === "Bus Rental") return "bus";
  if (trip === "Minibus Rental") return "minibus";
  if (trip === "Transfer") return "transfer";
  if (trip === "Excursions") return "minibus";
  return null;
}

const emptyDraft = (): HeroTripDraft => ({
  passengers: emptyPassengers(),
  pickup: "",
  dropoff: "",
  tripMode: "oneWay",
  departureAt: "",
  arrivalAt: "",
  returnAt: "",
  stops: [],
  planDocumentName: null,
  planNote: "",
});

function newStop(place = "", waitMinutes?: number): HeroStop {
  const stop = createStop(place, waitMinutes);
  return { id: stop.id, place, duration: waitMinutes == null ? "" : formatWaitingHours(stop.waitMinutes) };
}

export type HeroBookingPrefill = {
  service?: ServiceId;
  pickup?: string;
  dropoff?: string;
  tripMode?: QuoteTripMode;
  stops?: string[];
  travelType?: QuoteTravelType | "";
  travelTypeDetail?: string;
  planNote?: string;
  excursionSlug?: string;
  excursionTitle?: string;
  durationDays?: number | null;
  plannedDate?: string | null;
};

type HeroBookingProps = {
  prefill?: HeroBookingPrefill;
  /** Compact panel styling for dialogs (e.g. excursion availability). */
  variant?: "hero" | "panel";
  /** Catalog excursions available in the booking selector. */
  excursionOptions?: ExcursionQuoteOption[];
  onExcursionChange?: (slug: string) => void;
};

export function HeroBooking({
  prefill,
  variant = "hero",
  excursionOptions,
  onExcursionChange,
}: HeroBookingProps = {}) {
  const dictionary = useDictionary();
  const searchParams = useSearchParams();
  const planInputRef = useRef<HTMLInputElement>(null);
  const planDialogRef = useRef<HTMLDialogElement>(null);
  const planDialogId = useId();
  const [service, setService] = useState<ServiceId>(() => prefill?.service ?? "bus");
  const [travelType, setTravelType] = useState<QuoteTravelType | "">(
    () => prefill?.travelType ?? "",
  );
  const [travelTypeDetail, setTravelTypeDetail] = useState(
    () => prefill?.travelTypeDetail ?? "",
  );
  const [planFile, setPlanFile] = useState<File | null>(null);
  const [selectedPlanFile, setSelectedPlanFile] = useState<File | null>(null);
  const [planDescription, setPlanDescription] = useState("");
  const [submittedDescription, setSubmittedDescription] = useState("");
  const [planContact, setPlanContact] = useState<Partial<OfferContactSubmit>>();
  const [hasAnalyzedDescription, setHasAnalyzedDescription] = useState(false);
  const [draft, setDraft] = useState<HeroTripDraft>(() => {
    if (!prefill) return emptyDraft();
    const tripMode = prefill.tripMode ?? "oneWay";
    const stops = (prefill.stops ?? []).map((place) => newStop(place));
    return {
      ...emptyDraft(),
      pickup: prefill.pickup ?? "",
      dropoff: prefill.dropoff ?? "",
      tripMode,
      departureAt: prefill.plannedDate ?? "",
      stops: tripMode === "roundTrip" && stops.length === 0 ? [newStop()] : stops,
      planNote: prefill.planNote ?? "",
    };
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [phase, setPhase] = useState<"contact" | "sent">("contact");
  const [invalid, setInvalid] = useState<Set<HeroFieldError>>(new Set());
  const [readingPlan, setReadingPlan] = useState(false);
  const [planError, setPlanError] = useState("");
  const [pendingTripMode, setPendingTripMode] = useState<QuoteTripMode | null>(null);
  const [excursionSlug, setExcursionSlug] = useState(
    () => prefill?.excursionSlug ?? "",
  );
  const oneWayResetTimerRef = useRef<number | null>(null);
  const showExcursionSelect = (excursionOptions?.length ?? 0) > 0;
  /** Excursion availability quote: route/plan are fixed from the catalog trip. */
  const isExcursionOrder =
    showExcursionSelect || Boolean(prefill?.excursionSlug) || variant === "panel";
  const selectedExcursion =
    excursionOptions?.find((item) => item.slug === excursionSlug) ?? null;
  const selectedExcursionTitle =
    selectedExcursion?.title ?? prefill?.excursionTitle ?? "";
  const excursionDurationDays =
    selectedExcursion?.durationDays ?? prefill?.durationDays ?? null;
  const excursionDate = selectedExcursion?.plannedDate ?? prefill?.plannedDate ?? null;
  const quoteStops: QuoteStop[] = draft.stops.filter((stop) => stop.place.trim() || stop.duration || stop.withoutLocation).map((stop) => ({
    ...createStop(stop.place.trim() || dictionary.hero.pauseWithoutLocation,
      stop.duration === "" ? undefined : Number(stop.duration.replace(",", ".")) * 60, stop.id),
    placeId: stop.placeId,
    arrivalAt: stop.arrivalAt,
    departureAt: stop.departureAt,
    withoutLocation: isUnlocatedStop(stop.place, stop.placeId, stop.withoutLocation, stop.manuallyEntered),
  }));
  const locatedStops = quoteStops.filter((stop) => !stop.withoutLocation);
  const routeStops = locatedStops.map((stop) => ({ label: stop.name, place: stop.placeId }));
  const from = draft.pickup.trim();
  const to = draft.dropoff.trim();
  const noDriving = !isExcursionOrder && Boolean(from && to && !routeStops.length &&
    sameRouteLocation(from, to, draft.pickupPlace, draft.dropoffPlace));
  const routeRequest = !isExcursionOrder && draft.tripMode && from && to && !noDriving
    ? JSON.stringify({ from, to, fromPlace: draft.pickupPlace, toPlace: draft.dropoffPlace, stops: routeStops, locale: dictionary.locale })
    : "";
  const [routeResult, setRouteResult] = useState<{ request: string; route: TripRoute | null } | null>(null);
  const [scheduleChanged, setScheduleChanged] = useState(false);
  const routePending = Boolean(routeRequest && routeResult?.request !== routeRequest);
  const route = routeRequest && routeResult?.request === routeRequest ? routeResult.route : null;
  const unconfirmed = new Set(route?.unconfirmedWaypoints ?? []);
  const stopRouteIndexes = new Map(locatedStops.map((stop, index) => [stop.id, index]));
  const drivingMinutes = noDriving ? 0 : route?.durationMinutes ?? null;
  const routeTimeUnavailable = Boolean(routeRequest && !routePending && drivingMinutes === null);
  const fixedArrival = draft.tripMode === "roundTrip" ? draft.returnAt : draft.arrivalAt;
  const schedule = tripSchedule(draft.departureAt, quoteStops, noDriving ? [0] : route?.legMinutes, draft.otherWaitingMinutes,
    isExcursionOrder || scheduleChanged ? undefined : fixedArrival);
  const scheduledStops = new Map(schedule.stops.map((stop) => [stop.id, stop]));
  const hasPlan = Boolean(draft.planDocumentName || hasAnalyzedDescription);
  const autoArrival = hasPlan && !schedule.conflict ? schedule.arrivalAt : undefined;
  const minimumEnd = schedule.minimumArrivalAt ?? earliestArrival(draft.departureAt, drivingMinutes, quoteStops, draft.otherWaitingMinutes);
  const arrivalTooEarly = minimumEnd && fixedArrival && fixedArrival < minimumEnd;
  const recalculatedEnd = (scheduleChanged || arrivalTooEarly) && !schedule.conflict && drivingMinutes !== null
    ? minimumEnd : undefined;
  const arrivalAt = scheduleChanged ? recalculatedEnd || "" : recalculatedEnd || draft.arrivalAt || autoArrival || "";
  const returnAt = scheduleChanged ? recalculatedEnd || "" : recalculatedEnd || draft.returnAt || autoArrival || "";
  const plannedLegs = sameDayScheduledLegs(draft.departureAt, schedule.stops, draft.tripMode === "roundTrip" ? returnAt : arrivalAt);
  const drivingLegs = route?.legMinutes ?? route?.partialLegMinutes;
  const dayDividers = routeDayDividers([
    { departureAt: draft.departureAt },
    ...draft.stops.map((stop) => scheduledStops.get(stop.id) ?? {}),
    { arrivalAt: draft.tripMode === "roundTrip" ? returnAt : arrivalAt },
  ]);
  const finalDayDivider = dayDividers.at(-1)?.before;
  const minimumPlaceholder = drivingMinutes !== null && minimumEnd
    ? formatDateTimeDisplay(minimumEnd)
    : undefined;
  const stopDurationPlaceholder = formatWaitingHours(DEFAULT_STOP_WAIT_MINUTES);
  const suggestedEnd = minimumPlaceholder && minimumEnd
    ? { value: minimumEnd, confirmLabel: dictionary.hero.confirmSuggestedTime, pending: Boolean(recalculatedEnd) }
    : undefined;

  useEffect(() => {
    if (!routeRequest) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      let result: TripRoute | null = null;
      try {
        const response = await fetch("/api/route", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: routeRequest,
          signal: controller.signal,
        });
        if (response.ok) result = (await response.json()).route ?? null;
      } catch {
        // Keep the departure-time limit if the route estimate is unavailable.
      }
      if (!controller.signal.aborted) setRouteResult({ request: routeRequest, route: result });
    }, 450);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [routeRequest]);

  useEffect(() => {
    if (prefill?.service) {
      setService(prefill.service);
      return;
    }
    setService(parseService(searchParams.get("service")));
  }, [searchParams, prefill?.service]);

  useEffect(() => {
    return () => {
      if (oneWayResetTimerRef.current !== null) {
        window.clearTimeout(oneWayResetTimerRef.current);
      }
    };
  }, []);

  function patchDraft(patch: Partial<HeroTripDraft>) {
    if (!isExcursionOrder && scheduleInput(draft) !== scheduleInput({ ...draft, ...patch })) {
      setScheduleChanged(true);
    }
    setDraft((current) => ({ ...current, ...patch }));
  }

  function applyExtracted(fields: ExtractedPlanFields) {
    setScheduleChanged(false);
    const departure = splitDateTime(fields.departure || fields.pickupDate);
    const returning = splitDateTime(fields.returnAt);
    const patch: Partial<HeroTripDraft> = {};
    if (fields.otherWaitingMinutes !== undefined) patch.otherWaitingMinutes = fields.otherWaitingMinutes;
    setPlanContact({
      name: fields.name, company: fields.company, email: fields.email, phone: fields.phone,
      heardAbout: fields.heardAbout, heardAboutDetail: fields.heardAboutDetail,
      waterRequested: fields.waterRequested, requestNotes: fields.requestNotes,
    });
    if (fields.travelType) {
      setTravelType(fields.travelType);
      setTravelTypeDetail(fields.travelTypeDetail ?? "");
      clearFieldError(setInvalid, "travelType", "travelTypeOther");
    }

    if (fields.passengers) {
      const adults = Math.min(
        BUS_MAX_PASSENGERS,
        Math.max(1, Math.round(fields.passengers)),
      );
      patch.passengers = { adults, teens: 0, children: 0, infants: 0 };
    }
    if (fields.pickup) patch.pickup = fields.pickup;
    if (fields.dropoff) patch.dropoff = fields.dropoff;
    if (departure.date) {
      patch.departureAt = departure.time ? toDatetimeLocalInput(departure.date, departure.time) : departure.date;
    }

    const pickup = fields.pickup?.trim() ?? "";
    const dropoff = fields.dropoff?.trim() ?? "";
    const samePlace =
      pickup.length > 0 && dropoff.length > 0 && placesMatch(pickup, dropoff);
    const endAt = returning.date && returning.time
      ? toDatetimeLocalInput(returning.date, returning.time)
      : "";

    if (pickup && dropoff && !samePlace) {
      patch.tripMode = "oneWay";
      patch.returnAt = "";
      patch.arrivalAt = endAt;
    } else if (pickup && dropoff && samePlace) {
      patch.tripMode = "roundTrip";
      patch.arrivalAt = "";
      patch.returnAt = endAt;
    } else if (endAt) {
      if (draft.tripMode === "roundTrip") patch.returnAt = endAt;
      else patch.arrivalAt = endAt;
    }

    if (fields.stops?.length || (pickup && dropoff)) {
      patch.stops = (fields.stops ?? []).map((stop) => ({
        ...newStop(stop.name, stop.waitMinutes),
        arrivalAt: stop.arrivalAt,
        departureAt: stop.departureAt,
        withoutLocation: stop.withoutLocation,
      }));
      if (patch.tripMode === "roundTrip" && !patch.stops.length) patch.stops = [newStop()];
    }
    if (fields.trip) {
      const matched = serviceFromTrip(fields.trip);
      if (matched) setService(matched);
    }

    setDraft((current) => ({ ...current, ...patch, pickupPlace: patch.pickup === undefined ? current.pickupPlace : "", dropoffPlace: patch.dropoff === undefined ? current.dropoffPlace : "" }));
  }

  async function readTravelPlan() {
    const file = selectedPlanFile;
    const description = planDescription.trim();
    if (readingPlan || (!file && !description)) return;
    setSubmittedDescription(description);
    planDialogRef.current?.close();
    setReadingPlan(true);
    setPlanError("");
    setPlanFile(file);
    setDraft((current) => ({ ...current, planDocumentName: file?.name ?? null, planNote: "" }));
    try {
      const result = await parsePlanDocument(file, dictionary.locale, description);
      applyExtracted(result.fields);
      setHasAnalyzedDescription(Boolean(description));
      if (file) setDraft((current) => ({
        ...current, planNote: result.summary?.trim() || dictionary.pricing.aiFilled(file.name),
      }));
    } catch (caught) {
      const code =
        caught instanceof Error && "code" in caught
          ? String((caught as Error & { code?: string }).code ?? "")
          : "";
      const message =
        code === "ai_missing_key"
          ? dictionary.pricing.aiMissingKey
          : code === "ai_no_credits"
            ? dictionary.pricing.aiNoCredits
            : code === "ai_unavailable"
              ? dictionary.pricing.aiUnavailable
              : caught instanceof Error
                ? caught.message
                : dictionary.pricing.documentReadError;
      setPlanError(message || dictionary.pricing.documentReadError);
    } finally {
      setReadingPlan(false);
    }
  }

  function chooseTravelPlan(file: File | undefined) {
    setPlanError("");
    if (!file) return;
    const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (extension === ".doc") {
      setPlanError(dictionary.pricing.documentLegacyDoc);
      return;
    }
    if (!documentTypes.includes(extension)) {
      setPlanError(dictionary.pricing.documentType);
      return;
    }
    if (file.size > maxDocumentBytes) {
      setPlanError(dictionary.pricing.documentTooLarge);
      return;
    }
    setSelectedPlanFile(file);
  }

  function clearTravelPlan() {
    setPlanError("");
    setSelectedPlanFile(null);
    setPlanFile(null);
    setDraft((current) => ({ ...current, planDocumentName: null, planNote: "" }));
    if (planInputRef.current) planInputRef.current.value = "";
  }

  function buildQuoteInput(contact: OfferContactSubmit): QuoteOrderInput {
    const needsReturn = draft.tripMode === "roundTrip";
    const catalogTitle = selectedExcursionTitle || prefill?.excursionTitle || "";
    const resolvedPickup =
      draft.pickup.trim() ||
      prefill?.pickup?.trim() ||
      (isExcursionOrder ? "Rīga" : "");
    const resolvedDropoff =
      draft.dropoff.trim() ||
      prefill?.dropoff?.trim() ||
      (isExcursionOrder ? catalogTitle || resolvedPickup : "");
    const derivedEnd =
      isExcursionOrder && draft.departureAt
        ? returnAtFromDeparture(draft.departureAt, excursionDurationDays)
        : "";
    const stops = [...quoteStops];

    const catalogReturn = isExcursionOrder && needsReturn && resolvedPickup !== resolvedDropoff;
    if (catalogReturn) stops.unshift({ ...createStop(resolvedDropoff), placeId: undefined });

    return {
      trip: serviceTrip[service],
      tripMode: draft.tripMode,
      name: contact.name,
      company: contact.company,
      email: contact.email,
      phone: contact.phone,
      heardAbout: contact.heardAbout,
      heardAboutDetail: contact.heardAboutDetail,
      waterRequested: contact.waterRequested ? "true" : undefined,
      marketingConsent: contact.marketingConsent ? "true" : undefined,
      requestNotes: contact.requestNotes,
      travelType: isExcursionOrder ? "agencyTourism" : travelType || undefined,
      travelTypeDetail:
        !isExcursionOrder && travelType === "other" ? travelTypeDetail.trim() || undefined : undefined,
      pickup: resolvedPickup,
      pickupPlace: draft.pickupPlace,
      dropoffPlace: draft.dropoffPlace,
      dropoff: catalogReturn ? resolvedPickup : resolvedDropoff,
      departure: excursionDate || draft.departureAt || undefined,
      returnAt: needsReturn
        ? draft.returnAt || derivedEnd || undefined
        : draft.arrivalAt || derivedEnd || undefined,
      passengers:
        totalPassengers(draft.passengers) > 0
          ? String(totalPassengers(draft.passengers))
          : undefined,
      stops: stops.length > 0 ? encodeStops(stops) : undefined,
      otherWaitingMinutes: draft.otherWaitingMinutes?.toString(),
      planDocument: draft.planDocumentName || draft.planNote || undefined,
      planDescription: planDescription.trim() || undefined,
      excursionSlug: excursionSlug || undefined,
      excursionTitle: catalogTitle || undefined,
    };
  }

  function collectErrors() {
    const errors = new Set<HeroFieldError>();
    const count = totalPassengers(draft.passengers);
    if (count < 1 || count > BUS_MAX_PASSENGERS) {
      errors.add("passengers");
    }
    const departure = excursionDate || draft.departureAt;
    const minimum = rigaTravelMinimum();
    if (!departure || isPastTravelDate(departure, minimum)) errors.add("departureAt");

    if (!isExcursionOrder) {
      if (!travelType) errors.add("travelType");
      if (travelType === "other" && travelTypeDetail.trim().length < 2) {
        errors.add("travelTypeOther");
      }
      if (!draft.pickup.trim() && !draft.dropoff.trim()) {
        errors.add("pickup");
        errors.add("dropoff");
      }
      const canCalculate = !scheduleChanged && Boolean(hasPlan && routeRequest);
      if (draft.tripMode === "oneWay" && ((!arrivalAt && !canCalculate) || isPastTravelDate(arrivalAt, minimum) || (arrivalAt && minimumEnd && arrivalAt < minimumEnd))) {
        errors.add("arrivalAt");
      }
      if (draft.tripMode === "roundTrip" && ((!returnAt && !canCalculate) || isPastTravelDate(returnAt, minimum) || (returnAt && minimumEnd && returnAt < minimumEnd))) {
        errors.add("returnAt");
      }
    }
    return errors;
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readingPlan) return;
    if (!isExcursionOrder && planDescription.trim() && planDescription.trim() !== submittedDescription) {
      planDialogRef.current?.showModal();
      return;
    }
    if (schedule.conflict || routePending || recalculatedEnd) return;
    const errors = collectErrors();
    if (errors.size > 0) {
      setInvalid(errors);
      return;
    }
    setInvalid(new Set());
    setPhase("contact");
    setDialogOpen(true);
  }

  function closeDialog() {
    const shouldReload = phase === "sent";
    setDialogOpen(false);
    setPhase("contact");
    if (shouldReload) window.location.reload();
  }

  async function submitContact(contact: OfferContactSubmit) {
    const input = buildQuoteInput(contact);
    const formData = new FormData();
    formData.set("locale", dictionary.locale);
    for (const [key, value] of Object.entries(input)) {
      if (value) formData.set(key, value);
    }
    if (planFile) formData.set("planFile", planFile, planFile.name);

    const result = await submitQuoteOrder(formData);
    if (!result.ok) {
      throw new Error(result.error || dictionary.hero.contactSubmitError);
    }
    setPhase("sent");
  }

  const displayedTripMode = pendingTripMode ?? draft.tripMode;
  const showReturnFields = displayedTripMode === "roundTrip";
  const showDestinationFields = displayedTripMode === "oneWay";
  const stopsExpanded = draft.stops.length > 0;
  const formReady = !routePending && !recalculatedEnd && collectErrors().size === 0;
  const travelMinimum = rigaTravelMinimum();
  const pastTravelDate = isPastTravelDate(excursionDate || draft.departureAt, travelMinimum) ||
    (!isExcursionOrder && isPastTravelDate(draft.tripMode === "roundTrip" ? returnAt : arrivalAt, travelMinimum));

  const fieldClass = (bad = false) =>
    `h-9 w-full rounded-full border bg-white/95 px-2.5 text-xs text-neutral-900 outline-none placeholder:text-neutral-400 sm:h-10 sm:px-3.5 sm:text-sm ${
      bad ? "field-error-blink" : "border-transparent"
    }`;
  function legDuration(index: number) {
    const driving = drivingLegs?.[index];
    const minutes = driving ?? plannedLegs[index];
    return {
      label: driving != null ? dictionary.quote.drivingTime : dictionary.quote.plannedDrivingTime,
      duration: formatDuration(minutes ?? null, dictionary.locale),
    };
  }
  const finalLegDuration = legDuration(locatedStops.length);

  const shellClass =
    variant === "panel"
      ? isExcursionOrder
        ? "relative flex min-h-[22rem] w-full flex-col overflow-visible rounded-2xl border border-white/12 bg-black/55 p-4 pb-28 shadow-[0_28px_70px_-40px_rgba(0,0,0,0.95)] backdrop-blur-md sm:min-h-[26rem] sm:p-6 sm:pb-32"
        : "relative flex max-h-[min(36rem,calc(100dvh-8rem))] w-full flex-col overflow-y-auto rounded-2xl border border-white/12 bg-black/55 p-3 shadow-[0_28px_70px_-40px_rgba(0,0,0,0.95)] backdrop-blur-md sm:p-5"
      : "relative flex w-full flex-col overflow-visible rounded-none border-y border-white/12 bg-black/50 p-3 shadow-[0_28px_70px_-40px_rgba(0,0,0,0.95)] backdrop-blur-md sm:rounded-2xl sm:border sm:p-6";

  return (
    <div className="hero-booking-enter w-full">
      <form noValidate onSubmit={onSubmit} className={`request-form ${shellClass}`}>
        {readingPlan ? (
          <div
            className="absolute inset-0 z-50 flex items-center justify-center bg-night/70 px-5 backdrop-blur-[2px]"
            role="status"
            aria-live="polite"
          >
            <div className="flex w-full max-w-xs flex-col items-center gap-4 rounded-2xl border border-white/12 bg-black/55 px-5 py-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]">
              <PlanReadingVisual />
              <p className="text-center text-sm font-medium tracking-wide text-ivory">
                {dictionary.pricing.readingWithAi}
              </p>
              {draft.planDocumentName ? (
                <p className="truncate text-center text-[11px] text-ivory/55">
                  {draft.planDocumentName}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div
          className={`relative z-20 space-y-2.5 px-1 py-1 ${readingPlan ? "pointer-events-none select-none" : ""}`}
        >
          {showExcursionSelect ? (
            <label className="block">
              <span className="sr-only">{dictionary.excursions.excursionLabel}</span>
              <select
                name="excursionSlug"
                value={excursionSlug}
                onChange={(event) => {
                  const next = event.target.value;
                  setExcursionSlug(next);
                  onExcursionChange?.(next);
                }}
                className="h-9 w-full truncate rounded-full border border-white/18 bg-white/95 px-3 text-xs text-neutral-900 outline-none sm:h-10 sm:text-sm"
              >
                {excursionOptions!.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {isExcursionOrder ? (
            <div>
              <PassengerField
                className="min-w-0 w-full"
                value={draft.passengers}
                invalid={invalid.has("passengers")}
                maxTotal={BUS_MAX_PASSENGERS}
                copy={{
                  label: dictionary.hero.passengerCount,
                  ...dictionary.hero.passengerPicker,
                }}
                onChange={(passengers) => {
                  patchDraft({ passengers });
                  clearFieldError(setInvalid, "passengers");
                }}
              />
            </div>
          ) : (
            <>
              <div className={`grid items-stretch gap-1.5 sm:gap-2.5 ${
                PLAN_POPUP_ENABLED
                  ? "grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[5.75rem_auto_minmax(0,1.25fr)]"
                  : "grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] sm:grid-cols-[auto_minmax(0,1.25fr)]"
              }`}>
                <div
                  className={`relative col-start-1 row-start-1 grid min-h-10 w-full grid-cols-2 rounded-full border border-white/18 bg-white/5 p-0.5 sm:w-max sm:min-w-[17.5rem] ${
                    PLAN_POPUP_ENABLED ? "sm:col-start-2" : "sm:col-start-1"
                  }`}
                  role="radiogroup"
                  aria-label={dictionary.hero.tripModeLabel}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-burgundy shadow-[0_8px_18px_-12px_rgba(142,36,63,0.9)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      displayedTripMode === "roundTrip" ? "translate-x-[calc(100%+2px)]" : "translate-x-0"
                    }`}
                  />
                  {(
                    [
                      ["oneWay", dictionary.hero.oneWay],
                      ["roundTrip", dictionary.hero.roundTrip],
                    ] as const
                  ).map(([mode, label]) => {
                    const active = displayedTripMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          if (oneWayResetTimerRef.current !== null) {
                            window.clearTimeout(oneWayResetTimerRef.current);
                            oneWayResetTimerRef.current = null;
                          }

                          if (mode === "roundTrip") {
                            setPendingTripMode(null);
                            patchDraft({
                              tripMode: "roundTrip",
                              returnAt: draft.returnAt,
                              arrivalAt: "",
                              // Round trip returns to the departure place by default.
                              dropoff: draft.pickup.trim() || draft.dropoff,
                              dropoffPlace: draft.pickup.trim() ? draft.pickupPlace : draft.dropoffPlace,
                              // Round trips always start with at least one stop (Pietura 1).
                              stops: draft.stops.length === 0 ? [newStop()] : draft.stops,
                            });
                            clearFieldError(setInvalid, "arrivalAt");
                            return;
                          }

                          // Toggle moves immediately; route reset follows after 1s.
                          setPendingTripMode("oneWay");
                          oneWayResetTimerRef.current = window.setTimeout(() => {
                            patchDraft({
                              tripMode: "oneWay",
                              dropoff: "",
                              dropoffPlace: "",
                              arrivalAt: "",
                              returnAt: "",
                              stops: [],
                            });
                            clearFieldError(setInvalid, "dropoff", "arrivalAt", "returnAt");
                            setPendingTripMode(null);
                            oneWayResetTimerRef.current = null;
                          }, 1000);
                        }}
                        className={`relative z-10 flex h-full items-center justify-center rounded-full px-1.5 py-1 text-center text-[10px] leading-tight font-semibold tracking-wide whitespace-normal transition-colors duration-300 sm:px-3 sm:text-xs sm:leading-normal sm:whitespace-nowrap ${
                          active ? "text-white" : "text-ivory/75 hover:text-ivory"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {PLAN_POPUP_ENABLED && (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-controls={planDialogId}
                  disabled={readingPlan}
                  onClick={() => planDialogRef.current?.showModal()}
                  className="col-start-2 row-start-1 inline-flex h-10 w-full min-w-0 items-center justify-between gap-1 rounded-full border border-white/18 px-2 text-[10px] font-semibold tracking-wide text-ivory/90 hover:bg-white/8 sm:col-start-1 sm:px-2.5"
                >
                  <span className="truncate">{dictionary.hero.attachTravelPlan}</span>
                  <svg className="size-3.5 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="m4 6 4 4 4-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
                  </svg>
                </button>
                )}

                <PassengerField
                  className={`row-start-1 min-w-0 w-full ${PLAN_POPUP_ENABLED ? "col-start-3" : "col-start-2"}`}
                  value={draft.passengers}
                  invalid={invalid.has("passengers")}
                  maxTotal={BUS_MAX_PASSENGERS}
                  copy={{
                    label: dictionary.hero.passengerCount,
                    ...dictionary.hero.passengerPicker,
                  }}
                  onChange={(passengers) => {
                    patchDraft({ passengers });
                    clearFieldError(setInvalid, "passengers");
                  }}
                />
              </div>

              <TravelTypeField
                value={travelType}
                detail={travelTypeDetail}
                invalid={invalid.has("travelType")}
                detailInvalid={invalid.has("travelTypeOther")}
                copy={{
                  label: dictionary.hero.travelTypeLabel,
                  placeholder: dictionary.hero.travelTypePlaceholder,
                  otherPlaceholder: dictionary.hero.travelTypeOtherPlaceholder,
                  options: dictionary.hero.travelTypeOptions,
                }}
                onChange={(value) => {
                  setTravelType(value);
                  if (value !== "other") setTravelTypeDetail("");
                  clearFieldError(setInvalid, "travelType", "travelTypeOther");
                }}
                onDetailChange={(value) => {
                  setTravelTypeDetail(value);
                  clearFieldError(setInvalid, "travelTypeOther");
                }}
              />
            </>
          )}

          {planError && !isExcursionOrder ? (
            <p className="text-[11px] text-red-200" role="alert">
              {planError}
            </p>
          ) : null}
          {invalid.has("travelType") || invalid.has("travelTypeOther") ? (
            <p className="text-[11px] text-red-200" role="alert">
              {invalid.has("travelTypeOther")
                ? dictionary.hero.travelTypeOtherError
                : dictionary.hero.travelTypeError}
            </p>
          ) : null}
        </div>

        {isExcursionOrder ? (
          <div
            className={`relative z-20 mt-2.5 grid grid-cols-1 gap-2 overflow-visible px-0 py-1.5 sm:grid-cols-2 sm:px-2.5 sm:py-2.5 ${readingPlan ? "pointer-events-none select-none" : ""}`}
          >
            {excursionDate ? (
              <div className="flex min-h-9 items-center rounded-full border border-white/18 bg-white/10 px-3.5 text-xs text-ivory/90 sm:min-h-10 sm:text-sm">
                <span>
                  {dictionary.hero.departureAt}:{" "}
                  <time dateTime={excursionDate}>{formatDateTimeDisplay(excursionDate)}</time>
                </span>
              </div>
            ) : (
              <div className={invalid.has("departureAt") ? "relative z-40 overflow-visible" : ""}>
                <DateTimeField
                  squareCorners
                  label={dictionary.hero.departureAt}
                  value={draft.departureAt}
                  futureOnly
                  hideLabel
                  invalid={invalid.has("departureAt")}
                  className="h-9 rounded-full sm:h-10"
                  onChange={(value) => {
                    const endAt = returnAtFromDeparture(value, excursionDurationDays);
                    patchDraft({
                      departureAt: value,
                      returnAt: draft.tripMode === "roundTrip" ? endAt : "",
                      arrivalAt: draft.tripMode === "oneWay" ? endAt : "",
                    });
                    clearFieldError(setInvalid, "departureAt", "returnAt", "arrivalAt");
                  }}
                />
              </div>
            )}
            <div
              className="flex h-9 items-center rounded-full border border-white/18 bg-white/10 px-3.5 text-xs text-ivory/90 sm:h-10 sm:text-sm"
              aria-label={dictionary.excursions.durationLabel}
            >
              <span className="truncate">
                {dictionary.excursions.durationLabel}:{" "}
                {excursionDurationDays != null
                  ? dictionary.excursions.days(excursionDurationDays)
                  : dictionary.excursions.durationUnset}
              </span>
            </div>
          </div>
        ) : (
          <div
            className={`relative z-20 mt-2.5 space-y-2 overflow-visible px-0 py-1.5 transition-[padding,margin] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-2.5 sm:py-2.5 ${readingPlan ? "pointer-events-none select-none" : ""}`}
          >
            <div className="relative space-y-2 overflow-visible">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-5 bottom-5 left-[0.875rem] w-px -translate-x-1/2 bg-champagne/50"
              />

              <div className="relative grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-2">
                <RouteMarker kind="start" />
                <PlaceField
                    name={"pickup"}
                    label={dictionary.hero.route}
                    placeholder={dictionary.hero.route}
                    defaultText={draft.pickup}
                    defaultPlaceId={draft.pickupPlace}
                    required={false}
                    invalid={invalid.has("pickup") || unconfirmed.has("pickup")}
                    inputClassName={fieldClass(invalid.has("pickup") || unconfirmed.has("pickup"))}
                    onPlaceChange={(value, placeId) => {
                      patchDraft({ pickup: value, pickupPlace: placeId, ...(showReturnFields ? { dropoff: value, dropoffPlace: placeId } : {}) });
                      clearFieldError(setInvalid, "pickup", "dropoff");
                    }}
                  />
                <div className={invalid.has("departureAt") ? "relative z-40 overflow-visible" : ""}>
                  <DateTimeField
                    squareCorners
                    label={dictionary.hero.departureAt}
                    value={draft.departureAt}
                    futureOnly
                    hideLabel
                    invalid={invalid.has("departureAt")}
                    className="h-9 rounded-full sm:h-10"
                    onChange={(value) => {
                      patchDraft({
                        departureAt: value,
                      });
                      clearFieldError(setInvalid, "departureAt");
                    }}
                  />
                </div>
                {unconfirmed.has("pickup") && (
                  <p className="col-start-2 col-span-2 pt-1 text-xs text-champagne">{dictionary.hero.confirmRouteAddress}</p>
                )}
              </div>

              <div className="hero-route-reveal" data-open={stopsExpanded ? "true" : "false"}>
                <div className="hero-route-reveal-inner">
                  {draft.stops.length > 0 ? (
                    <div
                      className={`relative space-y-2 py-0.5 transition-opacity duration-700 ${
                        stopsExpanded ? "opacity-100" : "opacity-0"
                      }`}
                    >
                      {draft.stops.map((stop, index) => {
                        const scheduled = scheduledStops.get(stop.id);
                        const routeIndex = stopRouteIndexes.get(stop.id);
                        const incomingLeg = routeIndex === undefined ? null : legDuration(routeIndex);
                        const addressUnconfirmed = routeIndex !== undefined && unconfirmed.has(routeIndex);
                        const { before, beforeDeparture } = dayDividers[index + 1];
                        return (
                          <div
                            key={stop.id}
                            className="grid grid-cols-[1.75rem_minmax(0,1fr)_6.5rem_2.25rem] items-center gap-x-2"
                          >
                            {incomingLeg && (incomingLeg.duration || (routeRequest && !routePending)) && (
                              <BookingLegDuration className="col-span-full"
                                label={incomingLeg.duration ? incomingLeg.label : dictionary.quote.drivingTime}
                                duration={incomingLeg.duration ?? dictionary.hero.legTimeUnavailable} />
                            )}
                            {before && <RouteDayDivider date={before} className="col-span-full pl-9" />}
                            <RouteMarker kind="stop" />
                            <PlaceField
                              name={`stop-${stop.id}`}
                              label={`${dictionary.hero.stopPlaceholder} ${index + 1}`}
                              placeholder={`${dictionary.hero.stopPlaceholder} ${index + 1}`}
                              defaultText={stop.place}
                              defaultPlaceId={stop.placeId}
                              required={false}
                              invalid={addressUnconfirmed}
                              inputClassName={fieldClass(addressUnconfirmed)}
                              onPlaceChange={(place, placeId) => {
                                patchDraft({
                                  stops: draft.stops.map((item) =>
                                    item.id === stop.id ? {
                                      ...item, place, placeId, withoutLocation: undefined, manuallyEntered: !placeId,
                                    } : item,
                                  ),
                                });
                              }}
                            />
                            <div className="relative">
                              <input
                                type="text"
                                inputMode="decimal"
                                aria-label={`${dictionary.hero.stopPlaceholder} ${index + 1} · ${dictionary.hero.stopDuration}`}
                                placeholder={stopDurationPlaceholder}
                                value={stop.duration}
                                aria-invalid={scheduled?.timingConflict || undefined}
                                className={`${fieldClass(scheduled?.timingConflict)} pr-8 sm:pr-8`}
                                onChange={(event) => {
                                  const duration = event.target.value;
                                  if (!/^(?:\d{1,2}(?:[.,]\d{0,2})?)?$/.test(duration) ||
                                    Number(duration.replace(",", ".")) * 60 > MAX_STOP_WAIT_MINUTES) return;
                                  patchDraft({
                                    stops: draft.stops.map((item) => item.id === stop.id ? { ...item, duration } : item),
                                  });
                                }}
                              />
                              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-xs text-neutral-500">h</span>
                            </div>
                            <button
                              type="button"
                              aria-label={dictionary.hero.removeStop}
                              onClick={() => {
                                patchDraft({
                                  stops: draft.stops.filter((item) => item.id !== stop.id),
                                });
                              }}
                              className="grid h-10 w-9 place-items-center rounded-full border border-white/18 text-ivory/75 hover:bg-white/8"
                            >
                              −
                            </button>
                            <p className="col-span-3 col-start-2 text-xs text-ivory/75">
                              {addressUnconfirmed ? dictionary.hero.confirmRouteAddress
                                : scheduled?.withoutLocation !== false
                                ? dictionary.hero.pauseWithoutLocation
                                : dictionary.hero.pauseWithLocation}
                            </p>
                            {addressUnconfirmed && (
                              <button type="button" className="col-span-3 col-start-2 w-fit py-1 text-xs text-champagne underline"
                                onClick={() => patchDraft({
                                  stops: draft.stops.map((item) => item.id === stop.id ? { ...item, withoutLocation: true } : item),
                                })}>
                                {dictionary.hero.useUnlocatedPause}
                              </button>
                            )}
                            {scheduled?.timingConflict && (
                              <div className="col-span-3 col-start-2 space-y-1 text-xs text-champagne">
                                <p>{dictionary.hero.departureBeforeReady(
                                  formatDateTimeDisplay(scheduled.departureAt ?? ""),
                                  formatDateTimeDisplay(scheduled.earliestDepartureAt ?? ""),
                                )}</p>
                                <button type="button" className="underline"
                                  onClick={() => patchDraft({
                                    stops: draft.stops.map((item) => item.id === stop.id ? { ...item, departureAt: undefined } : item),
                                  })}>
                                  {dictionary.hero.recalculateStopDeparture}
                                </button>
                              </div>
                            )}
                            {beforeDeparture && (
                              <RouteDayDivider date={beforeDeparture} className="col-start-2 col-span-3" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              </div>

              {(finalLegDuration.duration || (routeRequest && !routePending)) && (showDestinationFields || showReturnFields) && (
                <BookingLegDuration label={finalLegDuration.duration ? finalLegDuration.label : dictionary.quote.drivingTime}
                  duration={finalLegDuration.duration ?? dictionary.hero.legTimeUnavailable} />
              )}
              {finalDayDivider && (showDestinationFields || showReturnFields) && (
                <RouteDayDivider date={finalDayDivider} className="pl-9" />
              )}
              <div
                className={`hero-route-morph relative grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-2 ${
                  showDestinationFields || showReturnFields
                    ? "translate-y-0 opacity-100"
                    : "pointer-events-none -translate-y-1 opacity-0"
                }`}
              >
                <RouteMarker kind="end" />
                <PlaceField
                    name={"dropoff"}
                    label={showReturnFields ? dictionary.hero.returnPlace : dictionary.hero.destination}
                    placeholder={showReturnFields ? dictionary.hero.returnPlace : dictionary.hero.destination}
                    defaultText={draft.dropoff}
                    defaultPlaceId={draft.dropoffPlace}
                    required={false}
                    invalid={invalid.has("dropoff") || unconfirmed.has("dropoff")}
                    inputClassName={fieldClass(invalid.has("dropoff") || unconfirmed.has("dropoff"))}
                    onPlaceChange={(value, placeId) => {
                      patchDraft({ dropoff: value, dropoffPlace: placeId });
                      clearFieldError(setInvalid, "pickup", "dropoff");
                    }}
                  />
                {showDestinationFields ? (
                  <div className={invalid.has("arrivalAt") ? "relative z-40 overflow-visible" : ""}>
                    <DateTimeField
                      squareCorners
                      label={dictionary.hero.arrivalAt}
                      value={arrivalAt}
                      futureOnly
                      minuteStep={1}
                      min={minimumEnd}
                      placeholder={minimumPlaceholder}
                      suggestion={suggestedEnd}
                      aria-label={recalculatedEnd ? `${dictionary.hero.arrivalAt} ${minimumPlaceholder}` : undefined}
                      hideLabel
                      invalid={invalid.has("arrivalAt")}
                      className="h-9 rounded-full sm:h-10"
                      onChange={(value) => {
                        setScheduleChanged(false);
                        patchDraft({ arrivalAt: value });
                        clearFieldError(setInvalid, "arrivalAt");
                      }}
                    />
                  </div>
                ) : (
                  <div className={invalid.has("returnAt") ? "relative z-40 overflow-visible" : ""}>
                    <DateTimeField
                      squareCorners
                      label={dictionary.hero.returnAt}
                      value={returnAt}
                      futureOnly
                      minuteStep={1}
                      min={minimumEnd}
                      placeholder={minimumPlaceholder}
                      suggestion={suggestedEnd}
                      aria-label={recalculatedEnd ? `${dictionary.hero.returnAt} ${minimumPlaceholder}` : undefined}
                      hideLabel
                      invalid={invalid.has("returnAt")}
                      className="h-9 rounded-full sm:h-10"
                      onChange={(value) => {
                        setScheduleChanged(false);
                        patchDraft({ returnAt: value });
                        clearFieldError(setInvalid, "returnAt");
                      }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div
              className={`hero-route-reveal pl-[calc(1.75rem+0.625rem)]`}
              data-open="true"
            >
              <div className="hero-route-reveal-inner">
                <button
                  type="button"
                  onClick={() => patchDraft({ stops: [...draft.stops, newStop()] })}
                  className="inline-flex items-center gap-1.5 py-0.5 text-[11px] font-medium tracking-wide text-champagne/90 hover:text-champagne"
                >
                  <span aria-hidden="true">+</span>
                  {dictionary.hero.addStop}
                </button>
              </div>
            </div>
          </div>
        )}

        {unconfirmed.has("dropoff") && <p className="mt-2 text-xs text-champagne">{dictionary.hero.confirmRouteAddress}</p>}
        {routeTimeUnavailable && unconfirmed.size === 0 && <p role="status" className="mt-2 text-xs text-champagne">{dictionary.hero.routeTimeUnavailable}</p>}
        {pastTravelDate || invalid.size > 0 ? (
          <p role="alert" className="mt-2 text-[11px] text-red-200">
            {pastTravelDate ? dictionary.hero.pastTravelDate : dictionary.hero.heroMissingFields}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={readingPlan || routePending || Boolean(recalculatedEnd)}
          className={`order-button mt-3 w-full shrink-0 text-xs sm:text-sm ${formReady ? "field-ready-glow" : ""}`}
        >
          {dictionary.hero.getOffer}
        </button>
      </form>

      {PLAN_POPUP_ENABLED && !isExcursionOrder && (
        <dialog
          ref={planDialogRef}
          id={planDialogId}
          aria-labelledby={`${planDialogId}-title`}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
          className="popup-enter m-auto w-[min(25rem,calc(100vw-1.5rem))] rounded-2xl border border-white/15 bg-card p-0 text-ivory shadow-xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
        >
          <div className="grid gap-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 id={`${planDialogId}-title`} className="font-serif text-xl">{dictionary.hero.attachTravelPlan}</h2>
              <button
                type="button"
                aria-label={dictionary.hero.contactClose}
                onClick={() => planDialogRef.current?.close()}
                className="grid size-8 place-items-center rounded-full text-xl text-ivory/70 hover:bg-white/10 hover:text-white"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
            {PLAN_DOCUMENT_UPLOAD_ENABLED && (
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => planInputRef.current?.click()}
                className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 px-3 py-2 text-sm hover:bg-white/10"
              >
                <AttachmentIcon />
                {dictionary.staffDashboard.addDocument}
              </button>
              <input
                ref={planInputRef}
                type="file"
                accept={documentTypes.join(",")}
                hidden
                disabled={readingPlan}
                onChange={(event) => {
                  chooseTravelPlan(event.currentTarget.files?.[0]);
                  event.currentTarget.value = "";
                }}
              />
              {selectedPlanFile && (
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate" title={selectedPlanFile.name}>{selectedPlanFile.name}</span>
                  <button type="button" onClick={clearTravelPlan} className="shrink-0 text-ivory/70 underline hover:text-white">
                    {dictionary.pricing.removeDocument}
                  </button>
                </div>
              )}
            </div>
            )}
            {planError && <p role="alert" className="text-xs text-red-300">{planError}</p>}
            <label className="grid gap-1.5 text-sm text-ivory/85">
              {dictionary.hero.planDescription}
              <textarea
                value={planDescription}
                onChange={(event) => setPlanDescription(event.currentTarget.value)}
                rows={4}
                maxLength={MAX_PLAN_DESCRIPTION_LENGTH}
                className="w-full resize-y rounded-xl border border-white/20 bg-night p-3 text-sm text-ivory"
              />
            </label>
            <button
              type="button"
              disabled={readingPlan || (!selectedPlanFile && !planDescription.trim())}
              onClick={() => void readTravelPlan()}
              className="order-button w-full"
            >
              {dictionary.hero.sendPlanInformation}
            </button>
          </div>
        </dialog>
      )}

      <OfferRequestDialog
        passengerCount={totalPassengers(draft.passengers)}
        open={dialogOpen}
        phase={phase}
        initialContact={planContact}
        onClose={closeDialog}
        onContactSubmit={submitContact}
      />
    </div>
  );
}

function normalizePlace(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function placesMatch(a: string, b: string) {
  return normalizePlace(a) === normalizePlace(b);
}

function BookingLegDuration({ label, duration, className = "" }: { label: string; duration: string | null; className?: string }) {
  return (
    <p className={`grid grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-x-2 py-1 text-xs text-champagne ${className}`}>
      <RouteBusIcon className="size-4 justify-self-center" />
      <span>{label} · {duration}</span>
    </p>
  );
}

function AttachmentIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M21.44 11.05l-8.49 8.49a5.25 5.25 0 01-7.42-7.42l9.19-9.19a3.5 3.5 0 014.95 4.95l-9.2 9.19a1.75 1.75 0 01-2.47-2.47l8.49-8.48"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlanReadingVisual() {
  return (
    <div className="relative flex h-14 w-40 items-center justify-center" aria-hidden="true">
      <span className="absolute inset-x-6 top-1/2 h-px -translate-y-1/2 bg-champagne/35" />
      <span className="plan-read-pulse absolute inset-x-6 top-1/2 h-px -translate-y-1/2 origin-left bg-champagne" />
      <span className="absolute left-4 flex h-8 w-8 items-center justify-center rounded-full bg-pine/20 text-pine ring-1 ring-pine/40">
        <LocationPinIcon className="h-4 w-4" />
      </span>
      <span className="absolute flex h-2.5 w-2.5 rounded-full border-2 border-champagne bg-night" />
      <span className="absolute right-4 flex h-8 w-8 items-center justify-center rounded-full bg-burgundy text-white ring-1 ring-burgundy/50">
        <FlagMarkerIcon />
      </span>
      <span className="doc-read-spinner absolute -bottom-1 h-4 w-4" />
    </div>
  );
}

function RouteMarker({ kind }: { kind: "start" | "stop" | "end" }) {
  if (kind === "stop") {
    return (
      <span
        aria-hidden="true"
        className="relative z-10 mx-auto flex h-10 w-7 items-center justify-center"
      >
        <span className="h-2.5 w-2.5 rounded-full border-2 border-champagne bg-[#1a1a1e] shadow-[0_0_0_3px_rgba(12,12,14,0.65)]" />
      </span>
    );
  }

  if (kind === "start") {
    return (
      <span
        aria-hidden="true"
        className="relative z-10 mx-auto flex h-10 w-7 items-center justify-center text-pine drop-shadow-[0_0_0_3px_rgba(12,12,14,0.65)]"
      >
        <LocationPinIcon />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="relative z-10 mx-auto flex h-10 w-7 items-center justify-center"
    >
      <FlagMarkerIcon />
    </span>
  );
}

function LocationPinIcon({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2c-3.86 0-7 3.05-7 6.8 0 5.05 5.72 11.55 6.52 12.4a.7.7 0 001.0 0C13.28 20.35 19 13.85 19 8.8 19 5.05 15.86 2 12 2zm0 9.4A2.6 2.6 0 1112 6.8a2.6 2.6 0 010 5.2z" />
    </svg>
  );
}

function FlagMarkerIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-7 shrink-0 overflow-visible text-white" fill="currentColor" aria-hidden="true">
      <circle cx="24" cy="24" r="24" className="fill-burgundy stroke-[#0c0c0e]/65" strokeWidth="10" paintOrder="stroke" />
      <path transform="translate(12 12)" d="M6.5 3.5a.75.75 0 011.5 0V5h9.1c.7 0 1.1.8.7 1.4l-1.4 2.1 1.4 2.1c.4.6 0 1.4-.7 1.4H8v8.25a.75.75 0 01-1.5 0V3.5z" />
    </svg>
  );
}
