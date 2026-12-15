// Phase 19: light mode and dark mode.
// The colors are CSS variables (index.css, section 1 and section 46),
// so changing data-theme on the html tag changes the whole site at once.
const THEME_KEY = "quasario-theme";

// "dark" or "light". The first time, it follows the setting of the device.
export function currentTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // The browser does not keep it: use the device setting.
  }
  return window.matchMedia?.("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

export function applyTheme(theme = currentTheme()) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="color-scheme"]')
    ?.setAttribute("content", theme);
}

export function setTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Not kept, but it still changes for this visit.
  }
  applyTheme(theme);
}
