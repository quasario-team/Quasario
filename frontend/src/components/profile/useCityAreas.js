import { useEffect, useState } from "react";
import { getCityAreas } from "../../api/areas";

// The areas of the chosen city and whether they are still loading.
export function useCityAreasState(cityId) {
  const [loaded, setLoaded] = useState({ cityId: "", areas: [] });

  useEffect(() => {
    if (!cityId) return undefined;
    let current = true;
    getCityAreas(cityId)
      .then((areas) => current && setLoaded({ cityId, areas }))
      .catch(() => current && setLoaded({ cityId, areas: [] }));
    return () => {
      current = false;
    };
  }, [cityId]);

  // Areas of an older city are never shown.
  const ready = !cityId || loaded.cityId === cityId;
  return { areas: ready && cityId ? loaded.areas : [], loading: !ready };
}

// The areas of the chosen city ([] when no city is chosen or while they load).
export function useCityAreas(cityId) {
  return useCityAreasState(cityId).areas;
}
