import { FaCalendarDays, FaLocationDot } from "react-icons/fa6";
import { eventDates } from "../../../lib/eventDays";
import { t } from "../../../i18n/i18n";
import { LocationMap } from "../../profile/LocationMap";

// The dates and the place of an event, on the page that is its design.
export function EventStrip({ event }) {
  if (!event) return null;
  const mapAddress = `https://www.google.com/maps/search/?api=1&query=${event.latitude},${event.longitude}`;
  return (
    <section className="ev-strip" aria-label={t("Event")}>
      <div className="ev-strip-when">
        <span className="ev-strip-icon" aria-hidden="true">
          <FaCalendarDays />
        </span>
        <span className="ev-strip-text">
          <small>{t("When")}</small>
          <strong>{eventDates(event.start_date, event.end_date)}</strong>
        </span>
      </div>
      {event.latitude != null && (
        <div className="ev-strip-map">
          <LocationMap kind="event" latitude={event.latitude} longitude={event.longitude} />
          <a className="btn btn-primary ev-strip-go" href={mapAddress} target="_blank" rel="noopener noreferrer">
            <FaLocationDot aria-hidden="true" /> {t("Open in Google Maps")}
          </a>
        </div>
      )}
    </section>
  );
}
