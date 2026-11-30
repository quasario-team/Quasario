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
export const verifiedPinIcon = L.divIcon({
  className: "map-pin map-pin-verified",
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -12],
});
