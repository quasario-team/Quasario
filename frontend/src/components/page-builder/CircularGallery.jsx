import { createElement, useEffect, useRef, useState } from "react";
import { t } from "../../i18n/i18n";

// Picture style "Circular gallery" (from React Bits Circular Gallery, made with CSS 3D, no WebGL):
// an endless row of cards bent on an arc. Drag, scroll or use the arrows to turn it.
// The words are under each picture.
const CARD = 260;
const GAP = 28;
const STEP = CARD + GAP;
const RADIUS = 900; // smaller = more bent
const MIN_CARDS = 10;

function Photo({ url }) {
  return createElement("img", { src: url, alt: "", loading: "lazy", decoding: "async", draggable: false });
}

export function CircularGallery({ items }) {
  // Few pictures are repeated, so the circle never shows a hole.
  const copies = Math.max(1, Math.ceil(MIN_CARDS / items.length));
  const cards = Array.from({ length: copies }, (_, copy) =>
    items.map((item) => ({ ...item, key: `${copy}-${item.id}` })),
  ).flat();
  const total = cards.length * STEP;

  const [position, setPosition] = useState(0);
  const target = useRef(0);
  const current = useRef(0);
  const drag = useRef(null);
  const frame = useRef(0);
  const [width, setWidth] = useState(1000);
  const boxRef = useRef(null);

  useEffect(() => {
    const box = boxRef.current;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function tick() {
      const diff = target.current - current.current;
      current.current = reduce || Math.abs(diff) < 0.1 ? target.current : current.current + diff * 0.1;
      setPosition(current.current);
      frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, []);

  function snap() {
    target.current = Math.round(target.current / STEP) * STEP;
  }
  function down(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, from: target.current };
  }
  function move(event) {
    if (!drag.current) return;
    const rtl = document.documentElement.dir === "rtl" ? -1 : 1;
    target.current = drag.current.from - (event.clientX - drag.current.x) * 1.2 * rtl * rtl;
  }
  function up() {
    drag.current = null;
    snap();
  }
  function wheel(event) {
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) && !event.shiftKey) return;
    target.current += delta;
    clearTimeout(wheel.timer);
    wheel.timer = setTimeout(snap, 150);
  }
  function key(event) {
    if (event.key === "ArrowRight") target.current += STEP;
    else if (event.key === "ArrowLeft") target.current -= STEP;
    else return;
    event.preventDefault();
    snap();
  }

  return (
    <div
      ref={boxRef}
      className="cg-box"
      tabIndex={0}
      aria-label={t("Circular gallery")}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onWheel={wheel}
      onKeyDown={key}
    >
      {cards.map((card, index) => {
        let x = (((index * STEP - position) % total) + total) % total;
        if (x > total / 2) x -= total;
        if (Math.abs(x) > width / 2 + CARD) return null;
        const limited = Math.max(-RADIUS * 0.95, Math.min(RADIUS * 0.95, x));
        const y = RADIUS - Math.sqrt(RADIUS * RADIUS - limited * limited);
        const angle = (Math.asin(limited / RADIUS) * 180) / Math.PI;
        return (
          <figure
            key={card.key}
            className="cg-card"
            style={{ transform: `translate(-50%, 0) translate(${x}px, ${y}px) rotate(${angle}deg)` }}
          >
            <div className="cg-photo">
              <Photo url={card.image} />
            </div>
            {(card.title || card.price) && (
              <figcaption className="cg-words">
                {card.price && (
                  <span className="cg-label" dir="auto">
                    {card.price}
                  </span>
                )}
                {card.title && (
                  <span className="cg-title" dir="auto">
                    {card.title}
                  </span>
                )}
              </figcaption>
            )}
          </figure>
        );
      })}
    </div>
  );
}
