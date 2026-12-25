import { Resend } from "resend";
import { formatWaterPrice } from "@/lib/content/format-price";
import { escapeHtml, orderEmailSchedule, orderEmailRouteTimeline } from "@/lib/email/order-route";
import { dictionaries } from "@/lib/i18n/dictionary";
import { formatDuration } from "@/lib/quote";
import type { QuoteOrderInput } from "@/lib/orders/session-orders";
import { formatTripDuration, tripDurationDays } from "@/lib/orders/trip-duration";
import { mapsDirectionsUrl } from "@/lib/places/server";
import { cleanStoredMapsUrl } from "@/lib/places/maps-url";
import { isUnlocatedPause } from "@/lib/orders/stops";
import { turnaroundMapUrl } from "@/lib/places/turnarounds";
import { formatTravelTypeLabel } from "@/lib/quote-travel-types";
import type { StaffOrder } from "@/types/dashboard";

function appUrl() {
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const configured = process.env.APP_URL?.trim();
  const useProductionHost = process.env.VERCEL_ENV === "production" && productionHost &&
    (!configured || /^https?:\/\/localhost(?=[:/]|$)/i.test(configured));
  const raw = useProductionHost
    ? `https://${productionHost}`
    : configured || "http://localhost:3000";
  return raw.replace(/\/$/, "");
}

function ordersInbox() {
  return process.env.ORDERS_TO_EMAIL?.trim() || process.env.CONTACT_TO_EMAIL?.trim() || null;
}

