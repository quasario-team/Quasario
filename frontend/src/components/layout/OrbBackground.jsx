import { useEffect, useRef, useState } from "react";

// The "spin to reveal" orb behind the assistant page; its eyes follow the pointer or the finger.
// Three files of the scene load only when this shows, and nothing shows if WebGL is off.
export function OrbBackground() {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stop = null;
    let cancelled = false;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    import("../../scenes/orb/orbScene")
      .then(({ startOrbScene }) => {
        if (cancelled || !canvasRef.current) return;
        stop = startOrbScene(canvasRef.current, { reducedMotion });
        setReady(true);
      })
      .catch(() => {
        // No WebGL: the page keeps its plain background.
      });

    return () => {
      cancelled = true;
      if (stop) stop();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={ready ? "orb-background is-ready" : "orb-background"}
      aria-hidden="true"
    />
  );
}
