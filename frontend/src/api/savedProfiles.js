import { api } from "./client";

// Phase 3: the favourites. They belong to the ACTIVE profile of the signed-in user.

export async function getSavedProfiles(page = 1) {
  const response = await api.get("/me/saved-profiles", { params: { page } });
  // The same shape as the search: { data: [cards], meta: { current_page, last_page, total, ... } }
  return { cards: response.data.data, meta: response.data.meta };
}

export async function getSaveState(profileId) {
  const response = await api.get(`/me/saved-profiles/${profileId}`);
  // { saved: true/false, own: true/false } (own = this profile is one of mine)
  return response.data.data;
}

export async function saveProfile(profileId) {
  await api.post(`/me/saved-profiles/${profileId}`);
}

export async function unsaveProfile(profileId) {
  await api.delete(`/me/saved-profiles/${profileId}`);
}
