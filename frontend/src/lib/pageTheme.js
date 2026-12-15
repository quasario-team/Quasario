import { TEXT_FONTS } from "./textStyle";

// The design of a page (the same values Laravel accepts in ProfilePage::THEME_* and PageBlock::LOOK_*).

export const THEME_PRESETS = [
  { preset: "classic", name: "Classic", accent: "#1D2F6F", heading_font: "playfair-display", body_font: "app" },
  { preset: "midnight", name: "Midnight", accent: "#FAC748", heading_font: "montserrat", body_font: "app" },
  { preset: "sand", name: "Sand", accent: "#B4561F", heading_font: "lora", body_font: "app" },
  { preset: "ocean", name: "Ocean", accent: "#0369A1", heading_font: "poppins", body_font: "app" },
  { preset: "forest", name: "Forest", accent: "#15803D", heading_font: "merriweather", body_font: "app" },
  { preset: "rose", name: "Rose", accent: "#BE185D", heading_font: "dancing-script", body_font: "app" },
  { preset: "mono", name: "Mono", accent: "#111111", heading_font: "bebas-neue", body_font: "app" },
];

export const DEFAULT_THEME = {
  width: "normal",
  gap: "normal",
  radius: 16,
  base_size: 16,
};

export const WIDTHS = { narrow: "720px", normal: "1040px", wide: "1280px", full: "100%" };
const GAPS = { compact: "20px", normal: "40px", airy: "80px" };

export function fontFamilyOf(key) {
  const font = TEXT_FONTS.find(([id]) => id === key);
  return font && font[0] !== "app" ? font[2] : null;
}

// Colour contrast (WCAG): 4.5 or more is readable for normal text.
function luminance(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? "")) return 0;
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  if (!/^#[0-9a-f]{6}$/i.test(a ?? "") || !/^#[0-9a-f]{6}$/i.test(b ?? "")) return 21;
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// The CSS variables and classes of the page. useBackground = no picture/colour background of its own.
export function themeProps(theme) {
  if (!theme) return { className: "", style: undefined };
  const t = { ...DEFAULT_THEME, ...theme };
  const style = {
    "--pb-width": WIDTHS[t.width] ?? WIDTHS.normal,
    "--pt-gap": GAPS[t.gap] ?? GAPS.normal,
    "--pt-radius": `${t.radius}px`,
    "--pt-base": `${t.base_size}px`,
  };
  if (t.accent) {
    style["--pt-accent"] = t.accent;
    // Dark words on a light main colour, white words on a dark one.
    style["--pt-on-accent"] = luminance(t.accent) > 0.45 ? "#0F1A3D" : "#FFFFFF";
  }
  if (t.text) style["--pt-text"] = t.text;
  if (t.muted) style["--pt-muted"] = t.muted;
  if (t.surface) style["--pt-surface"] = t.surface;
  const heading = fontFamilyOf(t.heading_font);
  const body = fontFamilyOf(t.body_font);
  if (heading) style["--pt-font-head"] = heading;
  if (body) style["--pt-font-body"] = body;
  const className = [
    "pt-on",
    t.accent ? "pt-has-accent" : "",
    t.text ? "pt-has-text" : "",
    `pt-header-${t.header ?? "classic"}`,
    `pt-cards-${t.cards ?? "flat"}`,
  ]
    .filter(Boolean)
    .join(" ");
  return { className, style };
}

// The classes of one section of the page.
export function lookProps(look, bgImage = null) {
  if (!look) return { className: "", style: undefined };
  const className = [
    look.width && look.width !== "normal" ? `bl-w-${look.width}` : "",
    look.bg && look.bg !== "none" ? `bl-bg bl-bg-${look.bg}` : "",
    look.pad && look.pad !== "none" ? `bl-pad-${look.pad}` : "",
    look.align ? `bl-align-${look.align}` : "",
    look.mobile_hidden ? "bl-mhide" : "",
    look.join ? "bl-join" : "",
    look.anim && look.anim !== "none" ? `bl-anim bl-anim-${look.anim}` : "",
    look.hidden ? "bl-hidden" : "",
  ]
    .filter(Boolean)
    .join(" ");
  let style;
  if (look.bg === "custom" && look.color) style = { "--bl-color": look.color };
  if (look.bg === "gradient") {
    const colors = look.colors?.length >= 2 ? look.colors : ["#1D2F6F", "#8390FA"];
    style = { "--bl-color": `linear-gradient(${look.angle ?? 135}deg, ${colors.join(", ")})` };
  }
  if (look.bg === "image" && bgImage) {
    const dim = (look.dim ?? 30) / 100;
    style = { "--bl-color": `linear-gradient(rgba(0,0,0,${dim}), rgba(0,0,0,${dim})), center / cover no-repeat url("${bgImage}")` };
  }
  return { className, style };
}
