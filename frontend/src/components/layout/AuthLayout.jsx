import { NavLink } from "react-router-dom";
import { PreferenceButtons } from "../profile/PreferenceButtons";
import { t } from "../../i18n/i18n";

// The frame of the guest pages (Figma): sky background, grey card,
// "Welcome to Quasario" at the top left and a small link at the top right.
export function AuthLayout({
  title,
  switchText,
  switchLabel,
  switchTo,
  children,
}) {
  return (
    <div className="auth-page">
      {/* Phase 19: language and light / dark mode. */}
      <div className="auth-preferences">
        <PreferenceButtons />
      </div>
      <div className="auth-card">
        <div className="auth-top">
          <p>
            {t("Welcome to")} <span className="brand">Quasario</span>
          </p>
          {switchTo && (
            <div className="switch">
              {switchText}
              <NavLink className="link-button" to={switchTo}>
                {switchLabel}
              </NavLink>
            </div>
          )}
        </div>
        <h1 className="auth-title">{title}</h1>
        {children}
        <div className="auth-guest">
          <span>{t("or")}</span>
          <NavLink className="btn btn-block auth-guest-btn" to="/">
            {t("Continue as a visitor")}
          </NavLink>
        </div>
      </div>
    </div>
  );
}
