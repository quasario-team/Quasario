import { api } from "./client";

// Phase 7: the events.
// Part 1 = PUBLIC: a visitor sees the accepted events without signing in.
// Part 2 = MY events: my ACTIVE profile (it must be verified) makes and changes its events.

// Keep only the filters the visitor chose (empty ones are not sent).
function chosenOnly(filters) {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== "" && value != null,
    ),
  );
}

// ---------- Part 1: public ----------

export async function searchEvents(filters) {
  // filters = { name, city_id, page } (all optional).
  const response = await api.get("/events", { params: chosenOnly(filters) });
  // { data: [cards], meta: { current_page, last_page, total, ... } }
  // card = { id, name, start_date, end_date, city: {id, name}, image, status,
  //          owner: { id, display_name, is_verified } }
  return { cards: response.data.data, meta: response.data.meta };
}

// Phase 26: the events on the map (the accepted ones inside the part of the map on the screen).
export async function getMapEvents(box, filters) {
  // box = { south, west, north, east }; filters = { city_id } (optional).
  const response = await api.get("/map/events", {
    params: { ...box, ...chosenOnly(filters) },
  });
  // { data: [pins], meta: { limit: 200, more: true/false } }
  // pin = the card fields + { latitude, longitude }
  return { pins: response.data.data, more: response.data.meta.more };
}

export async function getEvent(id) {
  const response = await api.get(`/events/${id}`);
  // the card fields + { description, latitude, longitude,
  //   posts: [{ id, image, images, text, created_at }], created_at, updated_at }
  return response.data.data;
}

// ---------- Part 2: my events ----------

// All my events (waiting, published, not accepted), the newest first: [cards].
export async function getMyEvents() {
  const response = await api.get("/me/events");
  return response.data.data;
}

// One of my events with all its posts (for the edit page).
export async function getMyEvent(id) {
  const response = await api.get(`/me/events/${id}`);
  return response.data.data;
}

// FormData = a "parcel" that can carry files, not only text.
// fields = { name, description, start_date, end_date, latitude, longitude }
// post = { files, text }: a new post with 1 to 10 pictures (no files when editing = no new post).
// cardFile = the picture of the event card (optional).
function eventParcel(fields, post, cardFile) {
  const parcel = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    parcel.append(name, value);
  }
  const [first, ...others] = post.files;
  if (first) parcel.append("post_image", first);
  for (const file of others) parcel.append("post_images[]", file);
  if (post.text) parcel.append("post_text", post.text);
  if (cardFile) parcel.append("card_image", cardFile);
  return parcel;
}

// A new event (it waits for an admin). Returns the saved event.
export async function createEvent(fields, post, cardFile) {
  const response = await api.post(
    "/me/events",
    eventParcel(fields, post, cardFile),
  );
  return response.data.data;
}

// Change my event (+ maybe a new post). It waits for an admin again.
// POST, not PATCH: PHP reads uploaded files only from a POST request.
export async function updateEvent(id, fields, post, cardFile) {
  const response = await api.post(
    `/me/events/${id}`,
    eventParcel(fields, post, cardFile),
  );
  return response.data.data;
}

// The page of my event, for the page builder (made on the first call). Returns its id.
export async function getEventPage(id) {
  const response = await api.post(`/me/events/${id}/page`);
  return response.data.data.page_id;
}

export async function deleteEvent(id) {
  await api.delete(`/me/events/${id}`);
}

// One post of my event (the last post cannot be deleted: lastPost).
export async function deletePost(postId) {
  await api.delete(`/me/posts/${postId}`);
}
