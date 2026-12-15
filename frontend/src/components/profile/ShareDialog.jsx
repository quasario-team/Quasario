import { useEffect, useState } from "react";
import { getConversations, sendMessage } from "../../api/chat";
import { useAuth } from "../../auth/useAuth";
import { t } from "../../i18n/i18n";

// Share a page: copy its link, use the phone's share sheet, or send it in a chat of my active profile.
export function ShareDialog({ page, onClose }) {
  const { activeProfile } = useAuth();
  const link = `${window.location.origin}/pages/${page.id}`;
  const [chats, setChats] = useState(activeProfile ? null : []);
  const [sent, setSent] = useState([]);
  const [sending, setSending] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!activeProfile) return undefined;
    let current = true;
    getConversations(1)
      .then((answer) => current && setChats(answer.items.filter((item) => item.other)))
      .catch(() => current && setChats([]));
    return () => {
      current = false;
    };
  }, [activeProfile]);

  useEffect(() => {
    const close = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(t("Could not copy the link."));
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title: page.title, url: link });
    } catch {
      // The person closed the share sheet: nothing to do.
    }
  }

  async function send(chat) {
    setSending(chat.id);
    setError("");
    try {
      await sendMessage(chat.id, { body: `${page.title}\n${link}` });
      setSent((list) => [...list, chat.id]);
    } catch {
      setError(t("The message was not sent. Try again."));
    }
    setSending(null);
  }

  return (
    <div className="frm-overlay" role="dialog" aria-modal="true" aria-label={t("Share")} onClick={onClose}>
      <div className="frm-box shr-box" onClick={(event) => event.stopPropagation()}>
        <h2 className="frm-title">{t("Share this page")}</h2>

        <div className="shr-link">
          <input className="input" readOnly value={link} dir="ltr" onFocus={(event) => event.target.select()} />
          <button type="button" className="btn btn-primary" onClick={copy}>
            {copied ? t("Copied") : t("Copy link")}
          </button>
        </div>
        {typeof navigator.share === "function" && (
          <button type="button" className="btn btn-outline shr-native" onClick={nativeShare}>
            {t("Share with another app")}
          </button>
        )}

        <h3 className="shr-sub">{t("Send in a chat")}</h3>
        {!activeProfile && <p className="field-hint">{t("Sign in with a profile to send it in a chat.")}</p>}
        {activeProfile && chats === null && <p className="field-hint">{t("Loading...")}</p>}
        {activeProfile && chats?.length === 0 && <p className="field-hint">{t("No conversations yet")}</p>}
        {chats?.length > 0 && (
          <ul className="shr-list">
            {chats.map((chat) => (
              <li key={chat.id} className="shr-row">
                <span className="shr-avatar" aria-hidden="true">
                  {chat.other.display_image ? (
                    <img src={chat.other.display_image} alt="" />
                  ) : (
                    chat.other.display_name.charAt(0).toUpperCase()
                  )}
                </span>
                <span className="shr-name" dir="auto">
                  {chat.other.display_name}
                </span>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={sending === chat.id || sent.includes(chat.id)}
                  onClick={() => send(chat)}
                >
                  {sent.includes(chat.id) ? t("Sent") : sending === chat.id ? t("Sending...") : t("Send")}
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && <p className="alert alert-error">{error}</p>}

        <div className="frm-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            {t("Close")}
          </button>
        </div>
      </div>
    </div>
  );
}
