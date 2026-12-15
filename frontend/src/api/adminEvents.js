import { api } from "./client";

// Phase 7: the admin checks the events before visitors see them (feature 39).
// Laravel wraps each answer in { data: ... }, so we return response.data.data.

// status = "pending" (oldest first), "accepted" or "rejected" (newest first).
// name = part of the event name (optional). Returns [cards] (no pages).
export async function getAdminEvents(status, name) {
  const params = { status };
  if (name) params.name = name;
  const response = await api.get("/admin/events", { params });
  return response.data.data;
}

// One event of any state, with all its posts.
export async function getAdminEvent(id) {
  const response = await api.get(`/admin/events/${id}`);
  return response.data.data;
}

export async function acceptEvent(id) {
  const response = await api.post(`/admin/events/${id}/accept`);
  return response.data.data;
}

export async function rejectEvent(id) {
  const response = await api.post(`/admin/events/${id}/reject`);
  return response.data.data;
}

// Delete any event (e.g. a published one that breaks the rules). The owner gets a notification.
export async function deleteAdminEvent(id) {
  await api.delete(`/admin/events/${id}`);
}
