import { api } from "./client";

// Phase 8: the ADMIN finds an account, bans or unbans it,
// and takes the Trust Mark from one profile.
// Laravel wraps each answer in { data: ... }, so we return response.data.data.

// filters = { q, status, page } (all optional; empty ones are not sent).
// status = "active" or "banned" ("" = all accounts).
export async function getAdminAccounts(filters) {
  const params = Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== "" && value != null,
    ),
  );
  const response = await api.get("/admin/accounts", { params });
  // { data: [accounts], meta: { current_page, last_page, total, ... } }
  // account = { id, username, email, phone, status, created_at, profiles_count }
  return { accounts: response.data.data, meta: response.data.meta };
}

// One account + profiles: [profile cards] (the same cards as the search).
export async function getAdminAccount(id) {
  const response = await api.get(`/admin/accounts/${id}`);
  return response.data.data;
}

// Ban: the account is signed out everywhere and cannot sign in. Returns the account.
export async function banAccount(id) {
  const response = await api.post(`/admin/accounts/${id}/ban`);
  return response.data.data;
}

export async function unbanAccount(id) {
  const response = await api.post(`/admin/accounts/${id}/unban`);
  return response.data.data;
}

// Take the Trust Mark from ONE profile. Returns the profile card (is_verified = false).
export async function revokeTrustMark(profileId) {
  const response = await api.post(
    `/admin/profiles/${profileId}/revoke-trust-mark`,
  );
  return response.data.data;
}
