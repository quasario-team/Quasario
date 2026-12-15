import { createElement, useCallback, useEffect, useState } from "react";
import { AssistantIcon } from "../../components/layout/AssistantIcon";
import {
  FaCircleCheck,
  FaRegComments,
  FaThumbtack,
} from "react-icons/fa6";
import { NavLink, useNavigate } from "react-router-dom";
import { getAssistantHistory } from "../../api/assistant";
import {
  getConversations,
  pinConversation,
  unpinConversation,
} from "../../api/chat";
import { BottomNav } from "../../components/layout/BottomNav";
import { readApiError } from "../../api/client";
import { useAuth } from "../../auth/useAuth";
import { lastMessageText, shortTime } from "../../lib/chatTimes";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", {
    src: url,
    alt,
    loading: "lazy",
    decoding: "async",
  });
}

// One line of the list: photo, name, the last message, the time, and how many are not read.
// Next to it: the pin button (pinned conversations stay at the top, max 5).
function ConversationRow({ conversation, busy, onTogglePin }) {
  const { other, last_message: last, unread_count: unread } = conversation;
  const pinned = Boolean(conversation.is_pinned);
  const pinLabel = pinned ? t("Unpin conversation") : t("Pin conversation");

  return (
    <div className={`chat-item${pinned ? " chat-item-pinned" : ""}`}>
      <NavLink
        className={`chat-row${unread > 0 ? " chat-row-unread" : ""}`}
        to={`/messages/${conversation.id}`}
      >
        <div className="result-avatar">
          {other.profile_image ? (
            <Photo url={other.profile_image} alt="" />
          ) : (
            other.display_name.charAt(0).toUpperCase()
          )}
        </div>
        <div className="chat-row-text">
          <p className="chat-row-name">
            <span dir="auto">{other.display_name}</span>
            {other.is_verified && (
              <FaCircleCheck className="verified-badge" title={t("Verified")} />
            )}
          </p>
          <p className="chat-row-last" dir="auto">
            {lastMessageText(last)}
          </p>
        </div>
        <div className="chat-row-side">
          <span className="chat-row-time">
            {pinned && (
              <FaThumbtack className="chat-pin-mark" title={t("Pinned")} />
            )}
            {conversation.last_message_at &&
              shortTime(conversation.last_message_at)}
          </span>
          {unread > 0 && (
            <span className="chat-unread">{unread > 99 ? "99+" : unread}</span>
          )}
        </div>
      </NavLink>
      <button
        className={`chat-pin-button${pinned ? " is-pinned" : ""}`}
        type="button"
        aria-pressed={pinned}
        aria-label={`${pinLabel}: ${other.display_name}`}
        title={pinLabel}
        disabled={busy}
        onClick={() => onTogglePin(conversation)}
      >
        <FaThumbtack aria-hidden="true" />
      </button>
    </div>
  );
}

// The AI assistant: always the first line, it cannot be moved or deleted.
// It shows the last answer of the saved conversation, or a short hint.
function AssistantRow({ profileId }) {
  const [last, setLast] = useState({ profileId: null, item: null });

  useEffect(() => {
    if (!profileId) return;
    let alive = true;
    getAssistantHistory()
      .then((items) => {
        if (alive)
          setLast({ profileId, item: items[items.length - 1] ?? null });
      })
      .catch(() => {
        if (alive) setLast({ profileId, item: null });
      });
    return () => {
      alive = false;
    };
  }, [profileId]);

  const item = last.profileId === profileId ? last.item : null;

  return (
    <NavLink className="chat-row chat-row-assistant" to="/assistant">
      <div className="result-avatar assistant-avatar" aria-hidden="true">
        <AssistantIcon />
      </div>
      <div className="chat-row-text">
        <p className="chat-row-name">
          <span>{t("Assistant")}</span>
          <span className="assistant-tag">AI</span>
          <span className="assistant-kind">{t("Your personal assistant")}</span>
        </p>
        <p className="chat-row-last" dir="auto">
          {item
            ? item.reply
            : t("Describe your problem and I will find the right provider.")}
        </p>
      </div>
      <div className="chat-row-side">
        <span className="chat-row-time">
          {item?.created_at && shortTime(item.created_at)}
        </span>
      </div>
    </NavLink>
  );
}

// Grey lines with the same shape, shown while the list loads.
function ConversationRowSkeleton() {
  return (
    <div className="chat-row" aria-hidden="true">
      <div className="result-avatar skeleton-avatar" />
      <div className="chat-row-text">
        <div className="skeleton skeleton-line skeleton-short" />
        <div className="skeleton skeleton-line" />
      </div>
    </div>
  );
}

// The conversations kept in memory while the site stays open (key: profile | page).
const keptList = new Map();

