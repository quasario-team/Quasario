import "leaflet/dist/leaflet.css";
import { FaMap } from "react-icons/fa6";
import { NavLink } from "react-router-dom";
import { AttributionControl, MapContainer, Marker, TileLayer } from "react-leaflet";
import { t } from "../../i18n/i18n";
import { pinIcon } from "./MapPin";

// A small map with ONE pin: where the place of a provider is (on his public page).
// The mouse wheel does not zoom it, so scrolling the page does not get stuck on the map.
// kind = "event" opens the map page on the events pins, otherwise on the profiles pins.
export function LocationMap({ latitude, longitude, kind = "profile" }) {
  return (
    <div className="map-box map-box-small">
      <MapContainer
          attributionControl={false}
        center={[latitude, longitude]}
        zoom={15}
        scrollWheelZoom={false}
        className="map-view"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[latitude, longitude]} icon={pinIcon} />
        <AttributionControl position="bottomright" prefix={false} />
        </MapContainer>
      <NavLink
        className="map-open-full"
        to={`/map?lat=${latitude}&lng=${longitude}${kind === "event" ? "&show=events" : ""}`}
      >
        <FaMap aria-hidden="true" />
        <span>{t("Open on the map")}</span>
      </NavLink>
    </div>
  );
}
