import { t } from "../../i18n/i18n";
// Shown while we ask Laravel "who am I?" when the site opens.
export function LoadingScreen() {
  return (
    <div className="app-page center-page loading-screen">
      <p className="loading-word">{t("Loading...")}</p>
      <div className="loading-bar" aria-hidden="true" />
    </div>
  );
}
