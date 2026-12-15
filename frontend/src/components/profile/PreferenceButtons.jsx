import { LANGUAGE, setLanguage, t } from "../../i18n/i18n";
import { ThemeSwitch } from "../layout/ThemeSwitch";

// Phase 19: two small round buttons: the language (English / Arabic)
// and the colors (dark / light). Used on the home page and the sign in pages.
export function PreferenceButtons() {
  return (
    <div className="preference-buttons">
      <button
        className="icon-link preference-button"
        type="button"
        onClick={() => setLanguage(LANGUAGE === "ar" ? "en" : "ar")}
        aria-label={t("Change language")}
        title={LANGUAGE === "ar" ? "English" : "العربية"}
        lang={LANGUAGE === "ar" ? "en" : "ar"}
      >
        {LANGUAGE === "ar" ? "EN" : "ع"}
      </button>
      <ThemeSwitch />
    </div>
  );
}

// The same two choices as rows of the Settings page.
export function PreferenceMenu() {
  return (
    <div className="menu">
      <div className="menu-item preference-row">
        <span>{t("Language")}</span>
        <span className="preference-choices">
          <button
            className={LANGUAGE === "en" ? "chip chip-on" : "chip"}
            type="button"
            onClick={() => LANGUAGE !== "en" && setLanguage("en")}
            aria-pressed={LANGUAGE === "en"}
            lang="en"
          >
            English
          </button>
          <button
            className={LANGUAGE === "ar" ? "chip chip-on" : "chip"}
            type="button"
            onClick={() => LANGUAGE !== "ar" && setLanguage("ar")}
            aria-pressed={LANGUAGE === "ar"}
            lang="ar"
          >
            العربية
          </button>
        </span>
      </div>
      <div className="menu-item preference-row">
        <span>{t("Appearance")}</span>
        <span className="preference-choices">
          <ThemeSwitch />
        </span>
      </div>
    </div>
  );
}
