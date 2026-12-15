import { createElement, useEffect, useRef, useState } from "react";
import { FaArrowLeft, FaArrowRight, FaXmark } from "react-icons/fa6";
import { t } from "../../i18n/i18n";

// Phase 27, picture style "Story cards": tall cards in a row that slides sideways,
// the small label and the title on top of the picture; a click opens the whole story.
// (Our own version of the "Apple cards carousel" idea: plain React + CSS, no extra library.)

function Photo({ url, alt, className }) {
  return createElement("img", { src: url, alt, className, loading: "lazy", decoding: "async" });
}

function StoryWindow({ item, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    // The page behind does not scroll while the story is open; Escape closes it.
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="sc-backdrop" role="presentation" onClick={onClose}>
      <div
        className="sc-window"
        role="dialog"
        aria-modal="true"
        aria-label={item.title || t("Story")}
        onClick={(event) => event.stopPropagation()}
      >
        <button ref={closeRef} type="button" className="sc-close" onClick={onClose} aria-label={t("Close")}>
          <FaXmark aria-hidden="true" />
        </button>
        {item.price && (
          <p className="sc-window-label" dir="auto">
            {item.price}
          </p>
        )}
        {item.title && (
          <h2 className="sc-window-title" dir="auto">
            {item.title}
          </h2>
        )}
        <div className="sc-window-body">
          {item.text && (
            <p className="sc-window-text" dir="auto">
              {item.text}
            </p>
          )}
          <Photo url={item.image} alt={item.title ?? ""} className="sc-window-photo" />
        </div>
      </div>
    </div>
  );
}

export function StoryCards({ items }) {
  const rowRef = useRef(null);
  const [open, setOpen] = useState(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  // Which arrows can still move the row (the row may be shorter than the screen).
  function readEdges() {
    const row = rowRef.current;
    if (!row) return;
    const max = row.scrollWidth - row.clientWidth;
    const done = Math.abs(row.scrollLeft); // RTL pages give negative numbers
    setEdges({ start: done < 4, end: done > max - 4 });
  }

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return undefined;
    const timer = setTimeout(readEdges, 0);
    row.addEventListener("scroll", readEdges, { passive: true });
    window.addEventListener("resize", readEdges);
    return () => {
      clearTimeout(timer);
      row.removeEventListener("scroll", readEdges);
      window.removeEventListener("resize", readEdges);
    };
  }, [items.length]);

  function slide(step) {
    const row = rowRef.current;
    if (!row) return;
    const rtl = getComputedStyle(row).direction === "rtl";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: step * row.clientWidth * 0.8 * (rtl ? -1 : 1), behavior: still ? "auto" : "smooth" });
  }

  return (
    <div className="sc">
      <div className="sc-row" ref={rowRef}>
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className="sc-card"
            style={{ "--sc-delay": `${Math.min(index, 8) * 90}ms` }}
            onClick={() => setOpen(item)}
            aria-label={item.title || t("Open")}
          >
            <Photo url={item.image} alt="" className="sc-card-photo" />
            <span className="sc-card-shade" aria-hidden="true" />
            <span className="sc-card-words">
              {item.price && (
                <span className="sc-card-label" dir="auto">
                  {item.price}
                </span>
              )}
              {item.title && (
                <span className="sc-card-title" dir="auto">
                  {item.title}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
      <div className="sc-arrows">
        <button type="button" className="sc-arrow" disabled={edges.start} onClick={() => slide(-1)} aria-label={t("Back")}>
          <FaArrowLeft aria-hidden="true" />
        </button>
        <button type="button" className="sc-arrow" disabled={edges.end} onClick={() => slide(1)} aria-label={t("Next")}>
          <FaArrowRight aria-hidden="true" />
        </button>
      </div>
      {open && <StoryWindow item={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
