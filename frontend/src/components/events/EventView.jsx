import { FiMapPin } from "react-icons/fi";
import { createElement } from "react";
import {
  FaArrowLeft,
  FaCalendarDays,
  FaCircleCheck,
  FaLocationDot,
  FaUser,
} from "react-icons/fa6";
import { NavLink } from "react-router-dom";
import { LocationMap } from "../profile/LocationMap";
import { ReportButton } from "../profile/ReportButton";
import { eventDates, eventTime } from "../../lib/eventDays";
import { t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// The look of ONE event, shared by the visitor page (EventPage) and the admin page (AdminEventPage).
// badge = something shown above the name (the admin state chip).
// showReports = the Report buttons (visitors only).
export function EventView({ event, onBack, badge = null, showReports = false }) {
  const time = eventTime(event.start_date, event.end_date);
  const mapAddress = `https://www.google.com/maps?q=${event.latitude},${event.longitude}`;

  return (
    <>
      {/* The first picture, big, with the back arrow on it. */}
      <div className="event-hero">
        {event.image ? (
          <Photo url={event.image} alt="" />
        ) : (
          <FaCalendarDays className="event-card-icon" />
        )}
        <button
          className="cover-back"
          type="button"
          onClick={onBack}
          aria-label={t("Back")}
        >
          <FaArrowLeft />
        </button>
      </div>

      <div className="public-intro">
        {badge && <p>{badge}</p>}
        <h2 className="event-title" dir="auto">
          {event.name}
        </h2>
        <p className="event-dates">
          <FaCalendarDays /> {eventDates(event.start_date, event.end_date)}
          {time && (
            <span className={`event-time ${time.className}`}>{time.word}</span>
          )}
        </p>
        <p className="public-city">
          <FiMapPin className="public-city-icon" aria-hidden="true" /> {event.city.name}
        </p>
        {/* Who made it: opens the page of that provider. */}
        <NavLink className="event-owner" to={`/p/${event.owner.id}`}>
          <FaUser /> {t("By")} {event.owner.display_name}
          {event.owner.is_verified && (
            <FaCircleCheck className="verified-badge" title={t("Verified")} />
          )}
        </NavLink>
      </div>

      <section className="public-section">
        <h3>{t("About the event")}</h3>
        {/* dir="auto": Arabic text goes right to left, English left to right. */}
        <p className="public-text" dir="auto">
          {event.description}
        </p>
      </section>

      <section className="public-section">
        <h3>{t("Place")}</h3>
        <LocationMap kind="event" latitude={event.latitude} longitude={event.longitude} />
        <a
          className="btn btn-outline btn-block"
          href={mapAddress}
          target="_blank"
          rel="noopener noreferrer"
        >
          <FaLocationDot /> {t("Open in Google Maps")}
        </a>
      </section>

      {/* Phase 9: tell the admins that this event breaks the rules. */}
      {showReports && (
        <div className="report-row">
          <ReportButton
            targetType="event"
            targetId={event.id}
            ownerProfileId={event.owner.id}
          />
        </div>
      )}
    </>
  );
}
