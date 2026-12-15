import { useEffect, useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Remembers where the visitor stood on every page and brings them back to that place:
// browser Back/Forward (by history entry) and the bottom-bar pages (by path).
// Home and Events keep their own place together with their cards (cardCache.js).
const STORE_KEY = "quasario.scroll.v1";
const MAX_ENTRIES = 80;
const OWN_PAGES = new Set(["/", "/events"]);
const TAB_PAGES = new Set([
  "/messages",
  "/profiles",
  "/map",
  "/saved",
  "/notifications",
  "/my-events",
  "/endorsements",
  "/settings",
  "/assistant",
]);
const WAIT_MS = 2500;

function readStore() {
  try {
    return JSON.parse(sessionStorage.getItem(STORE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function writeStore(store) {
  const keys = Object.keys(store);
  keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES)).forEach((k) => delete store[k]);
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    /* storage full or blocked: the place is simply not kept */
  }
}

export function ScrollMemory() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const { key, pathname } = location;
  const fromNav = Boolean(location.state?.fromNav);

  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  }, []);

  // Save the place while the visitor scrolls.
  useEffect(() => {
    if (OWN_PAGES.has(pathname)) return undefined;
    let frame = 0;
    const save = () => {
      frame = 0;
      const store = readStore();
      delete store[`k:${key}`];
      store[`k:${key}`] = window.scrollY;
      delete store[`p:${pathname}`];
      store[`p:${pathname}`] = window.scrollY;
      writeStore(store);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(save);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [key, pathname]);

  // Bring the visitor back to the saved place (or to the top of a new page).
  useLayoutEffect(() => {
    if (OWN_PAGES.has(pathname)) return undefined;
    const store = readStore();
    let target = 0;
    if (navigationType === "POP") target = store[`k:${key}`] ?? 0;
    else if (fromNav && TAB_PAGES.has(pathname)) target = store[`p:${pathname}`] ?? 0;
    // A profile page (My profile in the bottom bar too) always opens at its top: cover and name first.
    if (/^\/p\/\d+$/.test(pathname) && navigationType !== "POP") {
      target = 0;
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }

    window.scrollTo(0, target);
    if (!target) return undefined;

    // The list may still be loading: keep trying until the page is tall enough.
    let stopped = false;
    let frame = 0;
    const started = performance.now();
    const stop = () => {
      stopped = true;
      window.cancelAnimationFrame(frame);
    };
    const step = () => {
      if (stopped) return;
      const room = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, Math.min(target, Math.max(room, 0)));
      if (room >= target || performance.now() - started > WAIT_MS) return;
      frame = window.requestAnimationFrame(step);
    };
    const events = ["wheel", "touchstart", "keydown", "mousedown"];
    events.forEach((name) => window.addEventListener(name, stop, { passive: true, once: true }));
    frame = window.requestAnimationFrame(step);
    return () => {
      stop();
      events.forEach((name) => window.removeEventListener(name, stop));
    };
  }, [key, pathname, navigationType, fromNav]);

  return null;
}
