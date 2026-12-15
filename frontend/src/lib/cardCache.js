// Phase 27: the cards of the Home and Events pages are kept in memory, so going from one
// page to the other (and back) shows them at once, in the same order and at the same
// scroll place, instead of loading them again. Keyed by the filters (query), not by the path.
// The memory is cleared when the page is reloaded; an entry also expires after a few minutes.

const LIFE_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 12;
const store = new Map();
let seedBox = null;

function fresh(entry) {
  return entry && Date.now() - entry.at < LIFE_MS;
}

export function readCards(kind, key) {
  const entry = store.get(`${kind}|${key}`);
  if (!fresh(entry)) {
    store.delete(`${kind}|${key}`);
    return null;
  }
  return entry;
}

export function saveCards(kind, key, patch) {
  const id = `${kind}|${key}`;
  const old = store.get(id);
  store.delete(id); // re-insert = the newest one
  store.set(id, { scroll: 0, ...(fresh(old) ? old : {}), ...patch, at: fresh(old) && !patch.cards ? old.at : Date.now() });
  while (store.size > MAX_ENTRIES) store.delete(store.keys().next().value);
}

// The random order of the home cards stays the same while the cards are kept.
export function homeSeed() {
  if (!seedBox || Date.now() - seedBox.at > LIFE_MS) {
    seedBox = { value: Math.floor(Math.random() * 2000000000) + 1000000, at: Date.now() };
  }
  return seedBox.value;
}

// Remember the scroll place of the page (called while the visitor scrolls).
let restoring = false; // while the place is being brought back, the clamped scroll must not be saved

export function rememberScroll(kind, key) {
  if (restoring) return;
  const entry = store.get(`${kind}|${key}`);
  if (entry) entry.scroll = window.scrollY;
}

// Bring the page back to the saved place. The cards may still be laying out (masonry, images),
// so keep trying until the page is tall enough, or the visitor scrolls by themselves.
export function restoreScroll(target) {
  if (!target) return () => {};
  restoring = true;
  let stopped = false;
  let frame = 0;
  const started = performance.now();
  const events = ["wheel", "touchstart", "keydown", "mousedown"];
  const finish = () => {
    stopped = true;
    restoring = false;
    window.cancelAnimationFrame(frame);
    events.forEach((name) => window.removeEventListener(name, finish));
  };
  const step = () => {
    if (stopped) return;
    const room = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.min(target, Math.max(room, 0)));
    if ((room >= target && Math.abs(window.scrollY - target) < 2) || performance.now() - started > 3000) {
      finish();
      return;
    }
    frame = window.requestAnimationFrame(step);
  };
  events.forEach((name) => window.addEventListener(name, finish, { passive: true, once: true }));
  step();
  return finish;
}

// Load the other page's first cards while the browser is idle.
export function whenIdle(task) {
  const run = () => task();
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}

// Pictures already shown stay in memory (a strong reference to the loaded image), so going to
// another section and back shows them at once instead of fetching them again.
const MAX_PHOTOS = 400;
const photos = new Map();

export function isPhotoKept(url) {
  return photos.has(url);
}

export function keepPhoto(url) {
  if (!url || photos.has(url)) return;
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  photos.set(url, image);
  if (photos.size > MAX_PHOTOS) photos.delete(photos.keys().next().value);
}
