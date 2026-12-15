// The index title of a section: the one the owner wrote, or the text of a heading.
export function indexTitle(block) {
  const own = String(block.look?.nav ?? "").trim();
  if (own) return own.slice(0, 40);
  if (block.type === "text" && block.layout === "heading") return String(block.body ?? "").replace(/<[^>]+>/g, "").trim().slice(0, 40);
  return "";
}
