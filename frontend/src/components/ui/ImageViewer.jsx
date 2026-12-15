import { createElement, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { FaChevronLeft, FaChevronRight, FaXmark } from "react-icons/fa6";
import { t } from "../../i18n/i18n";

// Phase 27: a picture shown big. It hangs on <body>, so nothing (a map, a sticky bar) can cover it.
// Phase 147: optional onPrev / onNext (arrows, arrow keys, swipe) and a caption, for galleries.

export function ImageViewer({ picture, onClose, onPrev, onNext, caption, position }) {
  const boxRef = useRef(null);
  const closeRef = useRef(null);
  const touchX = useRef(null);
  const keys = useRef({});
  useEffect(() => {
    keys.current = { onClose, onPrev, onNext };
  });

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const opener = document.activeElement;
    closeRef.current?.focus();
    const onKey = (event) => {
      const { onClose: close, onPrev: prev, onNext: next } = keys.current;
      const rtl = document.dir === "rtl" || document.documentElement.dir === "rtl";
      if (event.key === "Escape") close();
      else if (event.key === "ArrowLeft") (rtl ? next : prev)?.();
      else if (event.key === "ArrowRight") (rtl ? prev : next)?.();
      else if (event.key === "Tab" && boxRef.current) {
        // Keep the focus inside the viewer.
        const items = [...boxRef.current.querySelectorAll("button")];
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  function stop(event) {
    event.stopPropagation();
  }

  function onTouchStart(event) {
    touchX.current = event.touches[0].clientX;
  }

  function onTouchEnd(event) {
    if (touchX.current === null) return;
    const moved = event.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(moved) < 50) return;
    const rtl = document.documentElement.dir === "rtl";
    const toNext = rtl ? moved > 0 : moved < 0;
    (toNext ? onNext : onPrev)?.();
  }

  return createPortal(
    <div
      ref={boxRef}
      className="iv-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={caption || t("Picture")}
      onClick={onClose}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <button ref={closeRef} type="button" className="iv-close" onClick={onClose} aria-label={t("Close")}>
        <FaXmark aria-hidden="true" />
      </button>
      {onPrev && (
        <button type="button" className="iv-nav iv-prev" onClick={(event) => { stop(event); onPrev(); }} aria-label={t("Previous picture")}>
          <FaChevronRight aria-hidden="true" />
        </button>
      )}
      {onNext && (
        <button type="button" className="iv-nav iv-next" onClick={(event) => { stop(event); onNext(); }} aria-label={t("Next picture")}>
          <FaChevronLeft aria-hidden="true" />
        </button>
      )}
      <figure className="iv-figure" onClick={stop}>
        {createElement("img", { key: picture.src, className: "iv-picture", src: picture.src, alt: picture.alt, decoding: "async" })}
        {(caption || position) && (
          <figcaption className="iv-caption">
            {caption}
            {position && <span className="iv-position">{position}</span>}
          </figcaption>
        )}
      </figure>
    </div>,
    document.body,
  );
}
