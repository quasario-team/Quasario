import { createElement, useEffect, useId, useRef, useState } from "react";
import SideRow from "../profile/SideRow";

// Phase 27, picture style "Mirror cards": each picture sits in a metal frame,
// grey until you touch it, tilts toward the pointer with a moving glare.
// (Our own version of the "reflective card" idea: plain React + CSS + one SVG filter.)

const TILT = 12;

function stillMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function MirrorCard({ item, index, filterId }) {
  const cardRef = useRef(null);
  const frameRef = useRef(0);
  const [shown, setShown] = useState(() => !("IntersectionObserver" in window));

  useEffect(() => {
    const card = cardRef.current;
    if (!card || shown) return undefined;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          watcher.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    watcher.observe(card);
    return () => watcher.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  function move(event) {
    if (event.pointerType === "touch" || stillMotion()) return;
    const card = cardRef.current;
    const box = card.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      card.style.setProperty("--mc-x", `${(x * 100).toFixed(1)}%`);
      card.style.setProperty("--mc-y", `${(y * 100).toFixed(1)}%`);
      card.style.setProperty("--mc-rx", `${((0.5 - y) * TILT).toFixed(2)}deg`);
      card.style.setProperty("--mc-ry", `${((x - 0.5) * TILT).toFixed(2)}deg`);
    });
  }

  function leave() {
    const card = cardRef.current;
    cancelAnimationFrame(frameRef.current);
    card.style.setProperty("--mc-rx", "0deg");
    card.style.setProperty("--mc-ry", "0deg");
    card.style.setProperty("--mc-x", "50%");
    card.style.setProperty("--mc-y", "0%");
  }

  return (
    <figure
      ref={cardRef}
      className={`mc-card${shown ? " is-in" : ""}`}
      style={{ "--mc-delay": `${Math.min(index, 6) * 110}ms`, "--mc-filter": `url(#${filterId})` }}
      onPointerMove={move}
      onPointerLeave={leave}
    >
      <div className="mc-frame">
        <div className="mc-face">
          {createElement("img", {
            src: item.image,
            alt: item.title ?? "",
            className: "mc-photo",
            loading: "lazy",
            decoding: "async",
          })}
          <span className="mc-metal" aria-hidden="true" />
          <span className="mc-glare" aria-hidden="true" />
          <span className="mc-sweep" aria-hidden="true" />
        </div>
      </div>
      {(item.title || item.price) && (
        <figcaption className="mc-words">
          {item.title && (
            <span className="mc-title" dir="auto">
              {item.title}
            </span>
          )}
          {item.price && (
            <span className="mc-label" dir="auto">
              {item.price}
            </span>
          )}
        </figcaption>
      )}
      {item.text && (
        <p className="mc-text" dir="auto">
          {item.text}
        </p>
      )}
    </figure>
  );
}

export function MirrorCards({ items }) {
  const filterId = `mc-warp-${useId().replace(/:/g, "")}`;

  return (
    <SideRow className="mc">
      <svg className="mc-defs" aria-hidden="true" focusable="false">
        <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="18" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      {items.map((item, index) => (
        <MirrorCard key={item.id} item={item} index={index} filterId={filterId} />
      ))}
    </SideRow>
  );
}
