import { createElement, useEffect, useState } from "react";
import { t } from "../../i18n/i18n";

// Picture style "Layout grid" (from Aceternity Layout Grid): a grid of wide and narrow cards.
// Click a card: it opens big in the middle, the others fade. The words are under the picture.
function Photo({ url, className }) {
  return createElement("img", { src: url, alt: "", className, loading: "lazy", decoding: "async", draggable: false });
}

export function LayoutGrid({ items }) {
  const [open, setOpen] = useState(null);
  const current = items.find((item) => item.id === open);

  useEffect(() => {
    if (open === null) return undefined;
    const close = (event) => event.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <div className={open === null ? "lg-grid" : "lg-grid has-open"}>
      {items.map((item, index) => (
        <button
          key={item.id}
          type="button"
          className={index % 4 === 0 || index % 4 === 3 ? "lg-cell lg-wide" : "lg-cell"}
          aria-label={item.title || `${t("Picture")} ${index + 1}`}
          onClick={() => setOpen(item.id)}
        >
          <Photo url={item.image} className="lg-photo" />
        </button>
      ))}

      {current && (
        <div className="lg-overlay" role="dialog" aria-modal="true" onClick={() => setOpen(null)}>
          <figure className="lg-big" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="lg-close"
              aria-label={t("Close")}
              onClick={() => setOpen(null)}
            >
              ×
            </button>
            <Photo url={current.image} className="lg-big-photo" />
            {(current.title || current.price || current.text) && (
              <figcaption className="lg-words">
                {current.price && (
                  <span className="lg-label" dir="auto">
                    {current.price}
                  </span>
                )}
                {current.title && (
                  <strong className="lg-title" dir="auto">
                    {current.title}
                  </strong>
                )}
                {current.text && (
                  <p className="lg-text" dir="auto">
                    {current.text}
                  </p>
                )}
              </figcaption>
            )}
          </figure>
        </div>
      )}
    </div>
  );
}
