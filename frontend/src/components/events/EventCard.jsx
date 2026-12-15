import { FiMapPin } from "react-icons/fi";
import { isPhotoKept, keepPhoto } from "../../lib/cardCache";
import { createElement } from "react";
import { FaCalendarDays } from "react-icons/fa6";
import { NavLink } from "react-router-dom";
import { eventDates, eventTime } from "../../lib/eventDays";
import { pinRatio } from "../../lib/pinSizes";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  const kept = isPhotoKept(url);
  return createElement("img", {
    src: url,
    alt,
    loading: kept ? "eager" : "lazy",
    decoding: "async",
    onLoad: () => keepPhoto(url),
  });
}

// One event card: the first picture, the name, the days and the city.
// to = the page it opens (the public page by default).
// children = anything extra under the city (e.g. the state on "My events", phase 7 E4).
// pin = the Pinterest look: the picture has its own height (phase 26).
export function EventCard({ card, to = `/events/${card.id}`, children, pin = false }) {
  const time = eventTime(card.start_date, card.end_date);

  return (
    <NavLink className="event-card" to={to}>
      <div
        className="event-card-photo"
        style={pin ? { aspectRatio: `1 / ${pinRatio(card.id)}` } : undefined}
      >
        {card.card_image || card.image ? (
          <Photo url={card.card_image || card.image} alt="" />
        ) : (
          <FaCalendarDays className="event-card-icon" />
        )}
        {time && (
          <span className={`event-time ${time.className}`}>{time.word}</span>
        )}
      </div>
      <div className="event-card-text">
        <p className="result-name" dir="auto">
          {card.name}
        </p>
        <p className="event-dates">
          <FaCalendarDays /> {eventDates(card.start_date, card.end_date)}
        </p>
        <p className="public-city">
          <FiMapPin className="public-city-icon" aria-hidden="true" /> {card.city.name}
        </p>
        {children}
      </div>
    </NavLink>
  );
}

// A grey card with the same shape, shown while the list loads.
export function EventCardSkeleton({ id }) {
  return (
    <div className="event-card" aria-hidden="true">
      <div
        className="event-card-photo skeleton"
        style={id ? { aspectRatio: `1 / ${pinRatio(id)}` } : undefined}
      />
      <div className="event-card-text">
        <div className="skeleton skeleton-line skeleton-short" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line skeleton-tiny" />
      </div>
    </div>
  );
}
