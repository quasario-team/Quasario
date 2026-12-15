import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import { useAuth } from "../../auth/useAuth";
import { DeleteAccountDialog } from "../../components/profile/DeleteAccountDialog";
import { PreferenceMenu } from "../../components/profile/PreferenceButtons";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// Settings menu (Figma NEW 46). Rows: my profiles (phase 2), endorsements
// (phase 5), Trust Mark (phase 6), my events (phase 7), account, password, log out and delete account.
export function SettingsPage() {
  const { user, signOut, forgetSession } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [askDelete, setAskDelete] = useState(false);

  // Use case U21 "Log out".
  async function handleLogOut() {
    setError("");
    setLeaving(true);
    try {
      await signOut();
      navigate("/sign-in", {
        replace: true,
        state: { notice: t("You have signed out.") },
      });
    } catch (apiError) {
      // Line 2a: the server cannot be reached: stay signed in and show why.
      setError(messageFor(readApiError(apiError).code));
      setLeaving(false);
    }
  }

  // Use case U23 "Delete account": Laravel already deleted the account
  // and its tokens, so we only forget the token in the browser.
  function handleDeleted() {
    forgetSession();
    navigate("/sign-in", {
      replace: true,
      state: { notice: t("Your account was deleted.") },
    });
  }

  return (
    <div className="app-page page-ps">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/")}
          aria-label={t("Back")}
        >
          ←
        </button>
        <h1>{t("Settings")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {error && <p className="alert alert-error">{error}</p>}

      <nav className="menu">
        {/* An admin has no profiles. */}
        {user.role !== "admin" && (
          <NavLink className="menu-item" to="/profiles">
            {t("My profiles")} <span aria-hidden="true">›</span>
          </NavLink>
        )}
        {/* Phase 5: the endorsement requests of my active profile. */}
        {user.role !== "admin" && (
          <NavLink className="menu-item" to="/endorsements">
            {t("Endorsements")} <span aria-hidden="true">›</span>
          </NavLink>
        )}
        {/* Phase 6: the verified badge of my active profile. */}
        {user.role !== "admin" && (
          <NavLink className="menu-item" to="/verification">
            {t("Trust Mark")} <span aria-hidden="true">›</span>
          </NavLink>
        )}
        {/* Phase 7: the events of my active profile (the page explains when it is not verified). */}
        {user.role !== "admin" && (
          <NavLink className="menu-item" to="/my-events">
            {t("My events")} <span aria-hidden="true">›</span>
          </NavLink>
        )}
        <NavLink className="menu-item" to="/settings/account">
          {t("Account")} <span aria-hidden="true">›</span>
        </NavLink>
        <NavLink className="menu-item" to="/settings/password">
          {t("Change password")} <span aria-hidden="true">›</span>
        </NavLink>
      </nav>

      <div className="menu-gap" />

      {/* Phase 19: the language and the colors of the site. */}
      <PreferenceMenu />

      <div className="menu-gap" />

      <div className="menu">
        <button
          className="menu-item"
          type="button"
          onClick={handleLogOut}
          disabled={leaving}
        >
          {leaving ? t("Logging out...") : t("Log out")}
        </button>
        {/* An admin account cannot be deleted from here (backend: adminNotAllowed). */}
        {user.role !== "admin" && (
          <button
            className="menu-item danger"
            type="button"
            onClick={() => setAskDelete(true)}
          >
            {t("Delete account")}
          </button>
        )}
      </div>

      {askDelete && (
        <DeleteAccountDialog
          onCancel={() => setAskDelete(false)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
