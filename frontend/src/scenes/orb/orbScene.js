// The assistant background: the "spin to reveal" orb, resting behind the chat.
// Its eyes follow the mouse, a finger or a pen anywhere on the screen.
// Source of the orb: UImaxxing "spin-to-reveal" (free licence, see orbGl.js header).
import { TUNE, createGachaGl } from "./orbGl.js";

const clamp = (v, a = -1, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const outBack = (t) => {
  const x = clamp(t, 0, 1) - 1;
  return 1 + 2.4 * x * x * x + 1.4 * x * x;
};

// The page colour (dark or light) as 0..1 rgb.
function pageColour() {
  const css = getComputedStyle(document.body).backgroundColor;
  const m = css.match(/\d+(\.\d+)?/g);
  if (m && m.length >= 3 && !(m.length >= 4 && Number(m[3]) === 0)) {
    return [Number(m[0]) / 255, Number(m[1]) / 255, Number(m[2]) / 255];
  }
  return document.documentElement.dataset.theme === "light"
    ? [0.945, 0.945, 0.945]
    : [0.12, 0.12, 0.12];
}

export function startOrbScene(canvas, { reducedMotion = false } = {}) {
  const gl = createGachaGl(canvas, null, 1.5, { bg: pageColour() });
  if (!gl) throw new Error("no webgl");
  gl.tune(reducedMotion ? { ...TUNE, flow: 0 } : TUNE);

  const root = document.documentElement;
  const themed = new MutationObserver(() => gl.retheme(pageColour()));
  themed.observe(root, { attributes: true, attributeFilter: ["data-theme", "class"] });

  const look = [0, 0];
  const lookV = [0, 0];
  let pointer = null; // null until the first move; then {x, y} in CSS pixels
  let lastMove = 0;
  let down = false;
  const born = performance.now() / 1000;

  const onPointer = (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    lastMove = performance.now() / 1000;
    if (event.type === "pointerdown") down = true;
  };
  const onUp = () => {
    down = false;
  };
  const onLeave = () => {
    pointer = null;
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerdown", onPointer, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });
  window.addEventListener("pointercancel", onUp, { passive: true });
  document.addEventListener("pointerleave", onLeave);

  const GAZE = [
    [-0.7, 0.2],
    [0.6, 0.35],
    [0.05, -0.1],
    [0.75, -0.15],
    [-0.45, -0.35],
  ];

  let prev = performance.now() / 1000;
  let raf = 0;
  let visible = !document.hidden;
  const onVisible = () => {
    visible = !document.hidden;
  };
  document.addEventListener("visibilitychange", onVisible);

  const frame = () => {
    raf = requestAnimationFrame(frame);
    if (!visible) return;
    const now = performance.now() / 1000;
    const dt = Math.min(now - prev, 1 / 20);
    prev = now;

    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    const r = Math.min(W * 0.46, H * 0.4);
    const cx = W / 2;
    const cy = H * 0.5;

    // Where the eyes look: at the pointer, or about the room when it is still.
    let want;
    const idle = !pointer || now - lastMove > 4;
    if (!idle) {
      want = [
        clamp((pointer.x - cx) / (r * 1.5)),
        clamp(-(pointer.y - cy) / (r * 1.5) - 0.24),
      ];
    } else if (reducedMotion) {
      want = [0, 0];
    } else {
      const g = GAZE[Math.floor(now / 1.4) % GAZE.length];
      want = [g[0] + Math.sin(now * 0.9) * 0.08, g[1] + Math.sin(now * 0.7 + 1.3) * 0.06];
    }
    for (let i = 0; i < 2; i++) {
      lookV[i] += ((want[i] - look[i]) * 90 - lookV[i] * 17) * dt;
      look[i] += lookV[i] * dt;
    }

    const blinkA = now % 3.7;
    const blinkB = (now + 1.1) % 9.3;
    const blink = reducedMotion
      ? 0
      : Math.max(
          Math.exp(-(((blinkA - 0.2) / 0.07) ** 2)),
          Math.exp(-(((blinkB - 0.2) / 0.07) ** 2)),
        );
    const rise = reducedMotion ? 1 : outBack((now - born) / 0.9);
    const breathe = reducedMotion ? 1 : 1 + Math.sin(now * 1.3) * 0.012;
    const press = down ? 0.35 : 0;

    gl.draw({
      time: now % 3600,
      center: [cx, cy + (1 - rise) * r * 0.9 + (reducedMotion ? 0 : Math.sin(now * 0.9) * 3)],
      radius: r * breathe * (0.6 + 0.4 * rise),
      rot: [1, 0, 0, 0, 1, 0, 0, 0, 1],
      look,
      open: (1 - blink * 0.94) * (1 + press * 0.22),
      eyes: smooth(0.25, 0.8, (now - born) / 0.9),
      press,
      flood: 0,
      touch: [0, 0],
      mood: [0, 0, 0],
      lift: 0,
      zoom: 5.4,
      scroll: [0, 0],
      smear: [0, 0],
      bulge: 0.9,
      wall: 0,
      others: 1,
      wallAt: [0, -0.3],
      vapour: 0,
      burst: 0,
      burstAt: [W / 2, H / 2],
      halo: 0,
      card: [W / 2, H / 2],
      cardHalf: 1,
      tilt: [0, 0],
      cardIn: 0,
      cardLit: 0,
    });
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    themed.disconnect();
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("pointerdown", onPointer);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    document.removeEventListener("pointerleave", onLeave);
    document.removeEventListener("visibilitychange", onVisible);
    gl.dispose();
  };
}
