import { localDateTime, totalWaitingMinutes, type QuoteStop } from "@/lib/orders/stops";

const rigaClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Riga",
  dateStyle: "short",
  timeStyle: "short",
});

export function rigaTravelMinimum(now = new Date()) {
  return rigaClock.format(now).replace(" ", "T");
}

export function isPastTravelDate(value: string | null | undefined, minimum = rigaTravelMinimum()) {
  const date = value?.trim();
  if (!date || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2})?$/.test(date)) return false;
  return date < minimum.slice(0, date.length);
}

export function tripSchedule(
  departure: string | undefined,
  stops: QuoteStop[],
  legMinutes: number[] | undefined,
  otherWaitingMinutes = 0,
  finalArrival?: string,
) {
  function addMinutes(value: string | undefined, minutes: number | undefined) {
    if (!value || minutes === undefined) return undefined;
    const date = new Date(Date.parse(`${value}:00Z`) + minutes * 60_000);
    return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 16) : undefined;
  }

  const locationCount = stops.filter((stop) => !stop.withoutLocation).length;
  const legs = legMinutes?.length === locationCount + 1 ? legMinutes : undefined;
  let legIndex = 0;
  let previousDeparture = localDateTime(departure);
  let conflict = false;
  const scheduledStops = stops.map<QuoteStop & { earliestArrivalAt?: string; earliestDepartureAt?: string; timingConflict?: boolean }>((stop) => {
    if (stop.withoutLocation) {
      previousDeparture = addMinutes(previousDeparture, stop.waitMinutes);
      return { ...stop, arrivalAt: undefined, departureAt: undefined };
    }
    const drivingArrival = addMinutes(previousDeparture, legs?.[legIndex++]);
    const arrivalAt = stop.arrivalAt && (!drivingArrival || stop.arrivalAt > drivingArrival)
      ? stop.arrivalAt : drivingArrival;
    const earliestDeparture = addMinutes(arrivalAt, stop.waitMinutes);
    const timingConflict = Boolean(stop.departureAt && earliestDeparture && stop.departureAt < earliestDeparture);
    if (timingConflict) conflict = true;
    const departureAt = stop.departureAt ?? earliestDeparture;
    const waitMinutes = arrivalAt && departureAt && departureAt >= arrivalAt
      ? (Date.parse(`${departureAt}:00Z`) - Date.parse(`${arrivalAt}:00Z`)) / 60_000
      : stop.waitMinutes;
    previousDeparture = timingConflict ? earliestDeparture : departureAt;
    return { ...stop, arrivalAt, departureAt, waitMinutes, earliestArrivalAt: drivingArrival, earliestDepartureAt: earliestDeparture, timingConflict };
  });
  const finalLeg = legs?.[locationCount];
  const minimumArrivalAt = addMinutes(previousDeparture, finalLeg === undefined ? undefined : finalLeg + otherWaitingMinutes);
  const requestedArrival = localDateTime(finalArrival);
  const lastIndex = stops.findLastIndex((stop) => !stop.withoutLocation);
  const last = scheduledStops[lastIndex];
  let backCalculatedLastStop = false;
  if (requestedArrival && last && !stops[lastIndex].departureAt) {
    const trailingPauseMinutes = totalWaitingMinutes(stops.slice(lastIndex + 1));
    const departureAt = addMinutes(requestedArrival, finalLeg === undefined ? undefined : -finalLeg - trailingPauseMinutes);
    if (departureAt && last.arrivalAt && minimumArrivalAt && requestedArrival >= minimumArrivalAt) {
      last.departureAt = departureAt;
      last.waitMinutes = (Date.parse(`${departureAt}:00Z`) - Date.parse(`${last.arrivalAt}:00Z`)) / 60_000;
      backCalculatedLastStop = true;
    } else if (!departureAt || !last.arrivalAt) {
      last.departureAt = undefined;
    }
  }
  return {
    stops: scheduledStops,
    arrivalAt: backCalculatedLastStop ? requestedArrival : minimumArrivalAt,
    minimumArrivalAt,
    backCalculatedLastStop,
    conflict,
  };
}

export function earliestArrival(
  departure: string | undefined,
  drivingMinutes: number | null | undefined,
  stops: Parameters<typeof totalWaitingMinutes>[0] = [],
  otherWaitingMinutes = 0,
) {
  if (!departure || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(departure)) return undefined;
  const start = Date.parse(`${departure}:00Z`);
  if (!Number.isFinite(start) || new Date(start).toISOString().slice(0, 16) !== departure) return undefined;
  const minutes = Math.max(0, drivingMinutes ?? 0) + totalWaitingMinutes(stops, otherWaitingMinutes);
  if (drivingMinutes == null && minutes === 0) return departure;

  const arrival = start + minutes * 60_000;
  const pickerStep = 5 * 60_000;
  return new Date(Math.ceil(arrival / pickerStep) * pickerStep).toISOString().slice(0, 16);
}

export function sameDayScheduledLegs(
  departure: string,
  stops: (QuoteStop & { timingConflict?: boolean })[],
  finalArrival: string,
) {
  let previousDeparture = localDateTime(departure);
  let pauseMinutes = 0;
  const legs: (number | undefined)[] = [];
  for (const point of [...stops, { arrivalAt: finalArrival }]) {
    if ("withoutLocation" in point && point.withoutLocation) {
      pauseMinutes += point.waitMinutes;
      continue;
    }
    const arrival = localDateTime(point.arrivalAt);
    const minutes = arrival && previousDeparture && arrival.slice(0, 10) === previousDeparture.slice(0, 10)
      ? (Date.parse(`${arrival}:00Z`) - Date.parse(`${previousDeparture}:00Z`)) / 60_000 - pauseMinutes : undefined;
    legs.push(minutes != null && minutes >= 0 ? minutes : undefined);
    previousDeparture = "departureAt" in point && !point.timingConflict ? localDateTime(point.departureAt) : undefined;
    pauseMinutes = 0;
  }
  return legs;
}
