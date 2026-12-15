import { useEffect, useState } from "react";
import { FaChevronDown } from "react-icons/fa6";
import { t } from "../../i18n/i18n";

// Phase 27: the waiting line of the assistant ("Thinking... 3s", the steps open on click).
// Own version of the "thought line" idea: shimmer text, a timer and a short list of steps.

const STEPS = ["Reading your question", "Looking for matching job titles", "Writing the answer"];
const STEP_EVERY = 2; // seconds

export function ThoughtLine() {
  const [seconds, setSeconds] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((now) => now + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const current = Math.min(Math.floor(seconds / STEP_EVERY), STEPS.length - 1);

  return (
    <div className={open ? "thought-line is-open" : "thought-line"} data-working data-open={open ? "" : undefined} role="status">
      <button
        type="button"
        className="thought-line__head"
        data-toggle
        aria-expanded={open}
        onClick={() => setOpen((now) => !now)}
      >
        <span className="thought-line__glyph" aria-hidden="true">
          <span className="thought-line__dot" />
        </span>
        <span className="thought-line__label">
          <span className="thought-line__text" data-active>
            <span className="thought-line__breath" data-shimmer>
              {t("Thinking...")}
            </span>
          </span>
        </span>
        <span className="thought-line__timer" dir="ltr">
          {seconds}s
        </span>
        <span className="thought-line__chevron" data-on>
          <FaChevronDown aria-hidden="true" size={11} />
        </span>
      </button>
      <div className="thought-line__trace" data-open={open ? "" : undefined}>
        <div className="thought-line__fold">
          <ul className="thought-line__steps">
            {STEPS.slice(0, current + 1).map((step, index) => {
              const done = index < current;
              return (
                <li className="thought-line__step" data-done={done ? "" : undefined} key={step}>
                  <span className="thought-line__mark" aria-hidden="true">
                    {done ? "✓" : <span className="thought-line__pulse" />}
                  </span>
                  <span className="thought-line__step-text">{t(step)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