// "Messages" page (phase 11): the conversations of my ACTIVE profile, the newest first.
// Address: /messages. Each profile has its own conversations.
export function ConversationsPage() {
  const navigate = useNavigate();
  const { activeProfile } = useAuth();
  const [page, setPage] = useState(1);
  const cacheKey = `${activeProfile?.id ?? ""}|${page}`;
  // The list kept from the last visit shows at once (no loading lines); a quiet refresh follows.
  const [results, setResults] = useState(
    () =>
      keptList.get(cacheKey) ?? {
        key: null,
        items: [],
        meta: null,
        error: "",
      },
  );

  // Pin / unpin: a new list is asked for after each change (the order changes).
  const [reload, setReload] = useState(0);
  const [pinBusy, setPinBusy] = useState(null);
  const [pinNotice, setPinNotice] = useState("");

  useEffect(() => {
    let alive = true;
    const kept = keptList.get(cacheKey);
    getConversations(page)
      .then(({ items, meta }) => {
        const fresh = { key: cacheKey, items, meta, error: "" };
        keptList.set(cacheKey, fresh);
        if (alive) setResults(fresh);
      })
      .catch((error) => {
        if (alive && !kept) {
          setResults({
            key: cacheKey,
            items: [],
            meta: null,
            error: messageFor(readApiError(error).code),
          });
        }
      });
    return () => {
      alive = false;
    };
  }, [page, cacheKey, reload]);

  // A page already seen shows at once, even before the quiet refresh arrives.
  const shown =
    results.key === cacheKey ? results : (keptList.get(cacheKey) ?? results);
  const loading = shown.key !== cacheKey;
  const meta = shown.meta;
  const pinLimit = meta?.pin_limit ?? 5;
  const pinnedCount = meta?.pinned_count ?? 0;

  const togglePin = useCallback(
    (conversation) => {
      const pin = !conversation.is_pinned;
      if (pin && pinnedCount >= pinLimit) {
        setPinNotice(messageFor("pinLimitReached"));
        return;
      }
      setPinBusy(conversation.id);
      setPinNotice("");
      (pin ? pinConversation : unpinConversation)(conversation.id)
        .then(() => {
          // The order of every page of this profile changes: forget the kept pages.
          const prefix = `${activeProfile?.id ?? ""}|`;
          for (const key of keptList.keys()) {
            if (key.startsWith(prefix) && key !== cacheKey)
              keptList.delete(key);
          }
          setReload((value) => value + 1);
        })
        .catch((error) => setPinNotice(messageFor(readApiError(error).code)))
        .finally(() => setPinBusy(null));
    },
    [activeProfile?.id, cacheKey, pinLimit, pinnedCount],
  );

  return (
    <div className="app-page page-ps page-ps-chat">
      <BottomNav />
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/")}
          aria-label={t("Back to home")}
        >
          ←
        </button>
        <h1>{t("Messages")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {/* Each profile has its own conversations, so we say whose they are. */}
      {activeProfile && (
        <p className="home-hello">
          {t("Conversations of")} <strong>{activeProfile.display_name}</strong>
        </p>
      )}

      {shown.error && !loading && (
        <p className="alert alert-error">{shown.error}</p>
      )}

      {pinNotice && (
        <p className="alert alert-error chat-pin-notice" role="alert">
          {pinNotice}
        </p>
      )}

      {/* The assistant is always first, on every page and even with no conversations. */}
      <div className="chat-list chat-list-pinned">
        <AssistantRow profileId={activeProfile?.id} />
      </div>

      {loading ? (
        <div className="chat-list">
          {[1, 2, 3].map((number) => (
            <ConversationRowSkeleton key={number} />
          ))}
        </div>
      ) : shown.items.length === 0 ? (
        <div className="empty-box">
          <FaRegComments className="empty-box-icon" />
          <p className="public-empty">{t("No conversations yet.")}</p>
          <p className="muted-text">
            {t(
              "Open the page of a service provider and press Message to start one.",
            )}
          </p>
          <NavLink className="btn btn-outline" to="/">
            {t("Find service providers")}
          </NavLink>
        </div>
      ) : (
        <div className="chat-list">
          {pinnedCount > 0 && (
            <p className="chat-pin-count">
              <FaThumbtack aria-hidden="true" />
              {t("Pinned {0} of {1}", [pinnedCount, pinLimit])}
            </p>
          )}
          {shown.items.map((conversation) => (
            <ConversationRow
              key={conversation.id}
              conversation={conversation}
              busy={pinBusy === conversation.id}
              onTogglePin={togglePin}
            />
          ))}
        </div>
      )}

      {/* Pages: only when there are more than 20 conversations. */}
      {!loading && meta && meta.last_page > 1 && (
        <nav className="pager" aria-label={t("Pages")}>
          <button
            className="btn btn-outline"
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {t("Previous")}
          </button>
          <span className="muted-text">
            {t("Page")} {meta.current_page} {t("of")} {meta.last_page}
          </span>
          <button
            className="btn btn-outline"
            type="button"
            disabled={page >= meta.last_page}
            onClick={() => setPage(page + 1)}
          >
            {t("Next")}
          </button>
        </nav>
      )}
    </div>
  );
}
