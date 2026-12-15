import { useState } from "react";
import { FaComment } from "react-icons/fa6";
import { useNavigate } from "react-router-dom";
import { openConversation } from "../../api/chat";
import { readApiError } from "../../api/client";
import { useAuth } from "../../auth/useAuth";
import { t } from "../../i18n/i18n";

// The "Message" button on the page of a provider (phase 11).
// - A visitor: it sends him to Sign in first.
// - An admin, or my own ACTIVE profile: no button.
// - Click: Laravel opens (or finds) the conversation, then the chat page opens.
// onError(code) shows a problem on the page (e.g. cannotMessageOwnProfile).
export function MessageButton({ profileId, onError }) {
  const { status, user, activeProfile } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (status === "loading" || user?.role === "admin") return null;
  if (activeProfile && activeProfile.id === profileId) return null;

  async function handleClick() {
    if (status === "guest") {
      navigate("/sign-in", {
        state: { notice: t("Sign in to send a message.") },
      });
      return;
    }
    setBusy(true);
    onError("");
    try {
      const conversation = await openConversation(profileId);
      navigate(`/messages/${conversation.id}`);
    } catch (apiError) {
      onError(readApiError(apiError).code);
      setBusy(false);
    }
  }

  return (
    <button
      className="btn btn-primary btn-block message-button"
      type="button"
      onClick={handleClick}
      disabled={busy}
    >
      <FaComment aria-hidden="true" /> {busy ? t("Opening...") : t("Message")}
    </button>
  );
}
