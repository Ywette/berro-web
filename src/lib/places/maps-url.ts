import { isUnlocatedPause } from "@/lib/orders/stops";

export function cleanStoredMapsUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "www.google.com" || !url.pathname.startsWith("/maps/")) return null;

    const waypoints = url.searchParams.get("waypoints")?.split("|") ?? [];
    const ids = url.searchParams.get("waypoint_place_ids")?.split("|") ?? [];
    const matchingIds = ids.length === waypoints.length;
    const locations = waypoints.flatMap((label, index) => {
      const id = matchingIds ? ids[index] : undefined;
      return id || !isUnlocatedPause(label) ? [{ label, id }] : [];
    });
    if (locations.length === waypoints.length) return url.toString();

    url.searchParams.delete("waypoints");
    url.searchParams.delete("waypoint_place_ids");
    if (locations.length) {
      url.searchParams.set("waypoints", locations.map(({ label }) => label).join("|"));
      if (locations.every(({ id }) => id)) {
        url.searchParams.set("waypoint_place_ids", locations.map(({ id }) => id).join("|"));
      }
    }
    return url.toString();
  } catch {
    return null;
  }
}
