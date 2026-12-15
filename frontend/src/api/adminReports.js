import { api } from "./client";

// Phase 9: the ADMIN reads the reports, then deletes the bad content or dismisses the report.
// Laravel wraps each answer in { data: ... }, so we return response.data.data.

// filters = { status, page }. status = "pending" (oldest first) or "dismissed" (newest first).
export async function getAdminReports(filters) {
  const params = Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== "" && value != null,
    ),
  );
  const response = await api.get("/admin/reports", { params });
  // { data: [reports], meta: { current_page, last_page, total, ... } }
  // report = { id, target_type, reason, status, created_at, handled_at,
  //            reporter: { id, username }, target, owner: { profile_id, display_name, account_id } }
  // target = a profile card | an event card | { id, image, text, event: event card } (a post)
  return { reports: response.data.data, meta: response.data.meta };
}

export async function getAdminReport(id) {
  const response = await api.get(`/admin/reports/${id}`);
  return response.data.data;
}

// Nothing wrong: the report is closed and the reporter gets a notification. Returns the report.
export async function dismissReport(id) {
  const response = await api.post(`/admin/reports/${id}/dismiss`);
  return response.data.data;
}

// The content breaks the rules: delete it (the report goes with it).
export async function deleteReportedContent(id) {
  await api.delete(`/admin/reports/${id}/content`);
}
