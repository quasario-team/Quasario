import { placeName } from "../../api/areas";
import { FiMapPin } from "react-icons/fi";
import { useEffect, useRef, useState } from "react";
import { FaCircleCheck, FaStar } from "react-icons/fa6";
import { NavLink } from "react-router-dom";
import { readApiError } from "../../api/client";
import { getNearestPage } from "../../api/publicProfiles";
import { t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";
import { MessageButton } from "./MessageButton";

// Phase 20 (Figma "Quasario-Nearest"): the visitor is the sun at the edge of the screen,
// and the nearest service providers turn around it: the nearer, the closer to the sun.
// Phase 26: 10 at a time. Scrolling to the end (sideways on a computer, down on a phone)
// brings the next 10, farther away.

// The chips above the system: one distance (or none) + "Verified only".
const DISTANCES = [
  { km: 3, label: "≤ 3 km" },
  { km: 5, label: "≤ 5 km" },
  { km: null, label: "Nearest 10" },
];

// How many planets one screen width (or height on a phone) holds.
const PER_SCREEN = 10;

// Where each planet sits between the two edges of the box (-1 = one edge, 1 = the other),
// so they do not sit on each other or on the distance of an orbit.
const SIDES = [-0.55, 0.5, -0.15, 0.75, -0.85, 0.2, -0.4, 0.9, -0.75, 0.45];

// Where the browser says we are now.
function readPlace() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("no geolocation"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: Number(position.coords.latitude.toFixed(6)),
          longitude: Number(position.coords.longitude.toFixed(6)),
        }),
      reject,
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  });
}

// The visible width of the box (it changes with the screen).
function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry.contentRect.width)),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

// The place of every planet. Wide screen: the sun is on the start edge (left, or right in Arabic)
// and the planets go to the other side; the space gets wider than the screen when there are more.
// Narrow screen (phone): the sun is at the top, the planets go down and the space gets taller.
function layout(count, width, more) {
  const phone = width < 700;
  const screen = phone ? 620 : 560; // the height of one screen of the system
  const sun = phone ? 120 : 165; // the radius of the sun
  const first = sun + (phone ? 60 : 85); // the orbit of number 1
  const screenLast = phone ? screen - 50 : Math.max(first + 60, width - 90);
  const step = (screenLast - first) / (PER_SCREEN - 1);
  const end = first + step * Math.max(0, count - 1);
  // Room after the last planet for the "loading more" sign.
  const extra = more ? (phone ? 110 : 150) : 0;

  const spaceWidth = phone ? width : Math.max(width, end + 90 + extra);
  const height = phone ? Math.max(screen, end + 50 + extra) : screen;

  const planets = Array.from({ length: count }, (_, index) => {
    const radius = first + step * index;
    // How far to the side a planet may go without leaving the box.
    const room = phone ? width / 2 - 44 : height / 2 - 80;
    const limit = (Math.asin(Math.min(1, room / radius)) * 180) / Math.PI;
    const angle = (SIDES[index % SIDES.length] * limit * Math.PI) / 180;
    return phone
      ? {
          x: width / 2 + radius * Math.sin(angle),
          y: radius * Math.cos(angle),
          radius,
        }
      : {
          x: radius * Math.cos(angle),
          y: height / 2 + radius * Math.sin(angle),
          radius,
        };
  });

  const loader = phone
    ? { x: width / 2, y: end + 50 + extra / 2 }
    : { x: end + 90 + extra / 2, y: height / 2 };

  return { phone, height, spaceWidth, sun, planets, loader };
}

function Avatar({ card, className }) {
  const style = card.display_image
    ? { backgroundImage: `url("${card.display_image}")` }
    : undefined;
  return (
    <span className={className} style={style} aria-hidden="true">
      {!card.display_image && card.display_name.charAt(0).toUpperCase()}
    </span>
  );
}

function Distance({ km }) {
  return <span className="near-distance">{t("{0} km", [km.toFixed(1)])}</span>;
}

