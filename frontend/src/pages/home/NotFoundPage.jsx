import { NavLink } from "react-router-dom";
import { t } from "../../i18n/i18n";

// Any address that is not in App.jsx shows this page.
export function NotFoundPage() {
  return (
    <div className="app-page center-page">
      <h1>{t("Page not found")}</h1>
      <p className="muted-text">
        {t("The page you are looking for does not exist.")}
      </p>
      <NavLink className="btn btn-primary" to="/">
        {t("Back to home")}
      </NavLink>
    </div>
  );
}
