import { formatDate } from "@/lib/content/format-date";
import Link from "next/link";
import type { Dictionary } from "@/lib/i18n/dictionary";
import type { StaffOrder } from "@/types/dashboard";

export function CrmHandoff({ order, dictionary }: { order: StaffOrder | null; dictionary: Dictionary }) {
  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16 text-center">
        <h1 className="font-serif text-3xl tracking-wide text-ivory sm:text-4xl">
          {dictionary.quote.incompleteTitle}
        </h1>
        <p className="mt-3 text-sm text-mist">{dictionary.quote.incompleteBody}</p>
        <Link href="/#book" className="order-button mt-8">{dictionary.quote.backToQuote}</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-14 sm:py-16">
      <h1 className="mt-2 font-serif text-4xl tracking-wide text-ivory sm:text-5xl">
        {dictionary.crmDemo.successTitle}
      </h1>

      <article className="mt-8 rounded-2xl border border-line bg-card p-5 sm:p-6">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-mist">{dictionary.staffDashboard.orderId}</dt>
            <dd className="mt-1 font-medium text-ivory">{order.reference}</dd>
          </div>
          <div>
            <dt className="text-mist">{dictionary.staffDashboard.state}</dt>
            <dd className="mt-1">
              <span className="inline-flex rounded-full bg-white/8 px-2.5 py-1 text-xs text-ivory/80">
                {dictionary.staffDashboard.orderStates[order.status]}
              </span>
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-mist">{dictionary.staffDashboard.route}</dt>
            <dd className="mt-1 text-ivory">
              {order.origin} → {order.destination}
              {order.returnTo ? ` → ${order.returnTo}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-mist">{dictionary.quote.departure}</dt>
            <dd className="mt-1 text-ivory">{formatDate(order.departureOn)}</dd>
          </div>
          <div>
            <dt className="text-mist">{dictionary.quote.return}</dt>
            <dd className="mt-1 text-ivory">{formatDate(order.returnOn)}</dd>
          </div>
          <div>
            <dt className="text-mist">{dictionary.staffDashboard.passengers}</dt>
            <dd className="mt-1 text-ivory">{order.passengerCount}</dd>
          </div>
          {order.planDocument ? (
            <div className="sm:col-span-2">
              <dt className="text-mist">{dictionary.pricing.planDocument}</dt>
              <dd className="mt-1 text-ivory">{order.planDocument}</dd>
            </div>
          ) : null}
          {order.stops && order.stops.length > 0 ? (
            <div className="sm:col-span-2">
              <dt className="text-mist">{dictionary.quote.stopsTitle}</dt>
              <dd className="mt-1 text-ivory">
                {order.stops
                  .map((stop) => `${stop.name} (${stop.waitMinutes} ${dictionary.quote.minutesShort})`)
                  .join(" · ")}
              </dd>
            </div>
          ) : null}
          {order.waitingMinutes ? (
            <div>
              <dt className="text-mist">{dictionary.quote.waitingTotal}</dt>
              <dd className="mt-1 text-ivory">
                {order.waitingMinutes} {dictionary.quote.minutesShort}
              </dd>
            </div>
          ) : null}
        </dl>
      </article>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/contact"
          className="order-button"
        >
          {dictionary.crmDemo.continueContact}
        </Link>
        <Link
          href="/staff/orders"
          className="rounded-full border border-white/25 px-5 py-2.5 text-sm text-ivory hover:border-white/60"
        >
          {dictionary.crmDemo.openOrders}
        </Link>
      </div>
    </div>
  );
}
