import { LOCALE, t } from "../i18n/i18n";
// Phase 9: small helpers for the admin report pages (a .js file: only components go in .jsx files).

// The word of each kind of content.
export const TARGET_WORDS = {
  profile: t("Profile"),
  event: t("Event"),
  post: t("Post"),
};

// A short name of the reported content, e.g. "Ali Shop" or "Post of Book fair".
export function targetName(report) {
  const target = report.target;
  if (report.target_type === "profile") return target.display_name;
  if (report.target_type === "event") return target.name;
  return t("Post of {0}", [target.event.name]);
}

// "20 Nov 2026"
export function reportDay(value) {
  return new Date(value).toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
