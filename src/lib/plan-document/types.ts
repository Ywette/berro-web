import type { QuoteTripKind } from "@/lib/quote-trips";
import type { QuoteTravelType } from "@/lib/quote-travel-types";
import type { QuoteHeardAboutSource } from "@/lib/quote-heard-about";

export const MAX_PLAN_DESCRIPTION_LENGTH = 12_000;

export type PlanTripKind = QuoteTripKind;

export type ExtractedPlanStop = {
  name: string;
  waitMinutes?: number;
  arrivalAt?: string;
  departureAt?: string;
  withoutLocation?: boolean;
};

export type ExtractedPlanFields = {
  trip?: PlanTripKind;
  name?: string;
  company?: string;
  email?: string;
  phone?: string;
  travelType?: QuoteTravelType;
  travelTypeDetail?: string;
  heardAbout?: QuoteHeardAboutSource;
  heardAboutDetail?: string;
  waterRequested?: boolean;
  requestNotes?: string;
  pickup?: string;
  dropoff?: string;
  departure?: string;
  returnAt?: string;
  pickupDate?: string;
  passengers?: number;
  travelPlan?: string;
  /** Intermediate stops with pause minutes (default 15 when the plan omits a duration). */
  stops?: ExtractedPlanStop[];
  /** Waiting minutes mentioned in the plan that are not tied to a named stop. */
  otherWaitingMinutes?: number;
};

export type PlanDocumentResult = {
  fields: ExtractedPlanFields;
  text: string;
  warnings: string[];
  summary?: string;
  source?: "ai";
};
