import { LOCALE, t } from "../i18n/i18n";
// Phase 7: how the days of an event are written (used by the cards and the event page).
// In its own file: a component file may share only components (the lint rule of Vite).

// One day as "3 Dec 2026". Laravel sends "2026-12-03" (a day without an hour),
// so we read it as UTC: the day never moves because of the time zone.
function dayText(value, withYear = true) {
  return new Date(value).toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "short",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  });
}

// "3 Dec 2026" (one day) or "3 Dec – 5 Dec 2026" (several days).
export function eventDates(start, end) {
  if (start === end) return dayText(start);
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${dayText(start, !sameYear)} – ${dayText(end)}`;
}

// Today as "2026-12-03" (the day of THIS computer), to compare with the event days.
function todayText() {
  return new Date().toLocaleDateString("en-CA"); // en-CA writes the day as YYYY-MM-DD
}

// "Now on" (it started and has not ended), "Finished" (the last day is over) or nothing (coming).
export function eventTime(start, end) {
  const today = todayText();
  if (end < today) return { word: t("Finished"), className: "event-time-done" };
  if (start <= today) return { word: t("Now on"), className: "event-time-now" };
  return null;
}