export function NearestView() {
  const boxRef = useRef(null);
  const loaderRef = useRef(null);
  const loadMoreRef = useRef(() => {});
  const width = useWidth(boxRef);
  const [place, setPlace] = useState(null);
  const [placeError, setPlaceError] = useState(false);
  const [maxKm, setMaxKm] = useState(null);
  const [verified, setVerified] = useState(false);
  const [result, setResult] = useState({
    key: null,
    cards: [],
    more: false,
    error: "",
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const [chosenId, setChosenId] = useState(null);
  const [actionError, setActionError] = useState("");

  function askPlace() {
    setPlaceError(false);
    readPlace()
      .then(setPlace)
      .catch(() => setPlaceError(true));
  }

  // Ask the browser for the place once, when the page opens.
  useEffect(() => {
    readPlace()
      .then(setPlace)
      .catch(() => setPlaceError(true));
  }, []);

  const key = place
    ? `${place.latitude},${place.longitude},${maxKm},${verified}`
    : null;

  // The first 10 (again when the place or a chip changes).
  useEffect(() => {
    if (!place) return;
    const wanted = `${place.latitude},${place.longitude},${maxKm},${verified}`;
    getNearestPage(place, { max_km: maxKm, verified }, 0)
      .then(({ cards, more }) =>
        setResult({ key: wanted, cards, more, error: "" }),
      )
      .catch((error) =>
        setResult({
          key: wanted,
          cards: [],
          more: false,
          error: messageFor(readApiError(error).code),
        }),
      );
    if (boxRef.current) boxRef.current.scrollLeft = 0;
  }, [place, maxKm, verified]);

  const loading = place !== null && result.key !== key;
  const cards = loading ? [] : result.cards;

  // The next 10, farther away (added after the ones already shown).
  function loadMore() {
    if (loading || loadingMore || !result.more || !place) return;
    const wanted = key;
    setLoadingMore(true);
    getNearestPage(place, { max_km: maxKm, verified }, result.cards.length)
      .then(({ cards: next, more }) =>
        setResult((current) => {
          if (current.key !== wanted) return current;
          const known = new Set(current.cards.map((card) => card.id));
          return {
            ...current,
            cards: [...current.cards, ...next.filter((card) => !known.has(card.id))],
            more,
          };
        }),
      )
      .catch(() =>
        setResult((current) =>
          current.key === wanted ? { ...current, more: false } : current,
        ),
      )
      .finally(() => setLoadingMore(false));
  }

  useEffect(() => {
    loadMoreRef.current = loadMore;
  });

  // The "loading more" sign at the end of the space: when it comes into view, load the next 10.
  const showLoader = !loading && result.more && cards.length > 0;
  useEffect(() => {
    const sign = loaderRef.current;
    if (!showLoader || !sign) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMoreRef.current();
      },
      { rootMargin: "300px" },
    );
    observer.observe(sign);
    return () => observer.disconnect();
  }, [showLoader, cards.length]);

  // On a computer the mouse wheel moves the space sideways (at the two ends, the page scrolls).
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    function onWheel(event) {
      if (box.classList.contains("is-phone")) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const forward = getComputedStyle(box).direction === "rtl" ? -1 : 1;
      const before = box.scrollLeft;
      box.scrollLeft += event.deltaY * forward;
      if (box.scrollLeft !== before) event.preventDefault();
    }
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, []);

  const chosen = cards.find((card) => card.id === chosenId) ?? cards[0] ?? null;
  const system = width > 0 ? layout(cards.length, width, showLoader) : null;
  // The orbits with their distance: numbers 2, 5 and 8 of every 10, and the last one.
  const orbitIndexes = cards
    .map((_, index) => index)
    .filter(
      (index) => [1, 4, 7].includes(index % PER_SCREEN) || index === cards.length - 1,
    );

  return (
    <section
      className="nearest"
      aria-label={t("The nearest service providers")}
    >
      <div className="near-head">
        <h2 className="near-title">
          {t("The nearest")} <em>{cards.length || 10}</em> {t("to you")}
        </h2>
        <div className="near-chips">
          {DISTANCES.map((item) => (
            <button
              key={item.label}
              type="button"
              className={maxKm === item.km ? "near-chip is-on" : "near-chip"}
              aria-pressed={maxKm === item.km}
              onClick={() => setMaxKm(item.km)}
            >
              {t(item.label)}
            </button>
          ))}
          <button
            type="button"
            className={verified ? "near-chip is-on" : "near-chip"}
            aria-pressed={verified}
            onClick={() => setVerified(!verified)}
          >
            {t("Verified only")}
          </button>
        </div>
      </div>
      {result.more && !loading && (
        <p className="near-hint">
          {system?.phone
            ? t("Scroll down to see more people.")
            : t("Scroll sideways to see more people.")}{" "}
          <span className="near-hint-arrow" aria-hidden="true">
            {system?.phone ? "↓" : "→"}
          </span>
        </p>
      )}

      {placeError && (
        <div className="alert alert-error near-alert">
          <p>
            {t(
              "Your browser could not give your location. Allow the location for this site, then try again.",
            )}
          </p>
          <button className="btn btn-outline" type="button" onClick={askPlace}>
            {t("Try again")}
          </button>
        </div>
      )}
      {result.error && !loading && (
        <p className="alert alert-error">{result.error}</p>
      )}
      {actionError && <p className="alert alert-error">{actionError}</p>}

      <div
        ref={boxRef}
        className={system?.phone ? "near-arena is-phone" : "near-arena"}
        style={{ height: system ? system.height : 560 }}
      >
        <div
          className="near-space"
          style={{
            width: system ? system.spaceWidth : "100%",
            height: system ? system.height : 560,
          }}
        >
          {system && (
            <>
              {orbitIndexes.map((index) => {
                const radius = system.planets[index].radius;
                return (
                  <div
                    key={`orbit-${index}`}
                    className="near-orbit"
                    style={
                      system.phone
                        ? {
                            width: radius * 2,
                            height: radius * 2,
                            insetInlineStart: width / 2 - radius,
                            top: -radius,
                          }
                        : {
                            width: radius * 2,
                            height: radius * 2,
                            insetInlineStart: -radius,
                            top: system.height / 2 - radius,
                          }
                    }
                  >
                    <span className="near-orbit-label">
                      {t("{0} km", [
                        Math.round(cards[index].distance_km * 10) / 10,
                      ])}
                    </span>
                  </div>
                );
              })}
              <div
                className="near-sun"
                style={
                  system.phone
                    ? {
                        width: system.sun * 2,
                        height: system.sun * 2,
                        insetInlineStart: width / 2 - system.sun,
                        top: -system.sun,
                      }
                    : {
                        width: system.sun * 2,
                        height: system.sun * 2,
                        insetInlineStart: -system.sun,
                        top: system.height / 2 - system.sun,
                      }
                }
              >
                <span className="near-sun-text">
                  {t("You")}
                  <b>{t("here")}</b>
                </span>
              </div>
              {cards.map((card, index) => {
                const planet = system.planets[index];
                const isChosen = chosen?.id === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    className={[
                      "near-planet",
                      card.is_verified ? "is-verified" : "",
                      isChosen ? "is-chosen" : "",
                    ].join(" ")}
                    style={{
                      insetInlineStart: planet.x,
                      top: planet.y,
                      "--i": index % PER_SCREEN,
                    }}
                    onClick={() => setChosenId(card.id)}
                    aria-pressed={isChosen}
                    aria-label={`${index + 1}. ${card.display_name}, ${t("{0} km", [card.distance_km])}`}
                  >
                    <span className="near-orb">
                      <Avatar card={card} className="near-face" />
                      <span className="near-rank">{index + 1}</span>
                    </span>
                    <Distance km={card.distance_km} />
                    {!system.phone && (
                      <span className="near-name" dir="auto">
                        {card.display_name.split(" ")[0]}
                      </span>
                    )}
                  </button>
                );
              })}
              {showLoader && (
                <div
                  ref={loaderRef}
                  className="near-more"
                  style={{
                    insetInlineStart: system.loader.x,
                    top: system.loader.y,
                  }}
                >
                  <span className="near-more-dot" aria-hidden="true" />
                  {loadingMore ? t("Loading more...") : t("More people")}
                </div>
              )}
            </>
          )}
        </div>
        {loading && <p className="near-status">{t("Loading...")}</p>}
        {!place && !placeError && (
          <p className="near-status">{t("Finding your location...")}</p>
        )}
        {!loading && place && cards.length === 0 && !result.error && (
          <p className="near-status">
            {t("No service providers near you yet.")}
          </p>
        )}
      </div>

      {chosen && (
        <div className="near-bottom">
          <article className="near-card">
            <div className="near-card-top">
              <Avatar card={chosen} className="near-face near-face-big" />
              <div>
                <p className="near-card-name" dir="auto">
                  {chosen.display_name}
                  {chosen.is_verified && (
                    <FaCircleCheck
                      className="verified-badge"
                      title={t("Verified")}
                    />
                  )}
                </p>
                <p className="result-job">{chosen.job_title.name}</p>
                <p className="public-city">
                  <FiMapPin className="public-city-icon" aria-hidden="true" />{" "}
                  {placeName(chosen)}
                </p>
              </div>
            </div>
            <div className="near-card-meta">
              <Distance km={chosen.distance_km} />
              {chosen.rating_average != null && (
                <span className="card-rating">
                  <FaStar /> {Number(chosen.rating_average).toFixed(1)} (
                  {chosen.endorsements_count})
                </span>
              )}
            </div>
            <div className="near-card-actions">
              <NavLink className="btn btn-primary" to={`/p/${chosen.id}`}>
                {t("View profile")}
              </NavLink>
              <MessageButton
                profileId={chosen.id}
                onError={(code) => setActionError(code ? messageFor(code) : "")}
              />
            </div>
          </article>

          <ol className="near-list">
            {cards.map((card, index) =>
              card.id === chosen.id ? null : (
                <li key={card.id}>
                  <button
                    type="button"
                    className="near-row"
                    onClick={() => setChosenId(card.id)}
                  >
                    <span className="near-row-rank">{index + 1}</span>
                    <Avatar card={card} className="near-face near-face-small" />
                    <span className="near-row-text">
                      <span className="near-row-name" dir="auto">
                        {card.display_name}
                      </span>
                      <span className="near-row-job">
                        {card.job_title.name}
                      </span>
                    </span>
                    <Distance km={card.distance_km} />
                  </button>
                </li>
              ),
            )}
          </ol>
        </div>
      )}
    </section>
  );
}
