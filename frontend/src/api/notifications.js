import { api } from "./client";

// Phase 4: my notifications (of the active profile + the ones for the whole account).

export async function getNotifications(page = 1) {
  const response = await api.get("/me/notifications", { params: { page } });
  // { data: [notifications], meta: { current_page, last_page, total, unread_count } }
  return { notifications: response.data.data, meta: response.data.meta };
}

export async function markNotificationsRead(ids) {
  // ids = [4, 7] marks those; no ids marks all of them.
  await api.post("/me/notifications/read", ids ? { ids } : {});
}
