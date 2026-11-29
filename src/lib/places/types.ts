export type PlaceSuggestion = {
  /** `local:<catalog id>` or `google:<Google place id>` */
  id: string;
  label: string;
  secondary: string;
};

export type TightTurnaround = {
  latitude: number;
  longitude: number;
  distanceMeters: number;
};

export type TripRoute = {
  distanceKm: number | null;
  durationMinutes: number | null;
  legMinutes?: number[];
  partialLegMinutes?: (number | null)[];
  unconfirmedWaypoints?: ("pickup" | "dropoff" | number)[];
  tightTurnarounds?: TightTurnaround[];
  estimated: boolean;
  mapsUrl: string;
  embedUrl: string | null;
};
