import { api } from "./client";

// Phase 5: verified endorsements (features 31-32).
// Laravel wraps each answer in { data: ... }, so we return response.data.data.

// ---- Requests of my ACTIVE profile ----
// box = "incoming" (waiting for MY answer) or "sent" (the ones I asked for).
export async function getEndorsementRequests(box) {
  const response = await api.get("/me/endorsement-requests", {
    params: { box },
  });
  // [{ id, status, message, requester, endorser, images, endorsement, created_at }]
  return response.data.data;
}

export async function getEndorsementRequest(id) {
  const response = await api.get(`/me/endorsement-requests/${id}`);
  return response.data.data;
}

// Ask a profile to endorse my work: my message + 1 to 20 pictures from the device.
export async function createEndorsementRequest(endorserId, message, files) {
  // FormData = a "parcel" that can carry files, not only text.
  const form = new FormData();
  form.append("endorser_id", endorserId);
  form.append("message", message);
  files.forEach((file) => form.append("images[]", file));
  const response = await api.post("/me/endorsement-requests", form);
  return response.data.data;
}

// The endorser answers: stars (1-5) + a comment, or no.
export async function acceptEndorsementRequest(id, rating, comment) {
  await api.post(`/me/endorsement-requests/${id}/accept`, { rating, comment });
}

export async function rejectEndorsementRequest(id) {
  await api.post(`/me/endorsement-requests/${id}/reject`);
}

// The owner of the page removes an endorsement from it.
export async function deleteEndorsement(id) {
  await api.delete(`/me/endorsements/${id}`);
}
