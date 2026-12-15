import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import {
  AttributionControl,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { messageFor } from "../../lib/messages";
import { pinIcon } from "./MapPin";
import { t } from "../../i18n/i18n";

// Syria in the middle of the map when there is no place yet.
const SYRIA_CENTER = [34.8, 38.5];

// Lives INSIDE the map: a click on the map gives the place of the click.
function ClickToPick({ onPick }) {
  useMapEvents({
    click: (event) => onPick(event.latlng.lat, event.latlng.lng),
  });
  return null;
}

// Lives INSIDE the map: moves the map to a point (when the page opens or after "Use my current location").
function MoveTo({ focus }) {
  const map = useMap();
  useEffect(() => {
    if (focus) map.setView([focus.latitude, focus.longitude], 15);
  }, [map, focus]);
  return null;
}

// Choose ONE place on a map (phase 7: where the event happens).
// latitude / longitude = numbers, or null when nothing is chosen yet.
// onPick(latitude, longitude) is called after a click, a drag of the pin, or "Use my current location".
// error = an error code to show under the map (or empty).
export function PlacePicker({ latitude, longitude, onPick, error }) {
  const hasPoint = latitude != null && longitude != null;
  // Move the map only once at the start (to the saved place) and after "Use my current location".
  const [focus, setFocus] = useState(hasPoint ? { latitude, longitude } : null);
  const [browserError, setBrowserError] = useState("");

  // Ask the browser where we are (it shows "Allow location?" to the user).
  function useMyLocation() {
    setBrowserError("");
    if (!navigator.geolocation) {
      setBrowserError("locationNotAvailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const place = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        onPick(place.latitude, place.longitude);
        setFocus(place);
      },
      () => setBrowserError("locationNotAvailable"),
    );
  }

  const shownError = error || browserError;

  return (
    <div className="field">
      <span className="label">{t("Place")}</span>
      <span className="field-hint">
        {t("Click the map to put the pin, or drag the pin to move it.")}
      </span>
      <button className="btn btn-outline" type="button" onClick={useMyLocation}>
        {t("Use my current location")}
      </button>
      <div className="map-box map-box-picker">
        <MapContainer
          attributionControl={false}
          center={hasPoint ? [latitude, longitude] : SYRIA_CENTER}
          zoom={hasPoint ? 15 : 7}
          scrollWheelZoom={false}
          className="map-view"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickToPick onPick={onPick} />
          <MoveTo focus={focus} />
          {hasPoint && (
            <Marker
              position={[latitude, longitude]}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend: (event) => {
                  const place = event.target.getLatLng();
                  onPick(place.lat, place.lng);
                },
              }}
            />
          )}
          <AttributionControl position="bottomright" prefix={false} />
        </MapContainer>
        {!hasPoint && (
          <div className="map-status">
            {t("Click the map to choose the place")}
          </div>
        )}
      </div>
      {shownError && (
        <span className="field-error">{messageFor(shownError)}</span>
      )}
    </div>
  );
}
