import { useEffect, useId, useMemo, useRef, useState } from "react";
import { FaCalendarDays, FaChevronLeft, FaChevronRight } from "react-icons/fa6";
import { LANGUAGE, LOCALE, t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";

// A date box with our own calendar (the browser's calendar cannot be styled).
// Same use as TextInput: value and min are "YYYY-MM-DD" texts, onChange gets a "YYYY-MM-DD" text.
const pad = (number) => String(number).padStart(2, "0");
const toText = (year, month, day) => `${year}-${pad(month + 1)}-${pad(day)}`;

function parse(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? "");
  return match ? { year: +match[1], month: +match[2] - 1, day: +match[3] } : null;
}

// The week starts on Saturday in Arabic and on Sunday in English.
const WEEK_START = LANGUAGE === "ar" ? 6 : 0;

export function DateInput({ id, label, value, onChange, error, min }) {
  const [open, setOpen] = useState(false);
  const picked = parse(value);
  const now = new Date();
  const [view, setView] = useState({
    year: picked?.year ?? now.getFullYear(),
    month: picked?.month ?? now.getMonth(),
  });
  const box = useRef(null);
  const popupId = useId();

  useEffect(() => {
    if (!open) return undefined;
    function outside(event) {
      if (box.current && !box.current.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const weekDays = useMemo(() => {
    const names = new Intl.DateTimeFormat(LOCALE, { weekday: "short" });
    // 2023-01-01 was a Sunday.
    return Array.from({ length: 7 }, (_, index) =>
      names.format(new Date(2023, 0, 1 + ((index + WEEK_START) % 7))),
    );
  }, []);

  const monthTitle = new Intl.DateTimeFormat(LOCALE, {
    month: "long",
    year: "numeric",
  }).format(new Date(view.year, view.month, 1));

  const shownValue = picked
    ? new Intl.DateTimeFormat(LOCALE, {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(picked.year, picked.month, picked.day))
    : "";

  const firstOffset =
    (new Date(view.year, view.month, 1).getDay() - WEEK_START + 7) % 7;
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const cells = [
    ...Array.from({ length: firstOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  const todayText = toText(now.getFullYear(), now.getMonth(), now.getDate());

  // Quick choices: today, tomorrow, in a week.
  const quick = [
    [t("Today"), 0],
    [t("Tomorrow"), 1],
    [t("In a week"), 7],
  ].map(([name, plus]) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + plus);
    return { name, text: toText(day.getFullYear(), day.getMonth(), day.getDate()) };
  });

  function move(step) {
    const next = new Date(view.year, view.month + step, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  }

  function choose(text) {
    onChange(text);
    setOpen(false);
  }

  function toggle() {
    if (!open && picked) setView({ year: picked.year, month: picked.month });
    setOpen(!open);
  }

  return (
    <div className="field date-field" ref={box}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <button
        id={id}
        type="button"
        className={error ? "input date-trigger has-error" : "input date-trigger"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={popupId}
        onClick={toggle}
      >
        <span className={shownValue ? "" : "date-placeholder"}>
          {shownValue || t("Choose a day")}
        </span>
        <FaCalendarDays aria-hidden="true" />
      </button>
      {open && (
        <div className="date-popup" id={popupId} role="dialog" aria-label={label}>
          <div className="date-quick">
            {quick.map((item) => (
              <button
                key={item.name}
                type="button"
                className="date-chip"
                disabled={Boolean(min) && item.text < min}
                onClick={() => choose(item.text)}
              >
                {item.name}
              </button>
            ))}
          </div>
          <div className="date-head">
            <button
              type="button"
              className="date-nav"
              aria-label={t("Previous month")}
              onClick={() => move(-1)}
            >
              <FaChevronLeft aria-hidden="true" />
            </button>
            <strong className="date-title">{monthTitle}</strong>
            <button
              type="button"
              className="date-nav"
              aria-label={t("Next month")}
              onClick={() => move(1)}
            >
              <FaChevronRight aria-hidden="true" />
            </button>
          </div>
          <div className="date-grid date-weekdays" aria-hidden="true">
            {weekDays.map((name, index) => (
              <span key={index}>{name}</span>
            ))}
          </div>
          <div className="date-grid date-days" key={`${view.year}-${view.month}`}>
            {cells.map((day, index) => {
              if (day === null) return <span key={`empty-${index}`} />;
              const text = toText(view.year, view.month, day);
              const disabled = Boolean(min) && text < min;
              const classes = ["date-day"];
              if (text === value) classes.push("is-picked");
              if (text === todayText) classes.push("is-today");
              return (
                <button
                  key={text}
                  type="button"
                  className={classes.join(" ")}
                  disabled={disabled}
                  style={{ "--i": index }}
                  aria-pressed={text === value}
                  onClick={() => choose(text)}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <div className="date-foot">
            <button
              type="button"
              className="date-link"
              onClick={() => choose("")}
            >
              {t("Clear")}
            </button>
          </div>
        </div>
      )}
      {error && <span className="field-error">{messageFor(error)}</span>}
    </div>
  );
}
