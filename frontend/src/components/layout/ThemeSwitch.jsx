import { useState } from "react";
import { t } from "../../i18n/i18n";
import { currentTheme, setTheme } from "../../i18n/theme";

// The light / dark switch: a landscape (windmill, hills, trees) that turns from day
// (orange sky, sun) to night (purple sky, stars, moon). Drawn with SVG, no pictures to load.
export function ThemeSwitch() {
  const [theme, setThemeNow] = useState(currentTheme);
  const dark = theme === "dark";

  function toggle() {
    const next = dark ? "light" : "dark";
    setTheme(next);
    setThemeNow(next);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={t("Dark mode")}
      title={dark ? t("Light mode") : t("Dark mode")}
      className={dark ? "theme-switch is-dark" : "theme-switch"}
      onClick={toggle}
    >
      <svg
        className="theme-switch-scene theme-switch-day"
        viewBox="0 0 200 100"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ts-day-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fb7a12" />
            <stop offset="1" stopColor="#fdc12e" />
          </linearGradient>
        </defs>
        <rect width="200" height="100" fill="url(#ts-day-sky)" />
        <ellipse cx="128" cy="26" rx="20" ry="7" fill="#ffc572" />
        <ellipse cx="146" cy="30" rx="14" ry="6" fill="#ffc572" />
        <path d="M0 78 Q50 52 110 70 T200 56 V100 H0Z" fill="#7cbf26" />
        <path d="M60 100 Q100 74 130 66 Q170 56 200 58 V100Z" fill="#a6dd3a" />
        <path d="M95 100 Q110 80 150 78 L200 70 V100Z" fill="#d8f56a" />
        <path d="M140 84 L148 60 L156 84Z" fill="#0f6b0a" />
        <circle cx="178" cy="62" r="8" fill="#0f6b0a" />
        <rect x="177" y="68" width="2.5" height="10" fill="#7a3d1c" />
        <path d="M124 78 L127 52 L131 52 L134 78Z" fill="#c78b5a" />
        <path d="M129 52 L127 36 L131 36Z M129 52 L145 50 L145 54Z M129 52 L113 54 L113 50Z"
          fill="#8a1313" />
      </svg>
      <svg
        className="theme-switch-scene theme-switch-night"
        viewBox="0 0 200 100"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ts-night-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4c1fa8" />
            <stop offset="1" stopColor="#c7a8ff" />
          </linearGradient>
        </defs>
        <rect width="200" height="100" fill="url(#ts-night-sky)" />
        <circle cx="30" cy="16" r="2.4" fill="#fff" />
        <circle cx="84" cy="28" r="2" fill="#fff" />
        <circle cx="64" cy="10" r="1.6" fill="#fff" />
        <circle cx="14" cy="52" r="1.8" fill="#fff" />
        <path d="M0 80 Q50 58 110 72 T200 62 V100 H0Z" fill="#262a5c" />
        <path d="M60 100 Q100 80 150 76 L200 70 V100Z" fill="#1c1f46" />
        <path d="M34 82 L40 56 L46 82Z" fill="#2d1275" />
        <path d="M58 86 L65 62 L72 86Z" fill="#7e57ff" />
        <circle cx="96" cy="72" r="8" fill="#d9ccff" />
        <path d="M18 82 L22 44 L26 44 L30 82Z" fill="#241a5c" />
        <path d="M24 44 L20 26 L28 26Z M24 44 L42 40 L42 48Z M24 44 L8 48 L8 40Z"
          fill="#7e57ff" />
      </svg>
      <span className="theme-switch-knob" aria-hidden="true">
        <span className="theme-switch-crater theme-switch-crater-a" />
        <span className="theme-switch-crater theme-switch-crater-b" />
        <span className="theme-switch-crater theme-switch-crater-c" />
      </span>
    </button>
  );
}