export async function sendNewOrderEmail(order: StaffOrder, input?: QuoteOrderInput) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = ordersInbox();
  const from = process.env.CONTACT_FROM_EMAIL;

  if (!apiKey || !to || !from) {
    return {
      ok: false as const,
      error:
        "Order email is not configured. Add RESEND_API_KEY, CONTACT_FROM_EMAIL, and ORDERS_TO_EMAIL or CONTACT_TO_EMAIL.",
    };
  }

  const staffOrdersUrl = `${appUrl()}/staff/orders/${encodeURIComponent(order.id)}`;
  const travelType = formatTravelTypeLabel(
    order.travelType || (order.travelTypeDetail?.trim() ? "other" : null),
    order.travelTypeDetail,
    dictionaries.lv.quote.travelTypeOptions,
  );

  const excursion =
    input?.excursionTitle?.trim() ||
    (input?.excursionSlug?.trim() ? input.excursionSlug.trim() : null);

  const estimate = order.routeEstimate;
  const duration = estimate && formatDuration(estimate.durationMinutes, "lv");
  let mapsUrl = estimate ? cleanStoredMapsUrl(estimate.mapsUrl) : null;
  const destination = order.returnTo || order.destination;
  const stops = (order.stops ?? []).filter((stop) => !stop.withoutLocation && !isUnlocatedPause(stop.name))
    .map((stop) => ({ label: stop.name }));
  if (order.returnTo && order.destination !== "—") stops.push({ label: order.destination });
  if (!mapsUrl && order.origin && order.origin !== "—" && destination && destination !== "—" &&
      (order.origin !== destination || stops.length)) {
    mapsUrl = mapsDirectionsUrl({ label: order.origin }, { label: destination }, stops);
  }
  const mapsLabel = estimate
    ? `Google Maps · ${estimate.distanceKm} km${duration ? ` · ${duration}` : ""}`
    : mapsUrl ? "Atvērt maršrutu Google Maps" : null;

  const introduction = [
    `Jauns piedāvājuma pieprasījums ${order.reference}`,
    "",
    `Pieteikuma numurs: ${order.reference}`,
    input?.locale ? `Pieteikuma valoda: ${input.locale.toUpperCase()}` : null,
    excursion ? `Ekskursija: ${excursion}` : null,
    `Brauciena veids: ${travelType}`,
  ].filter((line) => line !== null);

  const staff = dictionaries.lv.staffDashboard;
  const days = order.tripDurationDays ?? tripDurationDays(order.departureOn, order.returnOn);
  const details = [
    mapsLabel,
    estimate && !(order.stops ?? []).some((stop) => stop.departureAt && !stop.arrivalAt)
      ? null : "Jāpārbauda maršruta aprēķins",
    days !== null ? `${staff.tripDuration}: ${formatTripDuration(days, "lv", staff.tripDurationDays, order.departureAt, order.returnAt)}` : null,
    `Pasažieri: ${order.passengerCount || "—"}`,
    "",
    `Vārds: ${order.requestorName || "—"}`,
    `Uzņēmums: ${order.requestorCompany || "—"}`,
    `E-pasts: ${order.requestorEmail || "—"}`,
    `Tālrunis: ${order.requestorPhone || "—"}`,
    order.waterRequested ? `${dictionaries.lv.hero.waterPriceLabel}: ${formatWaterPrice(order.passengerCount, "lv")}` : null,
    order.requestNotes ? `${dictionaries.lv.hero.requestNotes}: ${order.requestNotes}` : null,
    order.marketingConsent ? dictionaries.lv.hero.marketingConsentGiven : null,
    order.planDocument ? `Brauciena plāns: ${order.planDocument}` : null,
    order.planDescription ? `${dictionaries.lv.hero.planDescription}\n${order.planDescription}` : null,
  ].filter((line) => line !== null);

  const routePoints = orderEmailSchedule(order);
  const routeHtml = `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#f7f5f3;margin:12px 0">
  <tr><td style="padding:20px 16px">
    <p style="margin:0 0 12px;color:#777;font-size:13px;font-weight:bold">Maršruts</p>
    ${routePoints.length ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">${orderEmailRouteTimeline(routePoints)}</table>` : "—"}
  </td></tr></table>`;
  const routeText = `Maršruts\n${routePoints.join("\n\n") || "—"}`;
  const turnaroundLinks = (estimate?.tightTurnarounds ?? []).map((warning, index) => ({
    label: `${staff.viewTurnaround} ${index + 1} · ${warning.distanceMeters} m`,
    url: turnaroundMapUrl(warning),
  }));
  const turnaroundHtml = turnaroundLinks.length
    ? `<p><strong>${escapeHtml(staff.tightTurnaround)}</strong><br>${turnaroundLinks.map(({ label, url }) =>
      `<a href="${escapeHtml(url)}">${escapeHtml(label)}</a>`).join("<br>")}</p>`
    : "";
  const detailsHtml = details.map((line) => {
    if (mapsLabel && mapsUrl && line === mapsLabel) {
      return `<a href="${escapeHtml(mapsUrl)}">${escapeHtml(mapsLabel)}</a>`;
    }
    return line ? escapeHtml(line).replace(/\r?\n/g, "<br>") : "&nbsp;";
  }).join("<br>");
  const html = `<div lang="lv" style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#242124">${introduction.map((line) => line ? escapeHtml(line) : "&nbsp;").join("<br>")}${routeHtml}${turnaroundHtml}${detailsHtml}<p><a href="${escapeHtml(staffOrdersUrl)}">Atvērt pieteikumu</a></p></div>`;
  const text = [
    ...introduction, "", routeText, "",
    ...(turnaroundLinks.length ? [staff.tightTurnaround, ...turnaroundLinks.map(({ label, url }) => `${label}\n${url}`), ""] : []),
    ...details.map((line) => line === mapsLabel && mapsUrl ? `${line}\n${mapsUrl}` : line),
    "", `Atvērt pieteikumu: ${staffOrdersUrl}`,
  ].join("\n");

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    to,
    replyTo: order.requestorEmail || undefined,
    subject: `Berro Travel — jauns pieteikums ${order.reference}`,
    text,
    html,
  });

  if (error) {
    return { ok: false as const, error: error.message };
  }

  return { ok: true as const };
}
