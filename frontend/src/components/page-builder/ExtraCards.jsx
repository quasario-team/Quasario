import { createElement, useRef, useState } from "react";
import { t } from "../../i18n/i18n";
import SideRow from "../profile/SideRow";

// Phase 27: three more picture styles. The words (title, category, description) are always
// under the picture, never on it.
//   flip      "Flip cards": click a card (or press Enter) to turn it, the description is on its back.
//   accordion "Accordion": a row of tall pictures, the one you touch opens wide.
//   flex      "Flex row": a row of cards, the chosen one grows and the others squeeze.

function Photo({ url, alt, className }) {
  return createElement("img", { src: url, alt, className, loading: "lazy", decoding: "async", draggable: false });
}

function Words({ item, className = "xc-words" }) {
  if (!item.title && !item.price && !item.text) return null;
  return (
    <figcaption className={className}>
      {item.price && (
        <span className="xc-label" dir="auto">
          {item.price}
        </span>
      )}
      {item.title && (
        <span className="xc-title" dir="auto">
          {item.title}
        </span>
      )}
    </figcaption>
  );
}

// ---- flip

function FlipCard({ item, index }) {
  const [flipped, setFlipped] = useState(false);
  const cardRef = useRef(null);

  function tilt(event) {
    if (event.pointerType === "touch") return;
    const card = cardRef.current;
    const box = card.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    card.style.setProperty("--xc-rx", `${((0.5 - y) * 12).toFixed(2)}deg`);
    card.style.setProperty("--xc-ry", `${((x - 0.5) * 12).toFixed(2)}deg`);
    card.style.setProperty("--xc-gx", `${(x * 100).toFixed(1)}%`);
    card.style.setProperty("--xc-gy", `${(y * 100).toFixed(1)}%`);
  }

  function rest() {
    const card = cardRef.current;
    card.style.setProperty("--xc-rx", "0deg");
    card.style.setProperty("--xc-ry", "0deg");
  }

  return (
    <figure className="xc-flip-item" style={{ "--xc-delay": `${Math.min(index, 8) * 80}ms` }}>
      <button
        ref={cardRef}
        type="button"
        className={flipped ? "xc-flip is-flipped" : "xc-flip"}
        aria-pressed={flipped}
        aria-label={item.title || t("Flip card")}
        onClick={() => setFlipped((now) => !now)}
        onPointerMove={tilt}
        onPointerLeave={rest}
      >
        <span className="xc-flip-rotor">
          <span className="xc-flip-face xc-flip-front">
            <Photo url={item.image} alt={item.title ?? ""} className="xc-photo" />
            <span className="xc-glare" aria-hidden="true" />
          </span>
          <span className="xc-flip-face xc-flip-back" aria-hidden={!flipped}>
            <span className="xc-back-text" dir="auto">
              {item.text || item.title || ""}
            </span>
          </span>
        </span>
      </button>
      <Words item={item} />
    </figure>
  );
}

export function FlipCards({ items }) {
  return (
    <SideRow className="xc-flip-grid">
      {items.map((item, index) => (
        <FlipCard key={item.id} item={item} index={index} />
      ))}
    </SideRow>
  );
}

// ---- accordion

export function AccordionCards({ items }) {
  const [active, setActive] = useState(() => Math.floor((items.length - 1) / 2));
  const current = items[Math.min(active, items.length - 1)];

  return (
    <div className="xc-acc">
      <div className="xc-acc-row" role="list">
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            role="listitem"
            className={index === active ? "xc-acc-panel is-open" : "xc-acc-panel"}
            aria-label={item.title || `${t("Picture")} ${index + 1}`}
            aria-current={index === active}
            onPointerEnter={(event) => event.pointerType === "mouse" && setActive(index)}
            onFocus={() => setActive(index)}
            onClick={() => setActive(index)}
          >
            <Photo url={item.image} alt="" className="xc-photo" />
          </button>
        ))}
      </div>
      <figure className="xc-acc-caption" key={current.id}>
        <Words item={current} className="xc-words xc-words-big" />
        {current.text && (
          <p className="xc-text" dir="auto">
            {current.text}
          </p>
        )}
      </figure>
    </div>
  );
}

// ---- flex

export function FlexCards({ items }) {
  const [focus, setFocus] = useState(0);
  const rowRef = useRef(null);

  function choose(index, node) {
    setFocus(index);
    node?.scrollIntoView?.({ inline: "center", block: "nearest", behavior: "smooth" });
  }

  return (
    <div className="xc-flex" ref={rowRef}>
      {items.map((item, index) => (
        <figure
          key={item.id}
          className={index === focus ? "xc-flex-card is-focus" : "xc-flex-card"}
          style={{ "--xc-delay": `${Math.min(index, 8) * 90}ms` }}
        >
          <button
            type="button"
            className="xc-flex-pic"
            aria-label={item.title || `${t("Picture")} ${index + 1}`}
            aria-pressed={index === focus}
            onClick={(event) => choose(index, event.currentTarget.closest(".xc-flex-card"))}
          >
            <Photo url={item.image} alt="" className="xc-photo" />
          </button>
          <Words item={item} />
          {index === focus && item.text && (
            <p className="xc-text" dir="auto">
              {item.text}
            </p>
          )}
        </figure>
      ))}
    </div>
  );
}
