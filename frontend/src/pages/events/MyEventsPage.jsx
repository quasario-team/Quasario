import { useEffect, useState } from "react";
import { FaCalendarDays, FaPlus } from "react-icons/fa6";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import { getMyEvents } from "../../api/events";
import { EventCard, EventCardSkeleton } from "../../components/events/EventCard";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// The state of my event, in words (the same colours as the endorsement requests).
const STATES = {
  pending: t("Waiting for an admin"),
  accepted: t("Published"),
  rejected: t("Not accepted"),
};

// "My events" page (phase 7, feature 37): the events of my ACTIVE profile.
// Only a VERIFIED profile can have events; otherwise Laravel answers 403 notVerified.
export function MyEventsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // A sentence sent by the form page after saving or deleting (e.g. "Your event was sent ...").
  const notice = location.state?.notice ?? "";
  const [events, setEvents] = useState(null); // null = still loading
  const [errorCode, setErrorCode] = useState("");

  useEffect(() => {
    getMyEvents()
      .then(setEvents)
      .catch((error) => setErrorCode(readApiError(error).code));
  }, []);

  return (
    <div className="app-page app-page-wide page-ps page-ps-polish">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/settings")}
          aria-label={t("Back to the settings")}
        >
          ←
        </button>
        <h1>{t("My events")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {notice && <p className="alert alert-success">{notice}</p>}

      {errorCode === "notVerified" ? (
        // Not verified: explain why and show the way to the Trust Mark.
        <div className="empty-box">
          <FaCalendarDays className="empty-box-icon" />
          <p className="public-empty">{messageFor("notVerified")}</p>
          <NavLink className="btn btn-primary" to="/verification">
            {t("Get the Trust Mark")}
          </NavLink>
        </div>
      ) : errorCode ? (
        <p className="alert alert-error">{messageFor(errorCode)}</p>
      ) : (
        <>
          <NavLink
            className="btn btn-primary my-events-new"
            to="/my-events/new"
          >
            <FaPlus /> {t("New event")}
          </NavLink>

          {events === null ? (
            <div className="event-grid">
              {[1, 2, 3].map((number) => (
                <EventCardSkeleton key={number} />
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="empty-box">
              <FaCalendarDays className="empty-box-icon" />
              <p className="public-empty">{t("You have no events yet.")}</p>
            </div>
          ) : (
            <div className="event-grid">
              {events.map((card) => (
                // A click opens the edit page (not the public page).
                <EventCard
                  key={card.id}
                  card={card}
                  to={`/my-events/${card.id}/edit`}
                >
                  <span className={`status-chip status-${card.status}`}>
                    {STATES[card.status]}
                  </span>
                </EventCard>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
