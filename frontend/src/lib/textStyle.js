// Phase 27: the look of a text block (the same values Laravel accepts in PageBlock::STYLE_*).

export const TEXT_FONTS = [
  ["app", "App font", 'inherit'],
  ["arabic", "Cairo", '"Cairo", "Inter", sans-serif'],
  ["serif", "Serif", 'Georgia, "Times New Roman", serif'],
  ["mono", "Mono", 'ui-monospace, "Cascadia Code", Consolas, monospace'],
  ["rounded", "Rounded", '"Trebuchet MS", "Segoe UI", sans-serif'],
  ["display", "Display", 'Impact, "Arial Black", sans-serif'],
  ["hand", "Handwriting", '"Segoe Script", "Brush Script MT", cursive'],
  ["playfair-display", "Playfair Display", '"Playfair Display", "Cairo", serif', "Latin"],
  ["lora", "Lora", '"Lora", "Cairo", serif', "Latin"],
  ["merriweather", "Merriweather", '"Merriweather", "Cairo", serif', "Latin"],
  ["montserrat", "Montserrat", '"Montserrat", "Cairo", sans-serif', "Latin"],
  ["oswald", "Oswald", '"Oswald", "Cairo", sans-serif', "Latin"],
  ["dancing-script", "Dancing Script", '"Dancing Script", "Cairo", cursive', "Latin"],
  ["caveat", "Caveat", '"Caveat", "Cairo", cursive', "Latin"],
  ["jetbrains-mono", "JetBrains Mono", '"JetBrains Mono", "Cairo", monospace', "Latin"],
  ["poppins", "Poppins", '"Poppins", "Cairo", sans-serif', "Latin"],
  ["bebas-neue", "Bebas Neue", '"Bebas Neue", "Cairo", sans-serif', "Latin"],
  ["pacifico", "Pacifico", '"Pacifico", "Cairo", cursive', "Latin"],
  ["lobster", "Lobster", '"Lobster", "Cairo", cursive', "Latin"],
  ["righteous", "Righteous", '"Righteous", "Cairo", sans-serif', "Latin"],
  ["anton", "Anton", '"Anton", "Cairo", sans-serif', "Latin"],
  ["abril-fatface", "Abril Fatface", '"Abril Fatface", "Cairo", serif', "Latin"],
  ["noto-naskh-arabic", "Noto Naskh Arabic", '"Noto Naskh Arabic", "Cairo", serif', "Arabic"],
  ["noto-kufi-arabic", "Noto Kufi Arabic", '"Noto Kufi Arabic", "Cairo", sans-serif', "Arabic"],
  ["reem-kufi", "Reem Kufi", '"Reem Kufi", "Cairo", sans-serif', "Arabic"],
  ["changa", "Changa", '"Changa", "Cairo", sans-serif', "Arabic"],
  ["el-messiri", "El Messiri", '"El Messiri", "Cairo", sans-serif', "Arabic"],
  ["lemonada", "Lemonada", '"Lemonada", "Cairo", cursive', "Arabic"],
  ["mada", "Mada", '"Mada", "Cairo", sans-serif', "Arabic"],
  ["markazi-text", "Markazi Text", '"Markazi Text", "Cairo", serif', "Arabic"],
  ["baloo-bhaijaan-2", "Baloo Bhaijaan 2", '"Baloo Bhaijaan 2", "Cairo", sans-serif', "Arabic"],
  ["tajawal", "Tajawal", '"Tajawal", "Cairo", sans-serif', "Arabic"],
  ["almarai", "Almarai", '"Almarai", "Cairo", sans-serif', "Arabic"],
  ["amiri", "Amiri", '"Amiri", "Cairo", serif', "Arabic"],
  ["aref-ruqaa", "Aref Ruqaa", '"Aref Ruqaa", "Cairo", cursive', "Arabic"],
  ["rakkas", "Rakkas", '"Rakkas", "Cairo", sans-serif', "Arabic"],
  ["scheherazade-new", "Scheherazade New", '"Scheherazade New", "Cairo", serif', "Arabic"],
  ["lateef", "Lateef", '"Lateef", "Cairo", serif', "Arabic"],
  ["harmattan", "Harmattan", '"Harmattan", "Cairo", serif', "Arabic"],
];

export const GRADIENT_KINDS = [
  ["linear", "Linear"],
  ["flow", "Flow"],
  ["conic", "Conic"],
];

export const TEXT_ALIGNS = [
  ["start", "Start"],
  ["center", "Center"],
  ["end", "End"],
];

export const REVEAL_KINDS = [
  ["none", "None"],
  ["words", "Words"],
  ["chars", "Letters"],
];

export const REVEAL_MODES = [
  ["scrub", "While scrolling"],
  ["enter", "When shown"],
];

export const REVEAL_EFFECTS = [
  ["fade", "Fade"],
  ["rise", "Rise"],
  ["scale", "Scale"],
  ["flip", "Flip"],
];

export const DEFAULT_TEXT_STYLE = {
  reveal: "none",
  reveal_mode: "scrub",
  reveal_effect: "fade",
  preset: "plain",
  gradient: false,
  colors: ["#5227FF", "#FF9FFC", "#B497CF"],
  variant: "linear",
  speed: 8,
  angle: 90,
  glow: 0,
  color: null,
  font: "app",
  size: null,
  bold: false,
  italic: false,
  underline: false,
  align: "start",
};

export function fullStyle(style) {
  return { ...DEFAULT_TEXT_STYLE, ...(style ?? {}) };
}

// The plain CSS part (the gradient itself is drawn by GradientText).
export function styleCss(style) {
  if (!style) return undefined;
  const s = fullStyle(style);
  const font = TEXT_FONTS.find(([id]) => id === s.font);
  const css = { textAlign: s.align };
  if (font && font[0] !== "app") css.fontFamily = font[2];
  if (s.size) css.fontSize = `${s.size}px`;
  if (s.bold) css.fontWeight = 800;
  if (s.italic) css.fontStyle = "italic";
  if (s.underline) css.textDecoration = "underline";
  if (!s.gradient && s.color) css.color = s.color;
  return css;
}
