import { LOCALE, t } from "../i18n/i18n";
// Short times for the chat (phase 11).

// Same day as today -> "14:05"; another day -> "3 Dec".
export function shortTime(value) {
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString(LOCALE, {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
}

// The line under the name in the list of conversations.
export function lastMessageText(lastMessage) {
  if (!lastMessage) return "";
  const text = lastMessage.body ?? t("📎 File");
  return lastMessage.from_me ? t("You: {0}", [text]) : text;
}
