import { useEffect, useMemo, useRef } from "react";

// Phase 27: words (or letters) that appear while you scroll, or when the text comes into view.
// Own version of the "scroll reveal" idea: plain JS, no GSAP.

const SPAN = 0.5;
const clamp01 = (value) => Math.min(Math.max(value, 0), 1);
const easeOut = (value) => 1 - Math.pow(1 - value, 3);

function paint(piece, t, effect) {
  if (t >= 1) {
    piece.style.opacity = "";
    piece.style.transform = "";
    piece.style.filter = "";
    return;
  }
  const done = easeOut(t);
  piece.style.opacity = (0.1 + 0.9 * clamp01(done * 1.25)).toFixed(3);
  piece.style.filter = `blur(${(4 * (1 - done)).toFixed(2)}px)`;
  if (effect === "rise") piece.style.transform = `translateY(${((1 - done) * 0.8).toFixed(3)}em)`;
  else if (effect === "scale") piece.style.transform = `scale(${(0.35 + 0.65 * done).toFixed(3)})`;
  else if (effect === "flip") piece.style.transform = `perspective(6em) rotateX(${((1 - done) * 90).toFixed(1)}deg)`;
  else piece.style.transform = "";
}

export function RevealText({ body, splitBy = "words", mode = "scrub", effect = "fade" }) {
  const rootRef = useRef(null);

  const parts = useMemo(
    () =>
      String(body)
        .split(/(\s+)/)
        .map((word, index) => {
          if (word.trim() === "") return word;
          return (
            <span className="rv-word" key={index}>
              {splitBy === "chars" ? (
                Array.from(word).map((char, i) => (
                  <span className="rv-piece" key={i}>
                    {char}
                  </span>
                ))
              ) : (
                <span className="rv-piece">{word}</span>
              )}
            </span>
          );
        }),
    [body, splitBy],
  );

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const pieces = Array.from(root.querySelectorAll(".rv-piece"));
    const count = pieces.length;
    if (count === 0) return undefined;

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;

    const gap = Math.min(0.05, 0.6 / count);
    const total = SPAN + (count - 1) * gap;
    const render = (p) => {
      const at = p * total;
      pieces.forEach((piece, index) => paint(piece, clamp01((at - index * gap) / SPAN), effect));
    };
    render(0);

    let frame = 0;
    let cleanup = () => {};

    if (mode === "enter") {
      let started = false;
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting || started) return;
          started = true;
          observer.disconnect();
          const t0 = performance.now();
          const length = Math.max(600, total * 1400);
          const step = (now) => {
            const p = clamp01((now - t0) / length);
            render(p);
            if (p < 1) frame = requestAnimationFrame(step);
          };
          frame = requestAnimationFrame(step);
        },
        { threshold: 0.2 },
      );
      observer.observe(root);
      cleanup = () => observer.disconnect();
    } else {
      const update = () => {
        frame = 0;
        const box = root.getBoundingClientRect();
        const view = window.innerHeight;
        render(clamp01((view * 0.85 - box.top) / (box.height + view * 0.3)));
      };
      const onScroll = () => {
        if (!frame) frame = requestAnimationFrame(update);
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      update();
      cleanup = () => {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
      };
    }

    return () => {
      cancelAnimationFrame(frame);
      cleanup();
      pieces.forEach((piece) => paint(piece, 1, effect));
    };
  }, [body, splitBy, mode, effect]);

  return (
    <span ref={rootRef} className="rv" aria-label={String(body)}>
      <span aria-hidden="true">{parts}</span>
    </span>
  );
}
