type RouteTiming = {
  arrivalAt?: string | null;
  departureAt?: string | null;
};

export function routeDayDividers(points: RouteTiming[]) {
  let previousDay: string | undefined;
  return points.map(({ arrivalAt, departureAt }) => {
    const arrivalDay = arrivalAt?.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    const departureDay = departureAt?.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    const firstDay = arrivalDay ?? departureDay;
    const before = previousDay && firstDay && firstDay !== previousDay ? firstDay : undefined;
    const beforeDeparture = arrivalDay && departureDay && arrivalDay !== departureDay ? departureDay : undefined;
    previousDay = departureDay ?? arrivalDay ?? previousDay;
    return { before, beforeDeparture };
  });
}
