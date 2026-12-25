import type { TightTurnaround } from "@/lib/places/types";

export const ORDER_STATUSES = [
  "new",
  "calculated",
  "transport",
  "sent",
  "approved",
  "paid",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type OrderCalculation = {
  vehicleCost: number;
  extraExpenses: number;
};

export type OrderAssignments = {
  vehicleIds: string[];
  drivers: { id: string; name: string | null; vehicleId: string | null }[];
};

export type StaffOrder = {
  id: string;
  reference: string;
  requestLocale?: string | null;
  excursionSlug?: string | null;
  excursionTitle?: string | null;
  createdAt?: string | null;
  updatedAt?: string;
  price?: number | null;
  calculation?: OrderCalculation | null;
  routeEstimate?: { distanceKm: number; durationMinutes: number | null; legMinutes?: number[]; mapsUrl: string; tightTurnarounds?: TightTurnaround[] } | null;
  origin: string;
  destination: string;
  returnTo: string | null;
  passengerCount: number;
  requestorName: string | null;
  requestorCompany: string | null;
  requestorEmail: string | null;
  requestorPhone: string | null;
  heardAbout: string | null;
  heardAboutDetail: string | null;
  waterRequested?: boolean;
  marketingConsent?: boolean;
  requestNotes?: string | null;
  travelType: string | null;
  travelTypeDetail: string | null;
  planDocument: string | null;
  planDescription?: string | null;
  planDocumentPath: string | null;
  status: OrderStatus;
  completedStatuses?: OrderStatus[];
  departureOn: string | null;
  departureAt?: string | null;
  returnOn: string | null;
  returnAt?: string | null;
  tripDurationDays?: number | null;
  stops: Array<{ name: string; waitMinutes: number; arrivalAt?: string; departureAt?: string; withoutLocation?: boolean }> | null;
  waitingMinutes: number | null;
  assignedDriverId: string | null;
  assignedDriverName: string | null;
  assignedGuideId: string | null;
  assignedGuideName: string | null;
  assignedVehicleId: string | null;
  assignments?: OrderAssignments;
};

export function isOrderStatus(value: string): value is OrderStatus {
  return ORDER_STATUSES.some((status) => status === value);
}

export type ExpiryState = "ok" | "attention" | "blocked" | "missing";

export function dateExpiryState(
  value: string | null,
  today = new Date(),
): ExpiryState {
  if (!value) {
    return "missing";
  }

  const expires = new Date(`${value}T00:00:00Z`);
  const startOfToday = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );

  if (expires < startOfToday) {
    return "blocked";
  }

  const inThirtyDays = new Date(startOfToday);
  inThirtyDays.setUTCDate(inThirtyDays.getUTCDate() + 30);

  if (expires <= inThirtyDays) {
    return "attention";
  }

  return "ok";
}

export function vehicleReadiness(
  insuranceExpiresOn: string | null,
  inspectionExpiresOn: string | null,
  today = new Date(),
): "ready" | "attention" | "blocked" {
  const states = [
    dateExpiryState(insuranceExpiresOn, today),
    dateExpiryState(inspectionExpiresOn, today),
  ];

  if (states.every((state) => state === "missing")) {
    return "attention";
  }
  if (states.includes("blocked")) {
    return "blocked";
  }
  if (states.includes("attention") || states.includes("missing")) {
    return "attention";
  }
  return "ready";
}
