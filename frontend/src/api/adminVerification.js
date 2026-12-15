import { api } from "./client";

// Phase 6: the admin checks the Trust Mark requests (features 51-52).
// Laravel wraps each answer in { data: ... }, so we return response.data.data.

// status = "pending" (oldest first), "accepted" or "rejected" (newest first).
// [{ id, status, created_at, reviewed_at, reviewer, profile, account }]
export async function getVerificationRequests(status) {
  const response = await api.get("/admin/verification-requests", {
    params: { status },
  });
  return response.data.data;
}

export async function getVerificationRequest(id) {
  const response = await api.get(`/admin/verification-requests/${id}`);
  return response.data.data;
}

// The ID photo is PRIVATE: a normal link cannot open it, because the browser
// would not send the token. So axios downloads it WITH the token as a "blob"
// (the raw file), and we make a short-lived local address for it.
// The page must free that address with URL.revokeObjectURL when it closes.
export async function getVerificationPhotoUrl(id) {
  const response = await api.get(`/admin/verification-requests/${id}/image`, {
    responseType: "blob",
  });
  return URL.createObjectURL(response.data);
}

export async function acceptVerificationRequest(id) {
  const response = await api.post(`/admin/verification-requests/${id}/accept`);
  return response.data.data;
}

export async function rejectVerificationRequest(id) {
  const response = await api.post(`/admin/verification-requests/${id}/reject`);
  return response.data.data;
}
