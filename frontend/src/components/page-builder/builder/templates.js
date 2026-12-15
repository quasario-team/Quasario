import { t } from "../../../i18n/i18n";

// Single elements of the library (pictures, video and sound are added by their own buttons).
export function simpleElements() {
  return [
    { key: "heading", name: t("Heading"), block: { type: "text", layout: "heading", body: t("A new title") } },
    { key: "text", name: t("Paragraph"), block: { type: "text", layout: "normal", body: t("Write your text here.") } },
    { key: "quote", name: t("Quote"), block: { type: "text", layout: "quote", body: t("A sentence worth reading twice.") } },
    { key: "button", name: t("Button"), block: { type: "button", layout: "primary", body: t("Contact me"), data: { url: "/" } } },
    { key: "pictures", name: t("Pictures"), block: { type: "images", layout: "cards" } },
    { key: "prices", name: t("Prices"), block: { type: "prices", layout: "list", data: { heading: null, rows: [{ label: t("Service"), note: null, price: "", featured: false }] } } },
    { key: "faq", name: t("Questions"), block: { type: "faq", layout: "list", data: { rows: [{ label: t("A question?"), note: t("The answer."), price: null, featured: false }] } } },
    { key: "stats", name: t("Numbers"), block: { type: "stats", layout: "row", data: { rows: [{ label: t("Clients"), price: "100+", note: null, featured: false }] } } },
    { key: "divider", name: t("Divider"), block: { type: "divider", layout: "line" } },
  ];
}
