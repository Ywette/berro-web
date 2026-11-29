import { isUnlocatedPause, localDateTime } from "@/lib/orders/stops";
import type { StaffOrder } from "@/types/dashboard";

export function orderItinerary(order: StaffOrder) {
  const routePoints: NonNullable<StaffOrder["stops"]> = [
    { name: order.origin, waitMinutes: 0, departureAt: order.departureAt || order.departureOn || undefined },
    ...(order.stops ?? []),
    { name: order.destination, waitMinutes: 0, arrivalAt: order.returnTo ? undefined : order.returnAt || order.returnOn || undefined },
    { name: order.returnTo ?? "", waitMinutes: 0, arrivalAt: order.returnAt || order.returnOn || undefined },
  ];
  const points = routePoints.filter(({ name }) => name && name !== "—").map((point) => ({
    ...point, withoutLocation: point.withoutLocation ?? isUnlocatedPause(point.name),
  }));
  const locations = points.filter((point) => !point.withoutLocation);
  const estimate = order.routeEstimate;
  const legCount = Math.max(0, locations.length - 1);
  let legs = estimate?.legMinutes;
  let plannedLegs: (number | undefined)[] = [];
  if (!legs || legs.length !== legCount || !legs.every((minutes) => Number.isFinite(minutes) && minutes >= 0)) {
    const total = estimate?.durationMinutes;
    legs = undefined;
    if (total != null && legCount === 1) {
      legs = [total];
    } else if (legCount > 0) {
      const intervals: { minutes?: number; sameDay: boolean }[] = [];
      let atFirstLocation = true;
      let previousDeparture: string | undefined;
      let paused = 0;
      for (const point of points) {
        if (point.withoutLocation) {
          paused += point.waitMinutes;
          continue;
        }
        const departure = localDateTime(previousDeparture?.slice(0, 16));
        const arrival = localDateTime(point.arrivalAt?.slice(0, 16));
        if (!atFirstLocation) {
          const minutes = departure && arrival
            ? (Date.parse(`${arrival}:00Z`) - Date.parse(`${departure}:00Z`)) / 60_000 - paused : undefined;
          intervals.push({
            minutes: minutes != null && minutes >= 0 ? minutes : undefined,
            sameDay: Boolean(departure && arrival && departure.slice(0, 10) === arrival.slice(0, 10)),
          });
        }
        atFirstLocation = false;
        previousDeparture = point.departureAt;
        paused = 0;
      }
      const totalInferred = intervals.reduce((sum, interval) => sum + (interval.minutes ?? 0), 0);
      const matchesDrivingTotal = total != null && intervals.every((interval) => interval.minutes != null) &&
        totalInferred >= total && totalInferred - total < legCount;
      // An overnight gap can contain a long stay. Require the recorded total before inferring those legs.
      plannedLegs = intervals.map(({ minutes, sameDay }) => sameDay || matchesDrivingTotal ? minutes : undefined);
    }
  }

  let legIndex = -1;
  return points.map((point) => {
    const index = point.withoutLocation ? -1 : legIndex++;
    return { ...point, drivingMinutes: legs?.[index], plannedDrivingMinutes: plannedLegs[index] };
  });
}
