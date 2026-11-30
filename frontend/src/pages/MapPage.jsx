import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { FaCircleCheck } from "react-icons/fa6";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { readApiError } from "../api/client";
import { getMapProfiles } from "../api/publicProfiles";
import { pinIcon, verifiedPinIcon } from "../components/MapPin";
import { messageFor } from "../messages";

// Syria in the middle of the screen when the map opens.
const START_CENTER = [34.8, 38.5];
const START_ZOOM = 7;

// The same filters as the home page, read from the address (/map?q=...&city_id=2).
const FILTER_NAMES = ["q", "city_id", "job_category_id", "job_title_id"];

// The 4 sides of the map on the screen, as one short text (it changes when the map moves).
function boxOf(map) {
  const bounds = map.getBounds();
  return [
    bounds.getSouth(),
    bounds.getWest(),
    bounds.getNorth(),
    bounds.getEast(),
  ]
    .map((number) => number.toFixed(4))
    .join(",");
}

// Lives INSIDE the map: asks Laravel for the pins every time the map stops moving.
function Pins({ filtersKey }) {
  const map = useMap();
  const [box, setBox] = useState(() => boxOf(map));
  const [result, setResult] = useState({
    key: null,
    pins: [],
    more: false,
    error: "",
  });

  // "moveend" = the user finished dragging or zooming.
  useMapEvents({ moveend: () => setBox(boxOf(map)) });

  const requestKey = `${box}|${filtersKey}`;

  useEffect(() => {
    let current = true; // false when a newer request starts (its answer wins)
    const [south, west, north, east] = box.split(",").map(Number);
    const filters = Object.fromEntries(new URLSearchParams(filtersKey));

    getMapProfiles({ south, west, north, east }, filters)
      .then(
        ({ pins, more }) =>
          current && setResult({ key: requestKey, pins, more, error: "" }),
      )
      .catch(
        (error) =>
          current &&
          setResult({
            key: requestKey,
            pins: [],
            more: false,
            error: messageFor(readApiError(error).code),
          }),
      );

    return () => {
      current = false;
    };
  }, [box, filtersKey, requestKey]);

  const loading = result.key !== requestKey;

  // The text in the small box on top of the map.
  let status = `${result.pins.length} on this part of the map`;
  if (loading) status = "Loading...";
  else if (result.error) status = result.error;
  else if (result.more)
    status = `Showing ${result.pins.length}. Zoom in to see more.`;
  else if (result.pins.length === 0)
    status = "No service providers here. Move or zoom out the map.";

  return (
    <>
      <div
        className={`map-status${result.error && !loading ? " map-status-error" : ""}`}
        role="status"
      >
        {status}
      </div>

      {result.pins.map((pin) => (
        <Marker
          key={pin.id}
          position={[pin.latitude, pin.longitude]}
          icon={pin.is_verified ? verifiedPinIcon : pinIcon}
        >
          {/* The small window when a pin is clicked. */}
          <Popup>
            <div className="map-popup">
              <p className="result-name">
                {pin.display_name}
                {pin.is_verified && (
                  <FaCircleCheck className="verified-badge" title="Verified" />
                )}
              </p>
              <p className="result-job">{pin.job_title.name}</p>
              <p className="map-popup-city">{pin.city.name}</p>
              <NavLink
                className="btn btn-primary map-popup-button"
                to={`/p/${pin.id}`}
              >
                Open profile
              </NavLink>
            </div>
          </Popup>
        </Marker>
      ))}
    </>
  );
}

// The map page (phase 3, feature 12): the service providers on a map. No sign in needed.
// Leaflet draws the map; the pictures of the streets come free from OpenStreetMap (no key needed).
export function MapPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Only the filters the visitor chose, as a short text (e.g. "q=nagar&city_id=2").
  const chosen = new URLSearchParams();
  FILTER_NAMES.forEach((name) => {
    if (searchParams.get(name)) chosen.set(name, searchParams.get(name));
  });
  const filtersKey = chosen.toString();

  return (
    <div className="app-page app-page-wide">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate(`/?${filtersKey}`)}
          aria-label="Back to search"
        >
          ←
        </button>
        <h1>Map</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {filtersKey && (
        <p className="home-hello">
          Showing your search filters.{" "}
          <NavLink className="link-button" to="/map">
            Show everyone
          </NavLink>
        </p>
      )}

      <div className="map-box">
        <MapContainer
          center={START_CENTER}
          zoom={START_ZOOM}
          className="map-view"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Pins filtersKey={filtersKey} />
        </MapContainer>
      </div>
    </div>
  );
}
