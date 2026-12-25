import { RouteDayDivider } from "@/components/ui/route-day-divider";
import { RouteBusIcon } from "@/components/ui/route-bus-icon";
import { formatRouteAddress, splitRoutePlace } from "@/lib/orders/format-address";
import { orderItinerary } from "@/lib/orders/order-itinerary";
import { routeDayDividers } from "@/lib/orders/route-days";
import { formatDate } from "@/lib/content/format-date";
import { formatDuration } from "@/lib/quote";
import type { Dictionary } from "@/lib/i18n/dictionary";
import type { StaffOrder } from "@/types/dashboard";

export function OrderRouteTimeline({ order, dictionary }: { order: StaffOrder; dictionary: Dictionary }) {
  const points = orderItinerary(order);
  const dividers = routeDayDividers(points);
  const firstTimedPoint = points.find((point) => point.arrivalAt || point.departureAt);
  const firstDate = (firstTimedPoint?.arrivalAt || firstTimedPoint?.departureAt)?.slice(0, 10);
  const drivingTotal = formatDuration(order.routeEstimate?.durationMinutes ?? null, dictionary.locale);
  const marker = "absolute -left-6 -translate-x-1/2 bg-card";
  const clock = (value: string) => value.match(/T(\d{2}:\d{2})/)?.[1] ?? formatDate(value);

  return (
    <div className="mt-2">
      {drivingTotal && <p className="mb-3 text-sm text-mist">{dictionary.quote.drivingTime} · {drivingTotal}</p>}
      {firstDate && <p className="mb-3 pl-9 font-semibold"><time dateTime={firstDate}>{formatDate(firstDate)}</time></p>}
      <ol role="list" className="relative list-none space-y-4 pl-9 before:absolute before:inset-y-2 before:left-3 before:w-px before:bg-line">
        {points.map((point, index) => {
          const { before, beforeDeparture } = dividers[index];
          const { name, address } = splitRoutePlace(point.name);
          const legMinutes = point.drivingMinutes ?? point.plannedDrivingMinutes;
          return (
            <li key={index} className="min-w-0">
              {legMinutes != null && (
                <div className="relative mb-3 flex items-center gap-2 rounded-lg bg-staff-subtle px-3 py-2 text-sm font-medium text-champagne">
                  <RouteBusIcon className={`${marker} top-2 size-5`} />
                  {point.drivingMinutes != null ? dictionary.quote.drivingTime : dictionary.quote.plannedDrivingTime}
                  {" · "}{formatDuration(legMinutes, dictionary.locale)}
                </div>
              )}
              {before && <RouteDayDivider date={before} />}
              {point.withoutLocation ? (
                <div className="relative flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span aria-hidden="true" className={`${marker} top-1.5 size-2.5 rounded-full border border-champagne`} />
                  <span className="font-medium">{index + 1}. {name}</span>
                  {point.waitMinutes > 0 && <span className="text-mist">{formatDuration(point.waitMinutes, dictionary.locale)}</span>}
                </div>
              ) : (
                <>
                  <div className="relative">
                    <span aria-hidden="true" className={`${marker} top-2 size-2.5 rounded-full border-2 border-pine`} />
                    {point.arrivalAt && (
                      <p className="text-sm text-mist">{dictionary.hero.arrivalAt} · <time dateTime={point.arrivalAt} className="font-semibold text-ivory">{clock(point.arrivalAt)}</time></p>
                    )}
                    {!point.arrivalAt && point.departureAt && (
                      <p className="text-sm text-mist">{dictionary.hero.departureAt} · <time dateTime={point.departureAt} className="font-semibold text-ivory">{clock(point.departureAt)}</time></p>
                    )}
                    <p className="break-words font-semibold">{index + 1}. {formatRouteAddress(name)}</p>
                    {address && <p className="break-words text-sm text-mist">{formatRouteAddress(address)}</p>}
                  </div>
                  {point.waitMinutes > 0 && <p className="mt-1 text-sm text-mist">{dictionary.pricing.waiting} · {formatDuration(point.waitMinutes, dictionary.locale)}</p>}
                  {beforeDeparture && <RouteDayDivider date={beforeDeparture} />}
                  {point.arrivalAt && point.departureAt && (
                    <p className="text-sm text-mist">{dictionary.hero.departureAt} · <time dateTime={point.departureAt} className="font-semibold text-ivory">{clock(point.departureAt)}</time></p>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
