import { api } from "./client";

// Phase 3: what a visitor can see. These calls work without signing in.

export async function getPublicProfile(id) {
  const response = await api.get(`/profiles/${id}`);
  // { id, display_name, job_title, city, profile_image, cover_image, bio, study, experience,
  //   is_verified, social_links: [], gallery: [], location: {} or null }
  return response.data.data;
}

export async function searchProfiles(filters) {
  // filters = { q, city_id, job_category_id, job_title_id, page } (all optional).
  // Empty values are not sent, so Laravel sees only the filters the visitor chose.
  const params = Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== "" && value != null,
    ),
  );
  const response = await api.get("/profiles", { params });
  // { data: [cards], meta: { current_page, last_page, total, ... } }
  return { cards: response.data.data, meta: response.data.meta };
}

export async function getMapProfiles(box, filters) {
  // box = { south, west, north, east }: the part of the map on the screen.
  // filters = { q, city_id, job_category_id, job_title_id } (all optional, empty ones are not sent).
  const chosen = Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== "" && value != null,
    ),
  );
  const response = await api.get("/map/profiles", {
    params: { ...box, ...chosen },
  });
  // { data: [pins], meta: { limit: 200, more: true/false } }
  return { pins: response.data.data, more: response.data.meta.more };
}
