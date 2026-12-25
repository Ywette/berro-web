import { formatRouteAddress, splitRoutePlace } from "@/lib/orders/format-address";
import { formatDate } from "@/lib/content/format-date";
import { formatDuration } from "@/lib/quote";
import type { StaffOrder } from "@/types/dashboard";

export function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function formatEmailPlace(place: string) {
  const { name, address } = splitRoutePlace(place);
  return address ? `${formatRouteAddress(name)}\n${formatRouteAddress(address)}` : formatRouteAddress(name);
}

export function orderEmailRoutePoints(order: StaffOrder) {
  return [order.origin, ...(order.stops ?? []).map((stop) => stop.name),
    order.destination, order.returnTo].filter((place): place is string => Boolean(place && place !== "—"))
    .map(formatEmailPlace);
}

export function orderEmailSchedule(order: StaffOrder) {
  // Ready excursions show only the times that are known, and no waiting.
  const excursion = Boolean(order.excursionSlug);
  function time(label: string, value: string | null | undefined) {
    if (!value) return excursion ? "" : `${label}: nav norādīts`;
    return `${label}: ${formatDate(value)}${value.includes("T") ? ` ${value.slice(11, 16)}` : ""}`;
  }

  const points = [
    { name: order.origin, details: [time("Izbraukšana", order.departureAt || order.departureOn)] },
    ...(order.stops ?? []).map((stop) => ({
      name: stop.name,
      details: excursion ? [time("Ierašanās", stop.arrivalAt), time("Izbraukšana", stop.departureAt)]
        : stop.withoutLocation ? [`Gaidīšana: ${formatDuration(stop.waitMinutes, "lv")}`] : [
        time("Ierašanās", stop.arrivalAt),
        Boolean(stop.arrivalAt) === Boolean(stop.departureAt)
          ? `Gaidīšana: ${formatDuration(stop.waitMinutes, "lv")}` : "Gaidīšana: jāaprēķina",
        time("Izbraukšana", stop.departureAt),
      ],
    })),
    { name: order.destination, details: order.returnTo ? [] : [time("Galamērķa ierašanās", order.returnAt || order.returnOn)] },
  ];
  if (order.returnTo) points.push({
    name: order.returnTo, details: [time("Galamērķa ierašanās", order.returnAt || order.returnOn)],
  });
  return points.filter(({ name }) => name && name !== "—")
    .map(({ name, details }) => [formatEmailPlace(name), ...details.filter(Boolean)].join("\n"));
}

export function orderEmailRouteTimeline(routePoints: string[]) {
  return routePoints.map((point, index) => {
    const last = index === routePoints.length - 1;
    const first = index === 0;
    const marker = first
      ? '<span style="display:block;width:22px;height:22px;margin:0 auto;border-radius:50%;background:#8bcdae;color:#18382e;font-size:12px;line-height:22px;text-align:center">●</span>'
      : last
        ? '<span style="display:block;width:22px;height:22px;margin:0 auto;border-radius:50%;background:#922b48;color:#ffffff;font-size:14px;line-height:22px;text-align:center">&#9873;</span>'
        : '<span style="display:block;width:10px;height:10px;margin:0 auto;border:2px solid #bd9c68;border-radius:50%;font-size:0;line-height:0">&nbsp;</span>';
    const markerHeight = first || last ? 22 : 14;
    // The description spans both rows so the connector grows with addresses and stop times.
    const connector = last ? "" : `<tr>
      <td width="14" height="16" style="width:14px;border-right:2px solid #c7b7a2;padding:0;font-size:0;line-height:0">&nbsp;</td>
      <td width="14" style="width:14px;padding:0;font-size:0;line-height:0">&nbsp;</td>
    </tr>`;
    return `<tr><td colspan="2" width="30" height="${markerHeight}" align="center" valign="top" style="width:30px;padding:0;font-size:0;line-height:0">${marker}</td>
      <td${last ? "" : ' rowspan="2"'} valign="top" style="padding:0 8px 12px 7px;color:#242124;font-size:14px;line-height:1.4;overflow-wrap:anywhere">${escapeHtml(point).replaceAll("\n", "<br>")}</td></tr>${connector}`;
  }).join("");
}
