import { api } from "./client";

// Phase 4: sections ("Our team", "Contacts"), invitations and members.
// Laravel wraps each answer in { data: ... }, so we return response.data.data.

// ---- The owner: the sections of one of MY profiles ----
export async function getSections(profileId) {
  const response = await api.get(`/me/profiles/${profileId}/sections`);
  return response.data.data; // [{ id, name, type, phone, email, members, pending_invitations }]
}

export async function createSection(profileId, data) {
  // data = { name, type: "team" | "contacts", phone, email }
  const response = await api.post(`/me/profiles/${profileId}/sections`, data);
  return response.data.data;
}

export async function updateSection(profileId, sectionId, data) {
  const response = await api.patch(
    `/me/profiles/${profileId}/sections/${sectionId}`,
    data,
  );
  return response.data.data;
}

export async function deleteSection(profileId, sectionId) {
  await api.delete(`/me/profiles/${profileId}/sections/${sectionId}`);
}

// Find people to invite (at least 2 letters). Gives small profile cards.
export async function searchPeople(name) {
  const response = await api.get("/people", { params: { name } });
  return response.data.data;
}

export async function inviteToSection(profileId, sectionId, invitedProfileId) {
  const response = await api.post(
    `/me/profiles/${profileId}/sections/${sectionId}/invitations`,
    { profile_id: invitedProfileId },
  );
  return response.data.data; // { id, status, profile, created_at }
}

export async function cancelInvitation(profileId, sectionId, invitationId) {
  await api.delete(
    `/me/profiles/${profileId}/sections/${sectionId}/invitations/${invitationId}`,
  );
}

export async function removeMember(profileId, sectionId, memberProfileId) {
  await api.delete(
    `/me/profiles/${profileId}/sections/${sectionId}/members/${memberProfileId}`,
  );
}

// ---- My ACTIVE profile as the invited one or the member (used in R6) ----
export async function getMyInvitations() {
  const response = await api.get("/me/section-invitations");
  return response.data.data; // [{ id, section: { id, name, type }, from, created_at }]
}

export async function acceptInvitation(invitationId) {
  await api.post(`/me/section-invitations/${invitationId}/accept`);
}

export async function rejectInvitation(invitationId) {
  await api.post(`/me/section-invitations/${invitationId}/reject`);
}

export async function leaveSection(sectionId) {
  await api.post(`/me/sections/${sectionId}/leave`);
}
