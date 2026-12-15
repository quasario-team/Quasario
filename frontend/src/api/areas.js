import { api } from "./client";
import { t } from "../i18n/i18n";
import { tn } from "../i18n/names";

// The areas (neighbourhoods) of one city: [{ id, name }]. No login needed.
export async function getCityAreas(cityId) {
  const response = await api.get(`/cities/${cityId}/areas`);
  return response.data.data
    .map((area) => ({ ...area, name: tn(area.name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// "Damascus, Mazzeh" (city first, then the area) when the profile chose an area, else only the city.
// In Arabic the same order reads right to left: "دمشق، المزة" (the city on the right).
export function placeName(item) {
  if (!item?.city) return "";
  return item.area
    ? t("{0}, {1}", [item.city.name, item.area.name])
    : item.city.name;
}
