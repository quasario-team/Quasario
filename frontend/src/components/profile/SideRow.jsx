import { useRef } from "react";
import { t } from "../../i18n/i18n";

// A row that moves sideways: swipe on a phone, arrow buttons on a laptop. No scroll bar.
export default function SideRow({ className, children }) {
  const rowRef = useRef(null);

  function move(direction) {
    const row = rowRef.current;
    if (!row) return;
    row.scrollBy({ left: direction * Math.max(240, row.clientWidth * 0.8), behavior: "smooth" });
  }

  return (
    <div className="sr-wrap">
      <button type="button" className="sr-arrow sr-arrow-left" onClick={() => move(-1)} aria-label={t("Previous")}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <div ref={rowRef} className={`sr-row ${className}`}>
        {children}
      </div>
      <button type="button" className="sr-arrow sr-arrow-right" onClick={() => move(1)} aria-label={t("Next")}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
  );
}
