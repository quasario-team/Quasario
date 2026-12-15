import L from "leaflet";

// The look of a pin on the map: a small round yellow dot (drawn by CSS, see index.css section 23).
// We use a "divIcon" (a div with a class) instead of the picture pins of Leaflet,
// because those pictures get lost when Vite builds the site.
export const pinIcon = L.divIcon({
  className: "map-pin",
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -12],
});

// Phase 26: the teardrop pins with a round picture inside.
// Black = a profile (a green ring round the picture when it is verified).
// Pink-to-violet = an event. The picture is the profile picture or the event picture.
const DROP_PATH =
  "M22 0C9.8 0 0 9.8 0 22c0 15 22 34 22 34s22-19 22-34C44 9.8 34.2 0 22 0z";
const pinCache = new Map();

function dropIcon(kind, imageUrl, label, verified) {
  const key = `${kind}|${imageUrl ?? ""}|${label ?? ""}|${verified ? 1 : 0}`;
  if (pinCache.has(key)) return pinCache.get(key);
  const safeUrl = imageUrl ? String(imageUrl).replace(/["()\\]/g, "") : "";
  const inner = safeUrl
    ? `<span class="drop-photo" style="background-image:url('${safeUrl}')"></span>`
    : `<span class="drop-photo drop-letter">${String(label ?? "").charAt(0).toUpperCase().replace(/[<>&]/g, "")}</span>`;
  const icon = L.divIcon({
    className: `map-drop map-drop-${kind}${verified ? " map-drop-verified" : ""}`,
    html:
      `<svg viewBox="0 0 44 56" width="44" height="56" aria-hidden="true">` +
      `<defs><linearGradient id="dropEvent" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#ff4fd8"/><stop offset="1" stop-color="#8a2be2"/>` +
      `</linearGradient></defs><path d="${DROP_PATH}"/></svg>` +
      inner,
    iconSize: [44, 56],
    iconAnchor: [22, 56],
    popupAnchor: [0, -50],
  });
  pinCache.set(key, icon);
  return icon;
}

export function profilePinIcon(card) {
  return dropIcon(
    "profile",
    card.display_image,
    card.display_name,
    card.is_verified,
  );
}

export function eventPinIcon(event) {
  return dropIcon("event", event.cover_image ?? event.image, event.name, false);
}
