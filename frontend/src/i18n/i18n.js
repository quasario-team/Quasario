// Phase 19: the language of the site (English or Arabic).
// Every text of the site is written in English inside t("..."),
// and ar.js gives its Arabic. A text without Arabic stays English.
// Changing the language reloads the page, so every text is read again.
import { AR } from "./ar";

const LANGUAGE_KEY = "quasario-language";

function readLanguage() {
  try {
    return localStorage.getItem(LANGUAGE_KEY) === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}

// "en" or "ar" (read once when the page opens).
export const LANGUAGE = readLanguage();

// For dates and times: Arabic month names with 0-9 digits, or English.
export const LOCALE = LANGUAGE === "ar" ? "ar-SY-u-nu-latn" : "en-GB";

// t("Save") -> "حفظ" in Arabic.
// t("{0} events", [5]) -> the {0} is replaced by the value at place 0.
export function t(text, values) {
  const result = LANGUAGE === "ar" ? (AR[text] ?? text) : text;
  if (!values) return result;
  return result.replace(/\{(\w+)\}/g, (match, name) =>
    values[name] === undefined || values[name] === null
      ? ""
      : String(values[name]),
  );
}

// Puts lang="ar" dir="rtl" (or lang="en" dir="ltr") on the html tag.
export function applyLanguage() {
  document.documentElement.lang = LANGUAGE;
  document.documentElement.dir = LANGUAGE === "ar" ? "rtl" : "ltr";
}

export function setLanguage(language) {
  try {
    localStorage.setItem(LANGUAGE_KEY, language === "ar" ? "ar" : "en");
  } catch {
    // The browser does not keep it (private window): nothing else to do.
  }
  window.location.reload();
}
