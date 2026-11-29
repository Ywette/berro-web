import type { TightTurnaround } from "./types";

type Coordinate = [longitude: number, latitude: number];

export type RouteStep = {
  distanceMeters?: number;
  navigationInstruction?: { maneuver?: string };
  polyline?: { geoJsonLinestring?: { coordinates?: Coordinate[] } };
};

function heading(points: Coordinate[], atEnd = false) {
  const anchor = points[atEnd ? points.length - 1 : 0];
  if (!anchor) return undefined;
  const direction = atEnd ? -1 : 1;
  const longitudeScale = Math.cos(anchor[1] * Math.PI / 180);
  for (let index = (atEnd ? points.length - 1 : 0) + direction;
    index >= 0 && index < points.length; index += direction) {
    const east = (points[index][0] - anchor[0]) * longitudeScale * direction;
    const north = (points[index][1] - anchor[1]) * direction;
    if (Math.hypot(east, north) * 111_000 >= 3) return Math.atan2(east, north) * 180 / Math.PI;
  }
  return undefined;
}

function headingChange(from: number, to: number) {
  return ((to - from + 540) % 360) - 180;
}

export function findTightTurnarounds(steps: RouteStep[]): TightTurnaround[] {
  const warnings: TightTurnaround[] = [];
  let previousHeading: number | undefined;
  let firstTurn: { angle: number; distance: number; incoming: number } | undefined;
  for (const step of steps) {
    const points = step.polyline?.geoJsonLinestring?.coordinates ?? [];
    const outgoing = heading(points);
    const maneuver = step.navigationInstruction?.maneuver;
    if (/^TURN_(?:SHARP_)?(?:LEFT|RIGHT)$/.test(maneuver ?? "") &&
        previousHeading !== undefined && outgoing !== undefined) {
      const angle = headingChange(previousHeading, outgoing);
      if (Math.abs(angle) >= 60 && Math.abs(angle) <= 120 &&
          (angle < 0) === maneuver?.endsWith("LEFT")) {
        const combined = Math.abs((firstTurn?.angle ?? 0) + angle);
        if (firstTurn && Math.sign(firstTurn.angle) === Math.sign(angle) &&
            firstTurn.distance <= 50 && combined >= 160 && combined <= 200 &&
            Math.abs(headingChange(firstTurn.incoming, outgoing)) >= 160) {
          const [longitude, latitude] = points[0];
          warnings.push({ latitude, longitude, distanceMeters: firstTurn.distance });
        }
        firstTurn = { angle, distance: 0, incoming: previousHeading };
      } else {
        firstTurn = undefined;
      }
    } else if (maneuver !== "STRAIGHT" && maneuver !== "NAME_CHANGE") {
      firstTurn = undefined;
    }
    if (firstTurn) {
      firstTurn.distance += step.distanceMeters ?? Infinity;
      if (firstTurn.distance > 50) firstTurn = undefined;
    }
    previousHeading = heading(points, true);
  }
  return warnings;
}

export function turnaroundMapUrl({ latitude, longitude }: TightTurnaround) {
  const query = new URLSearchParams({ api: "1", query: `${latitude},${longitude}` });
  return `https://www.google.com/maps/search/?${query.toString()}`;
}
