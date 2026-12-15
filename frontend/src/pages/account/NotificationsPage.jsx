import { useEffect, useState } from "react";
import {
  FaBell,
  FaCalendarDays,
  FaComment,
  FaFlag,
  FaShieldHalved,
  FaStar,
  FaUserGroup,
} from "react-icons/fa6";
import { useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import { getNotifications, markNotificationsRead } from "../../api/notifications";
import { messageFor } from "../../lib/messages";
import { describeNotification } from "../../lib/notificationTexts";
import { LANGUAGE, LOCALE, t } from "../../i18n/i18n";

// The round icon of each kind of notification.
function kindIcon(type) {
  if (type === "new_message") return <FaComment />;
  if (type.startsWith("endorsement")) return <FaStar />;
  if (type.startsWith("event")) return <FaCalendarDays />;
  if (type.startsWith("report") || type === "content_deleted") return <FaFlag />;
  if (type.includes("trust") || type.includes("verif") || type.includes("badge")) return <FaShieldHalved />;
  if (type.includes("section") || type.includes("invitation") || type === "member_left") return <FaUserGroup />;
  return <FaBell />;
}

// "Today", "Yesterday" or the day, to group the list.
function dayKey(text) {
  return new Date(text).toLocaleDateString("en-CA");
}
function dayLabel(text) {
  const key = dayKey(text);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86400000);
  if (key === today.toLocaleDateString("en-CA")) return t("Today");
  if (key === yesterday.toLocaleDateString("en-CA")) return t("Yesterday");
  return new Date(text).toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" });
}
function timeOnly(text) {
  return new Date(text).toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" });
}

// Grey rows with the same shape as a notification, shown while the list loads.
function RowSkeleton() {
  return (
    <div className="nt-row" aria-hidden="true">
      <div className="nt-icon skeleton" />
      <div className="result-text">
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line skeleton-tiny" />
      </div>
    </div>
  );
}

// The notifications cut into days (they come newest first).
function groupByDay(notifications) {
  const groups = [];
  notifications.forEach((item) => {
    const key = dayKey(item.created_at);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(item);
    else groups.push({ key, label: dayLabel(item.created_at), items: [item] });
  });
  return groups;
}

// "Notifications" page (phase 4, feature 25): newest first, unread ones highlighted.
export function NotificationsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({
    page: null,
    notifications: [],
    meta: null,
    error: "",
  });
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    getNotifications(page)
      .then(({ notifications, meta }) =>
        setResult({ page, notifications, meta, error: "" }),
      )
      .catch((error) =>
        setResult({
          page,
          notifications: [],
          meta: null,
          error: messageFor(readApiError(error).code),
        }),
      );
  }, [page]);

  const loading = result.page !== page;
  const meta = result.meta;
  const unread = meta?.unread_count ?? 0;

  // Show a notification as read on the screen at once (without loading the list again).
  function showAsRead(ids) {
    setResult((current) => ({
      ...current,
      notifications: current.notifications.map((item) =>
        ids === null || ids.includes(item.id)
          ? { ...item, is_read: true }
          : item,
      ),
      meta: current.meta && {
        ...current.meta,
        unread_count:
          ids === null
            ? 0
            : Math.max(0, current.meta.unread_count - ids.length),
      },
    }));
  }

  async function markAll() {
    setActionError("");
    try {
      await markNotificationsRead();
      showAsRead(null);
    } catch (error) {
      setActionError(messageFor(readApiError(error).code));
    }
  }

  // A click: mark it as read (if it was not), then open its page (if it has one).
  function open(notification, link) {
    if (!notification.is_read) {
      showAsRead([notification.id]);
      markNotificationsRead([notification.id]).catch(() => {}); // not important if it fails
    }
    if (link) navigate(link);
  }

  return (
    <div className="app-page page-ps">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/")}
          aria-label={t("Back to home")}
        >
          ←
        </button>
        <h1>{t("Notifications")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      <div className="nt-head">
        <span className={unread > 0 ? "nt-count is-active" : "nt-count"}>
          {loading ? t("Loading...") : t("{0} not read", [unread])}
        </span>
        <button
          className="nt-markall"
          type="button"
          onClick={markAll}
          disabled={loading || unread === 0}
        >
          {t("Mark all as read")}
        </button>
      </div>

      {actionError && <p className="alert alert-error">{actionError}</p>}
      {result.error && !loading && (
        <p className="alert alert-error">{result.error}</p>
      )}

      {loading ? (
        <div className="nt-list">
          {[1, 2, 3, 4].map((number) => (
            <RowSkeleton key={number} />
          ))}
        </div>
      ) : result.notifications.length === 0 ? (
        <div className="empty-box">
          <FaBell className="empty-box-icon" />
          <p className="public-empty">{t("No notifications yet.")}</p>
          <p className="muted-text">
            {t("Invitations and news about your sections will show here.")}
          </p>
        </div>
      ) : (
        <div className="nt-groups">
          {groupByDay(result.notifications).map(({ key, label, items }) => (
            <section className="nt-group" key={key}>
              <h2 className="nt-day">{label}</h2>
              <div className="nt-list">
                {items.map((notification) => {
                  const { text, link } = describeNotification(notification);
                  return (
                    <button
                      key={notification.id}
                      type="button"
                      className={`nt-row${notification.is_read ? "" : " is-unread"}`}
                      onClick={() => open(notification, link)}
                    >
                      <span className="nt-icon" aria-hidden="true">
                        {kindIcon(notification.type)}
                      </span>
                      <span className="nt-body">
                        {/* English sentences stay left to right; Arabic ones go right to left.
                            Names inside are kept in their own box by notificationTexts.js. */}
                        <span className="nt-text" dir={LANGUAGE === "ar" ? "rtl" : "ltr"}>
                          {text}
                        </span>
                        <span className="nt-time">{timeOnly(notification.created_at)}</span>
                      </span>
                      {!notification.is_read && (
                        <span className="nt-dot" role="img" aria-label={t("Not read")} />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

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
