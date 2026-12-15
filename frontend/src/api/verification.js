import { api } from "./client";

// Phase 6: the Trust Mark (verified badge) of my ACTIVE profile (feature 33).
// Laravel wraps each answer in { data: ... }, so we return response.data.data.

// { is_verified, verified_at, latest_request: { id, status, created_at, reviewed_at } or null }
export async function getMyVerification() {
  const response = await api.get("/me/verification");
  return response.data.data;
}

// Send the photo of my ID card (JPG or PNG, 20 MB at most). Returns the new state.
export async function sendVerificationRequest(file) {
  // FormData = a "parcel" that can carry a file, not only text.
  const form = new FormData();
  form.append("id_image", file);
  const response = await api.post("/me/verification", form);
  return response.data.data;
}