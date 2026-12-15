import { useEffect, useRef } from "react";
import { useLocation, useSearchParams } from "react-router-dom";

// The white 3D city is ONE fixed backdrop of the frame shared by Home and Events (PlanetLayout).
// Going Home <-> Events only changes the page in front of it: the canvas, the renderer and the
// data are kept in this module for the whole session (no new download, no restart, no flash).
// Three.js and the data load only when the backdrop first shows; nothing shows without WebGL.
// Home: scrolling pushes the camera in (the dive). Events: the same, it looks like Home.
let cityCanvas = null;
let cityScene = null;
let cityLoading = null;
let currentHost = null;

function ensureCity() {
  if (!cityCanvas) {
    cityCanvas = document.createElement("canvas");
    cityCanvas.className = "landing-city";
    cityCanvas.setAttribute("aria-hidden", "true");
  }
  if (cityScene || cityLoading) return;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  cityLoading = Promise.all([
    import("../../scenes/city/cityScene"),
    import("../../scenes/city/data/chicago-buildings.json"),
    import("../../scenes/city/data/chicago-roads.json"),
  ])
    .then(([{ startCityScene }, buildings, roads]) => {
      cityScene = startCityScene(cityCanvas, {
        buildings: buildings.default,
        roads: roads.default,
        reducedMotion,
      });
      cityCanvas.classList.add("is-ready");
      currentHost?.onReady?.();
    })
    .catch(() => {
      cityLoading = null;
    });
}

export function CityBackdrop() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const onEvents = pathname === "/events";
  const show = onEvents || (pathname === "/" && params.get("view") !== "nearest");
  const hostRef = useRef(null);
  const diveRef = useRef(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!show || !host) return undefined;
    ensureCity();
    host.appendChild(cityCanvas);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const apply = (value) => {
      diveRef.current = value;
      host.style.setProperty("--dive", value.toFixed(4));
      // Once the list covers the screen the city is hidden: it never peeks out from below.
      host.classList.toggle("is-covered", value >= 0.98);
      cityScene?.setProgress(value);
    };
    const update = () => {
      frame = 0;
      if (reduced) return apply(0);
      apply(Math.min(1, Math.max(0, window.scrollY / Math.max(1, window.innerHeight))));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const mine = { onReady: () => cityScene?.setProgress(diveRef.current) };
    currentHost = mine;
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      if (currentHost === mine) currentHost = null;
      if (cityCanvas.parentNode === host) host.removeChild(cityCanvas);
    };
  }, [show]);

  if (!show) return null;
  return (
    <div
      className="city-backdrop"
      aria-hidden="true"
      ref={hostRef}
    />
  );
}
