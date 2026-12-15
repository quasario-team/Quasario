import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import { FaCalendarDays, FaCircleCheck, FaLocationCrosshairs, FaUsers } from "react-icons/fa6";
import {
  Circle,
  CircleMarker,
  AttributionControl,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { readApiError } from "../../api/client";
import { getMapEvents } from "../../api/events";
import { getMapProfiles } from "../../api/publicProfiles";
import { eventPinIcon, profilePinIcon } from "../../components/profile/MapPin";
import { eventDates } from "../../lib/eventDays";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// The map opens on MY place, showing about 1 km around it (never the whole country).
// If the place is not allowed or not found, it opens on Damascus.
const FALLBACK_CENTER = [33.5138, 36.2765];
const START_RADIUS_M = 1000;
const MIN_ZOOM = 10; // you cannot zoom out further than about a city
const MAX_DRAWN = 100; // the nearest pins to the middle of the screen are drawn, no more
const LOCATION_WAIT_MS = 4000;

// Squared distance to the middle of the screen: enough to sort (no need for the real km).
function nearness(pin, center) {
  const dLat = pin.latitude - center.lat;
  const dLng = (pin.longitude - center.lng) * Math.cos((center.lat * Math.PI) / 180);
  return dLat * dLat + dLng * dLng;
}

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
// The place the visitor left on the map (position, zoom, what it shows) comes back on the next visit.
const lastView = { center: null, zoom: null, me: undefined, show: "" };

// A round button inside the map: finds my place now and moves the map to it.
function LocateButton({ onFound }) {
  const map = useMap();
  const wrap = useRef(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // A click on the button must not reach the map (no zoom, no drag).
  useEffect(() => {
    if (wrap.current) {
      L.DomEvent.disableClickPropagation(wrap.current);
      L.DomEvent.disableScrollPropagation(wrap.current);
    }
  }, []);

  function locate() {
    if (!navigator.geolocation || busy) {
      setFailed(true);
      return;
    }
    setBusy(true);
    setFailed(false);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const here = [position.coords.latitude, position.coords.longitude];
        onFound(here);
        map.flyTo(here, Math.max(map.getZoom(), 16), { duration: 0.8 });
        setBusy(false);
      },
      () => {
        setFailed(true);
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  return (
    <div className="leaflet-bottom leaflet-left">
      <div className="leaflet-control locate-control" ref={wrap}>
        {failed && (
          <span className="locate-note" role="status">
            {t("Could not find your place")}
          </span>
        )}
        <button
          type="button"
          className={busy ? "locate-button is-busy" : "locate-button"}
          onClick={locate}
          aria-label={t("Find my place")}
          title={t("Find my place")}
        >
          <FaLocationCrosshairs aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Pins({ filtersKey, showEvents }) {
  const map = useMap();
  const [box, setBox] = useState(() => boxOf(map));
  const [result, setResult] = useState({
    key: null,
    pins: [],
    more: false,
    error: "",
  });

  // "moveend" = the user finished dragging or zooming. We wait 300 ms, so a quick series of moves
  // makes one request, and the pins of the new place replace the old ones (the old ones are dropped).
  const waitRef = useRef(null);
  useMapEvents({
    moveend: () => {
      const at = map.getCenter();
      lastView.center = [at.lat, at.lng];
      lastView.zoom = map.getZoom();
      clearTimeout(waitRef.current);
      waitRef.current = setTimeout(() => setBox(boxOf(map)), 300);
    },
  });
  useEffect(() => () => clearTimeout(waitRef.current), []);

  const requestKey = `${box}|${filtersKey}|${showEvents}`;

  useEffect(() => {
    let current = true; // false when a newer request starts (its answer wins)
    const [south, west, north, east] = box.split(",").map(Number);
    const filters = Object.fromEntries(new URLSearchParams(filtersKey));

    const asking = showEvents
      ? getMapEvents({ south, west, north, east }, { city_id: filters.city_id })
      : getMapProfiles({ south, west, north, east }, filters);
    asking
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
  }, [box, filtersKey, requestKey, showEvents]);

  const loading = result.key !== requestKey;
  // Draw only the nearest pins to the middle of the screen (keeps the map light).
  const middle = map.getCenter();
  const drawn = [...result.pins]
    .sort((a, b) => nearness(a, middle) - nearness(b, middle))
    .slice(0, MAX_DRAWN);

  // The text in the small box on top of the map (no box when all pins are shown).
  let status = null;
  if (loading) status = t("Loading...");
  else if (result.error) status = result.error;
  else if (result.more)
    status = t("Showing {0}. Zoom in to see more.", [drawn.length]);
  else if (result.pins.length === 0)
    status = showEvents
      ? t("No events here. Move or zoom out the map.")
      : t("No service providers here. Move or zoom out the map.");

  return (
    <>
      {status && (
        <div
          className={`map-status${result.error && !loading ? " map-status-error" : ""}`}
          role="status"
        >
          {status}
        </div>
      )}

      {showEvents &&
        drawn.map((pin) => (
          <Marker
            key={`event-${pin.id}`}
            position={[pin.latitude, pin.longitude]}
            icon={eventPinIcon(pin)}
          >
            <Popup>
              <div className="map-popup">
                <p className="result-name">{pin.name}</p>
                <p className="result-job">
                  {eventDates(pin.start_date, pin.end_date)}
                </p>
                <p className="map-popup-city">{pin.city.name}</p>
                <NavLink
                  className="btn btn-primary map-popup-button"
                  to={`/events/${pin.id}`}
                >
                  {t("Open event")}
                </NavLink>
              </div>
            </Popup>
          </Marker>
        ))}
      {!showEvents &&
        drawn.map((pin) => (
        <Marker
          key={pin.id}
          position={[pin.latitude, pin.longitude]}
          icon={profilePinIcon(pin)}
        >
          {/* The small window when a pin is clicked. */}
          <Popup>
            <div className="map-popup">
              <p className="result-name">
                {pin.display_name}
                {pin.is_verified && (
                  <FaCircleCheck
                    className="verified-badge"
                    title={t("Verified")}
                  />
                )}
              </p>
              <p className="result-job">{pin.job_title.name}</p>
              <p className="map-popup-city">{pin.city.name}</p>
              <NavLink
                className="btn btn-primary map-popup-button"
                to={`/p/${pin.id}`}
              >
                {t("Open profile")}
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
  // A page of a profile or an event sends its place here (?lat=..&lng=..): the map opens on it.
  const [firstParams] = useSearchParams();
  const [focus] = useState(() => {
    const lat = parseFloat(firstParams.get("lat"));
    const lng = parseFloat(firstParams.get("lng"));
    return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
  });
  // me: null = still looking for my place; false = not available; [lat, lng] = found.
  const [me, setMe] = useState(() =>
    lastView.me !== undefined
      ? lastView.me
      : focus || !navigator.geolocation
        ? false
        : null,
  );
  useEffect(() => {
    if (focus || !navigator.geolocation || lastView.me !== undefined) return undefined;
    const timer = setTimeout(() => setMe((now) => (now === null ? false : now)), LOCATION_WAIT_MS);
    navigator.geolocation.getCurrentPosition(
      (position) =>
        setMe((lastView.me = [position.coords.latitude, position.coords.longitude])),
      () => setMe((lastView.me = false)),
      { enableHighAccuracy: false, timeout: LOCATION_WAIT_MS, maximumAge: 300000 },
    );
    return () => clearTimeout(timer);
  }, []);
  const center = me || FALLBACK_CENTER;
  const startBounds = L.latLng(center[0], center[1]).toBounds(START_RADIUS_M * 2);
  const [searchParams, setSearchParams] = useSearchParams();
  const showEvents = searchParams.get("show") === "events";
  const [leftOn] = useState(() => lastView.show);
  useEffect(() => {
    lastView.show = showEvents ? "events" : "";
  }, [showEvents]);
  // Coming back through the bottom bar: show again what the visitor was looking at.
  useEffect(() => {
    if (leftOn === "events") setSearchParams({ show: "events" }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
          aria-label={t("Back to search")}
        >
          ←
        </button>
        <h1>{t("Map")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {/* Phase 26: the profiles (black pins) or the events (violet pins). */}
      <div
        className="view-switch"
        role="group"
        aria-label={t("What to show on the map")}
      >
        <button
          type="button"
          className={showEvents ? "view-option" : "view-option is-on"}
          aria-pressed={!showEvents}
          onClick={() => {
            const next = new URLSearchParams(searchParams);
            next.delete("show");
            setSearchParams(next);
          }}
        >
          <FaUsers aria-hidden="true" /> {t("Profiles")}
        </button>
        <button
          type="button"
          className={showEvents ? "view-option is-on" : "view-option"}
          aria-pressed={showEvents}
          onClick={() => {
            const next = new URLSearchParams(searchParams);
            next.set("show", "events");
            setSearchParams(next);
          }}
        >
          <FaCalendarDays aria-hidden="true" /> {t("Events")}
        </button>
      </div>

      {filtersKey && !showEvents && (
        <p className="home-hello">
          {t("Showing your search filters.")}{" "}
          <NavLink className="link-button" to="/map">
            {t("Show everyone")}
          </NavLink>
        </p>
      )}

      <div className="map-box">
        {me === null ? (
          <div className="map-status" role="status">
            {t("Finding your place...")}
          </div>
        ) : (
        <MapContainer
          attributionControl={false}
          {...(focus
            ? { center: focus, zoom: 16 }
            : lastView.center
              ? { center: lastView.center, zoom: lastView.zoom }
              : { bounds: startBounds })}
          minZoom={MIN_ZOOM}
          className="map-view"
        >
          {me && (
            <>
              <Circle
                center={me}
                radius={START_RADIUS_M}
                pathOptions={{ color: "#fac748", weight: 1, fillOpacity: 0.05, interactive: false }}
              />
              <CircleMarker
                center={me}
                radius={7}
                pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#2f80ed", fillOpacity: 1 }}
              />
            </>
          )}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Pins
            key={showEvents ? "events" : "profiles"}
            filtersKey={filtersKey}
            showEvents={showEvents}
          />
          <AttributionControl position="bottomright" prefix={false} />
          <LocateButton onFound={(here) => setMe((lastView.me = here))} />
        </MapContainer>
        )}
      </div>
    </div>
  );
}
