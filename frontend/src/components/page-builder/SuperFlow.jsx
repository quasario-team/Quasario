import { useEffect, useState } from "react";
import { t } from "../../i18n/i18n";

// Picture style "Super flow" (from the Swiper Studio / UI Initiative Super Flow slider):
// the picture sits big in the middle, and thin slices of it flow on both sides,
// each slice moving on its own when the picture changes. Plays by itself, stops under the mouse.
// The words are under the picture.
const SLICES = 4; // on each side
const DELAY = 5000;

export function SuperFlow({ items }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const current = items[index % items.length];

  useEffect(() => {
    if (paused || items.length < 2) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = setTimeout(() => setIndex((value) => (value + 1) % items.length), DELAY);
    return () => clearTimeout(timer);
  }, [index, paused, items.length]);

  function go(step) {
    setIndex((value) => (value + step + items.length) % items.length);
  }

  // The slices show parts of the same picture, as if it went on past the frame.
  const side = (where) =>
    Array.from({ length: SLICES }, (_, slice) => (
      <span
        key={`${where}-${slice}-${current.id}`}
        className="sf-slice"
        style={{
          backgroundImage: `url("${current.image}")`,
          backgroundPosition: `${where === "start" ? slice * 8 : 76 + slice * 8}% 50%`,
          animationDelay: `${(where === "start" ? SLICES - slice : slice + 1) * 70}ms`,
          "--sf-y": `${(slice % 2 ? -1 : 1) * (18 + slice * 10)}px`,
        }}
        aria-hidden="true"
      />
    ));

  return (
    <div
      className="sf-box"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="sf-stage">
        <div className="sf-side">{side("start")}</div>
        <div className="sf-main">
          <img key={current.id} src={current.image} alt={current.title || ""} decoding="async" draggable={false} />
        </div>
        <div className="sf-side">{side("end")}</div>
      </div>

      {(current.title || current.price || current.text) && (
        <div className="sf-words" key={`w-${current.id}`}>
          {current.price && (
            <span className="sf-label" dir="auto">
              {current.price}
            </span>
          )}
          {current.title && (
            <strong className="sf-title" dir="auto">
              {current.title}
            </strong>
          )}
          {current.text && (
            <p className="sf-text" dir="auto">
              {current.text}
            </p>
          )}
        </div>
      )}

      {items.length > 1 && (
        <div className="sf-controls">
          <button type="button" className="sf-arrow" aria-label={t("Previous")} onClick={() => go(-1)}>
            ‹
          </button>
          <div className="sf-dots">
            {items.map((item, dot) => (
              <button
                key={item.id}
                type="button"
                className={dot === index ? "sf-dot is-on" : "sf-dot"}
                aria-label={`${t("Picture")} ${dot + 1}`}
                aria-current={dot === index}
                onClick={() => setIndex(dot)}
              >
                {dot === index && !paused && <span className="sf-dot-fill" style={{ animationDuration: `${DELAY}ms` }} />}
              </button>
            ))}
          </div>
          <button type="button" className="sf-arrow" aria-label={t("Next")} onClick={() => go(1)}>
            ›
          </button>
        </div>
      )}
    </div>
  );
}
