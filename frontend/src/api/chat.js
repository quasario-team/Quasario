import { api } from "./client";

// Phase 11: the chat of my ACTIVE profile. Laravel wraps each answer in { data: ... }.

// My conversations, the newest first: { items: [conversation], meta: { current_page, last_page, total } }
// conversation = { id, other: profile card, last_message: { body, has_attachment, from_me, created_at } | null,
//                  unread_count, last_message_at, is_pinned }
// meta also has pinned_count and pin_limit (5).
export async function getConversations(page = 1) {
  const response = await api.get("/me/conversations", { params: { page } });
  return { items: response.data.data, meta: response.data.meta };
}

// Pin a conversation at the top of my list (max 5; the assistant does not count).
// Returns { conversation_id, is_pinned, pinned_count, pin_limit }.
export async function pinConversation(id) {
  const response = await api.put(`/me/conversations/${id}/pin`);
  return response.data.data;
}

// Unpin it. Same answer as pinConversation.
export async function unpinConversation(id) {
  const response = await api.delete(`/me/conversations/${id}/pin`);
  return response.data.data;
}

// Open (or find) the conversation with this profile. Returns the conversation (we need its id).
export async function openConversation(profileId) {
  const response = await api.post("/me/conversations", {
    profile_id: profileId,
  });
  return response.data.data;
}

// One conversation (the top of the chat page: who I talk to).
export async function getConversation(id) {
  const response = await api.get(`/me/conversations/${id}`);
  return response.data.data;
}

// The messages, oldest first: { messages: [...], hasOlder }
// options: {} = the newest 30, { before: id } = older ones, { after: id } = the new ones.
export async function getMessages(conversationId, options = {}) {
  const response = await api.get(
    `/me/conversations/${conversationId}/messages`,
    {
      params: options,
    },
  );
  return { messages: response.data.data, hasOlder: response.data.has_older };
}

// Send a text, a file, or both. FormData = the "multipart" form that can carry a file.
export async function sendMessage(conversationId, { body, file }) {
  const form = new FormData();
  if (body) form.append("body", body);
  if (file) form.append("attachment", file);
  const response = await api.post(
    `/me/conversations/${conversationId}/messages`,
    form,
  );
  return response.data.data;
}

// A file of a message. It is private, so it comes with the token, as a "blob" (the bytes of the file).
// url = message.attachment.url, e.g. "/me/messages/15/attachment".
export async function getAttachment(url) {
  const response = await api.get(url, { responseType: "blob" });
  return response.data;
}
