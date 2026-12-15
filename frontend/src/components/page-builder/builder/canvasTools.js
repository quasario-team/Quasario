import { t } from "../../../i18n/i18n";

// The ids of the layers of a free block, and the board a new free block starts with.
let counter = 0;
export function newId() {
  counter += 1;
  return `l${Date.now().toString(36)}${counter}`;
}

export function defaultCanvas() {
  return {
    ratio: "16:9",
    bg: { kind: "gradient", colors: ["#1D2F6F", "#8390FA"], angle: 135 },
    layers: [
      { id: newId(), kind: "text", text: t("Your big title"), x: 8, y: 28, w: 64, h: 22, size: 6, color: "#FFFFFF", weight: 900, align: "start", font: "app" },
      { id: newId(), kind: "text", text: t("Drag me, resize me, turn me."), x: 8, y: 54, w: 56, h: 12, size: 2.4, color: "#E6E8FF", weight: 400, align: "start", font: "app" },
    ],
  };
}
