import { useEffect, useRef, useState } from "react";
import { AssistantIcon } from "./AssistantIcon";
import {
  FaBars,
  FaBell,
  FaBookmark,
  FaCalendarDays,
  FaComments,
  FaGaugeHigh,
  FaGear,
  FaIdCard,
  FaKey,
  FaLocationCrosshairs,
  FaRightFromBracket,
  FaRightToBracket,
  FaShieldHalved,
  FaStar,
  FaUser,
  FaUserPlus,
  FaXmark,
} from "react-icons/fa6";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { getNotifications } from "../../api/notifications";
import { PUSH_EVENT } from "../../lib/push";
import { readApiError } from "../../api/client";
import { useAuth } from "../../auth/useAuth";
import { t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";
import { PreferenceMenu } from "../profile/PreferenceButtons";

// The sign in / sign up pages have their own frame: no menu and no round buttons there.
const AUTH_PATHS = ["/sign-in", "/sign-up", "/forgot-password", "/reset-password"];

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function Row({ to, icon, label, badge }) {
  return (
    <NavLink className="side-link" to={to}>
      <span className="side-link-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="side-link-label">{label}</span>
      {badge > 0 && (
        <span className="side-link-badge">{badge > 99 ? "99+" : badge}</span>
      )}
    </NavLink>
  );
}

// The side menu: everything that used to sit in the header (language, colours, sign in / up,
// notifications, saved, settings ...). One button, fixed in the header of every page, opens it.
export function AppSidebar() {
  const { status, user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  const panelRef = useRef(null);
  const toggleRef = useRef(null);
  const signedIn = status === "signedIn" && user;
  const isAdmin = signedIn && user.role === "admin";

  // A new page closes the menu.
  const [shownPath, setShownPath] = useState(location.pathname);
  if (shownPath !== location.pathname) {
    setShownPath(location.pathname);
    setOpen(false);
  }

  // How many notifications are not read: asked when the menu opens.
  useEffect(() => {
    if (!signedIn) return;
    getNotifications(1)
      .then(({ meta }) => setUnread(meta.unread_count))
      .catch(() => {});
  }, [open, signedIn, location.pathname]);

  // Firebase: a push came while the site is open, so the badge shows it at once.
  useEffect(() => {
    if (!signedIn) return undefined;
    function onPush() {
      getNotifications(1)
        .then(({ meta }) => setUnread(meta.unread_count))
        .catch(() => {});
    }
    window.addEventListener(PUSH_EVENT, onPush);
    return () => window.removeEventListener(PUSH_EVENT, onPush);
  }, [signedIn]);

  // Open: move the focus inside, Esc closes, Tab stays inside. Close: the focus goes back to the button.
  useEffect(() => {
    if (!open) return undefined;
    const panel = panelRef.current;
    const toggle = toggleRef.current;
    panel?.querySelector(".side-close")?.focus();
    function onKey(event) {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const items = [...panel.querySelectorAll(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      toggle?.focus({ preventScroll: true });
    };
  }, [open]);

  async function handleLogOut() {
    setError("");
    setLeaving(true);
    try {
      await signOut();
      setOpen(false);
      navigate("/sign-in", {
        replace: true,
        state: { notice: t("You have signed out.") },
      });
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
    setLeaving(false);
  }

  if (AUTH_PATHS.includes(location.pathname)) return null;

  return (
    <>
      <button
        ref={toggleRef}
        className="side-toggle"
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={t("Open menu")}
        aria-expanded={open}
        aria-controls="app-sidebar"
      >
        <FaBars aria-hidden="true" />
      </button>

      {signedIn && !isAdmin && (
        <NavLink
          className="side-assistant side-quick side-quick-bell"
          to="/notifications"
          aria-label={t("Notifications")}
          title={t("Notifications")}
        >
          <FaBell aria-hidden="true" />
          {unread > 0 && <span className="side-quick-badge">{unread > 99 ? "99+" : unread}</span>}
        </NavLink>
      )}
      {signedIn && !isAdmin && (
        <NavLink
          className="side-assistant side-quick side-quick-chat"
          to="/messages"
          aria-label={t("Messages")}
          title={t("Messages")}
        >
          <FaComments aria-hidden="true" />
        </NavLink>
      )}
      {location.pathname !== "/assistant" && (
        <NavLink
          className="side-assistant side-assistant-orb"
          to="/assistant"
          aria-label={t("Assistant")}
          title={t("Assistant")}
        >
          <AssistantIcon className="orb-icon" />
          <span className="orb-spark" aria-hidden="true" />
        </NavLink>
      )}

      <div
        className={open ? "side-backdrop is-open" : "side-backdrop"}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <aside
        id="app-sidebar"
        ref={panelRef}
        className={open ? "side-panel is-open" : "side-panel"}
        role="dialog"
        aria-modal={open}
        aria-label={t("Side menu")}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="side-head">
          <span className="side-brand">Quasario</span>
          <button
            className="side-close"
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t("Close menu")}
          >
            <FaXmark aria-hidden="true" />
          </button>
        </div>

        <div className="side-body">
          {!isAdmin && (
            <nav className="side-group" aria-label={t("Nearest")}>
              <Row to="/?view=nearest" icon={<FaLocationCrosshairs />} label={t("Nearest")} />
            </nav>
          )}
          {signedIn ? (
            <nav className="side-group" aria-label={t("Menu")}>
              {!isAdmin && <Row to="/notifications" icon={<FaBell />} label={t("Notifications")} badge={unread} />}
              {!isAdmin && <Row to="/saved" icon={<FaBookmark />} label={t("Saved")} />}
              {isAdmin ? (
                <Row to="/admin" icon={<FaGaugeHigh />} label={t("Admin dashboard")} />
              ) : (
                <>
                  <Row to="/messages" icon={<FaComments />} label={t("Messages")} />
                  <Row to="/profiles" icon={<FaUser />} label={t("My profiles")} />
                  <Row to="/endorsements" icon={<FaStar />} label={t("Endorsements")} />
                  <Row to="/verification" icon={<FaShieldHalved />} label={t("Trust Mark")} />
                  <Row to="/my-events" icon={<FaCalendarDays />} label={t("My events")} />
                </>
              )}
              <Row to="/settings" icon={<FaGear />} label={t("Settings")} />
              <Row to="/settings/account" icon={<FaIdCard />} label={t("Account")} />
              <Row to="/settings/password" icon={<FaKey />} label={t("Change password")} />
            </nav>
          ) : (
            <nav className="side-group" aria-label={t("Menu")}>
              <Row to="/sign-in" icon={<FaRightToBracket />} label={t("Sign in")} />
              <Row to="/sign-up" icon={<FaUserPlus />} label={t("Sign up")} />
            </nav>
          )}

          <div className="side-group">
            <h2 className="side-title">{t("Preferences")}</h2>
            <PreferenceMenu />
          </div>

          {signedIn && (
            <div className="side-group">
              {error && <p className="alert alert-error">{error}</p>}
              <button
                className="side-link side-logout"
                type="button"
                onClick={handleLogOut}
                disabled={leaving}
              >
                <span className="side-link-icon" aria-hidden="true">
                  <FaRightFromBracket />
                </span>
                <span className="side-link-label">
                  {leaving ? t("Logging out...") : t("Log out")}
                </span>
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
