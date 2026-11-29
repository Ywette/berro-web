import type { Locale } from "@/lib/i18n/dictionary";
import { splitRoutePlace } from "@/lib/orders/format-address";
import { isUnlocatedPause } from "@/lib/orders/stops";
import { findTightTurnarounds, type RouteStep } from "./turnarounds";
import { countryName, findCatalogPlace, placeName, searchCatalog } from "./catalog";
import type { PlaceSuggestion, TripRoute } from "./types";

const googleKey = () => process.env.GOOGLE_MAPS_API_KEY;
const embedKey = () => process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY;

const rigaBias = {
  circle: { center: { latitude: 56.9496, longitude: 24.1052 }, radius: 50000 },
};

// Straight-line distance times a typical road detour, used only until Google Routes is connected.
const roadFactor = 1.25;

type Endpoint = { place?: string; label?: string };

type GoogleAutocomplete = {
  suggestions?: {
    placePrediction?: {
      placeId: string;
      text?: { text: string };
      structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } };
    };
  }[];
};

type GoogleRoutes = {
  routes?: { distanceMeters?: number; duration?: string; legs?: { duration?: string; steps?: RouteStep[] }[] }[];
};

function routeDurationSeconds(value: string | undefined) {
  return value && /^\d+(?:\.\d+)?s$/.test(value) ? Number(value.slice(0, -1)) : NaN;
}

async function googlePlaceSuggestions(query: string, locale: Locale, key: string): Promise<PlaceSuggestion[] | null> {
  if (query.trim().length >= 2) {
    const response = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      signal: AbortSignal.timeout(4500),
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
      body: JSON.stringify({ input: query, languageCode: locale, locationBias: rigaBias }),
    }).catch(() => null);
    if (response?.ok) {
      const data = await response.json().catch(() => null) as GoogleAutocomplete | null;
      if (!data) return null;
      return (data.suggestions ?? []).flatMap(({ placePrediction: p }) =>
        p
          ? [
              {
                id: `google:${p.placeId}`,
                label: p.structuredFormat?.mainText?.text ?? p.text?.text ?? "",
                secondary: p.structuredFormat?.secondaryText?.text ?? "",
              },
            ]
          : [],
      );
    }
  }
  return null;
}

function catalogSuggestions(query: string, locale: Locale): PlaceSuggestion[] {
  return searchCatalog(query, locale).map((place) => ({
    id: `local:${place.id}`,
    label: placeName(place, locale),
    secondary: countryName(place, locale),
  }));
}

export async function searchPlaces(query: string, locale: Locale): Promise<PlaceSuggestion[]> {
  const key = googleKey();
  return (key ? await googlePlaceSuggestions(query, locale, key) : null) ?? catalogSuggestions(query, locale);
}

function parsePlace(id: string | undefined) {
  const match = id?.match(/^(local|google):([A-Za-z0-9_.:-]{1,300})$/);
  if (!match) return null;
  return { source: match[1] as "local" | "google", value: match[2] };
}

type Waypoint =
  | { placeId: string }
  | { location: { latLng: { latitude: number; longitude: number } } }
  | { address: string };

function routingAddress(label: string) {
  return splitRoutePlace(label).address ?? label;
}

function waypoint({ place, label }: Endpoint): Waypoint | null {
  const parsed = parsePlace(place);
  if (parsed?.source === "google") return { placeId: parsed.value };
  const local = parsed ? findCatalogPlace(parsed.value) : null;
  if (local) return { location: { latLng: { latitude: local.lat, longitude: local.lng } } };
  return label ? { address: routingAddress(label) } : null;
}

function mapsQuery({ place, label }: Endpoint) {
  const parsed = parsePlace(place);
  const local = parsed?.source === "local" ? findCatalogPlace(parsed.value) : null;
  const text = local ? `${local.name.en}, ${countryName(local, "en")}` : routingAddress(label ?? "");
  return { text, placeId: parsed?.source === "google" ? parsed.value : null };
}

export function mapsDirectionsUrl(from: Endpoint, to: Endpoint, stops: Endpoint[]) {
  const origin = mapsQuery(from);
  const destination = mapsQuery(to);

  const link = new URLSearchParams({
    api: "1",
    origin: origin.text,
    destination: destination.text,
    travelmode: "driving",
  });
  if (origin.placeId) link.set("origin_place_id", origin.placeId);
  if (destination.placeId) link.set("destination_place_id", destination.placeId);

  const via = stops.filter((stop) => stop.place || !isUnlocatedPause(stop.label ?? "")).map(mapsQuery);
  if (via.length) {
    link.set("waypoints", via.map((point) => point.text).join("|"));
    if (via.every((point) => point.placeId)) {
      link.set("waypoint_place_ids", via.map((point) => point.placeId).join("|"));
    }
  }
  return `https://www.google.com/maps/dir/?${link.toString()}`;
}

function mapsLinks(from: Endpoint, to: Endpoint, stops: Endpoint[]) {
  const origin = mapsQuery(from);
  const destination = mapsQuery(to);
  const via = stops.map(mapsQuery);
  const key = embedKey();
  const embed = key
    ? new URLSearchParams({
        key,
        origin: origin.placeId ? `place_id:${origin.placeId}` : origin.text,
        destination: destination.placeId ? `place_id:${destination.placeId}` : destination.text,
        mode: "driving",
      })
    : null;

  if (embed && via.length) embed.set("waypoints", via.map((p) => p.placeId ? `place_id:${p.placeId}` : p.text).join("|"));
  return {
    mapsUrl: mapsDirectionsUrl(from, to, stops),
    embedUrl: embed ? `https://www.google.com/maps/embed/v1/directions?${embed.toString()}` : null,
  };
}

function straightLineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

async function googleRoute(key: string, origin: Waypoint, destination: Waypoint, intermediates: Waypoint[], locale: Locale) {
  const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    signal: AbortSignal.timeout(4500),
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.legs.duration,routes.legs.steps.distanceMeters,routes.legs.steps.navigationInstruction.maneuver,routes.legs.steps.polyline",
    },
    body: JSON.stringify({
      origin, destination, intermediates, travelMode: "DRIVE", languageCode: locale,
      polylineQuality: "HIGH_QUALITY", polylineEncoding: "GEO_JSON_LINESTRING",
    }),
  }).catch(() => null);
  if (response?.ok) {
    const data = await response.json().catch(() => null) as GoogleRoutes | null;
    const route = data?.routes?.[0];
    if (route && typeof route.distanceMeters === "number") {
      const legs = route.legs?.map((leg) => routeDurationSeconds(leg.duration));
      const legSeconds = legs?.length === intermediates.length + 1 && legs.every(Number.isFinite) ? legs : undefined;
      const seconds = legSeconds
        ? legSeconds.reduce((total, leg) => total + leg, 0)
        : routeDurationSeconds(route.duration);
      return {
        distanceKm: Math.round(route.distanceMeters / 1000),
        durationMinutes: Number.isFinite(seconds) ? Math.ceil(seconds / 60) : null,
        tightTurnarounds: route.legs?.flatMap((leg) => findTightTurnarounds(leg.steps ?? [])),
        legMinutes: legSeconds?.map((leg) => Math.ceil(leg / 60)) ??
          (intermediates.length === 0 && Number.isFinite(seconds) ? [Math.ceil(seconds / 60)] : undefined),
        partialLegMinutes: !legSeconds && legs?.length === intermediates.length + 1
          ? legs.map((leg) => Number.isFinite(leg) ? Math.ceil(leg / 60) : null) : undefined,
        estimated: false,
      };
    }
  }
  return null;
}

function normalizeAddress(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

async function resolveAddress(endpoint: Endpoint, locale: Locale, key: string) {
  const label = routingAddress(endpoint.label?.trim() ?? "");
  if (!label || parsePlace(endpoint.place)) return { endpoint, unconfirmed: false };

  const address = normalizeAddress(label);
  const googleSuggestions = await googlePlaceSuggestions(label, locale, key);
  const suggestions = googleSuggestions ?? catalogSuggestions(label, locale);
  const matches = suggestions.filter((suggestion) => {
    const name = normalizeAddress(suggestion.label);
    const fullAddress = normalizeAddress(`${suggestion.label} ${suggestion.secondary}`);
    return address === name || fullAddress === address || fullAddress.startsWith(`${address} `);
  });
  return matches.length === 1
    ? { endpoint: { ...endpoint, place: matches[0].id }, unconfirmed: false }
    : { endpoint, unconfirmed: googleSuggestions !== null };
}

export async function computeRoute(from: Endpoint, to: Endpoint, locale: Locale, requestedStops: Endpoint[] = []): Promise<TripRoute | null> {
  const stops = requestedStops.filter((stop) => stop.place || !isUnlocatedPause(stop.label ?? ""));
  const origin = waypoint(from);
  const destination = waypoint(to);
  const intermediates = stops.map(waypoint).filter((point) => point !== null);
  if (!origin || !destination || stops.length > 25 || intermediates.length !== stops.length) return null;

  const links = mapsLinks(from, to, stops);
  const key = googleKey();
  const unconfirmedWaypoints: NonNullable<TripRoute["unconfirmedWaypoints"]> = [];
  if (key) {
    const route = await googleRoute(key, origin, destination, intermediates, locale);
    if (route) return { ...route, ...links };

    const points = [from, to, ...stops];
    const lookups = new Map<string, ReturnType<typeof resolveAddress>>();
    const resolved = await Promise.all(points.map((point) => {
      if (parsePlace(point.place) || !point.label) return { endpoint: point, unconfirmed: false };
      const lookup = lookups.get(point.label) ?? resolveAddress(point, locale, key);
      lookups.set(point.label, lookup);
      return lookup;
    }));
    const [resolvedFrom, resolvedTo, ...resolvedStops] = resolved.map(({ endpoint }) => endpoint);
    resolved.forEach(({ unconfirmed }, index) => {
      if (unconfirmed) unconfirmedWaypoints.push(index === 0 ? "pickup" : index === 1 ? "dropoff" : index - 2);
    });
    const resolvedIntermediates = resolvedStops.map((point, index) => waypoint(point) ?? intermediates[index]);
    if (resolvedFrom.place !== from.place || resolvedTo.place !== to.place ||
        resolvedStops.some((point, index) => point.place !== stops[index].place)) {
      const resolvedRoute = await googleRoute(
        key, waypoint(resolvedFrom) ?? origin, waypoint(resolvedTo) ?? destination, resolvedIntermediates, locale,
      );
      if (resolvedRoute) return { ...resolvedRoute, ...mapsLinks(resolvedFrom, resolvedTo, resolvedStops) };
    }
  }

  if (!stops.length && "location" in origin && "location" in destination) {
    const a = origin.location.latLng;
    const b = destination.location.latLng;
    const km = straightLineKm({ lat: a.latitude, lng: a.longitude }, { lat: b.latitude, lng: b.longitude });
    return { distanceKm: Math.round(km * roadFactor), durationMinutes: null, estimated: true, ...links };
  }

  return { distanceKm: null, durationMinutes: null, estimated: false, unconfirmedWaypoints, ...links };
}
