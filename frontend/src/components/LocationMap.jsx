import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import { pinIcon } from "./MapPin";

// A small map with ONE pin: where the place of a provider is (on his public page).
// The mouse wheel does not zoom it, so scrolling the page does not get stuck on the map.
export function LocationMap({ latitude, longitude }) {
  return (
    <div className="map-box map-box-small">
      <MapContainer
        center={[latitude, longitude]}
        zoom={15}
        scrollWheelZoom={false}
        className="map-view"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[latitude, longitude]} icon={pinIcon} />
      </MapContainer>
    </div>
  );
}
