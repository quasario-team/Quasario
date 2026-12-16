import { useEffect, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { readApiError } from "../../api/client";
import { getEvent } from "../../api/events";
import { EventView } from "../../components/events/EventView";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// Grey blocks shown while the page loads (the same shape as the real page).
function EventSkeleton() {
  return (
    <div className="app-page" aria-busy="true" aria-label={t("Loading")}>
      <div className="event-hero skeleton" />
      <div className="public-intro">
        <div className="skeleton skeleton-line skeleton-short" />
        <div className="skeleton skeleton-line skeleton-tiny" />
        <div className="skeleton skeleton-line" />
      </div>
      {[t("About the event"), t("Place"), t("Posts")].map((title) => (
        <section className="public-section" key={title}>
          <h3>{title}</h3>
          <div className="skeleton skeleton-line" />
        </section>
      ))}
    </div>
  );
}

// The page of ONE event, as a visitor sees it (phase 7, feature 38).
// Address: /events/7 (7 = the event number). No sign in needed.
// Only an accepted event opens; any other answers 404 ("not available").
export function EventPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getEvent(id)
      .then((answer) => {
        // An event designed with the page builder opens as its page.
        if (answer.page_id) navigate(`/pages/${answer.page_id}`, { replace: true });
        else setEvent(answer);
      })
      .catch((apiError) => setError(readApiError(apiError).code));
  }, [id, navigate]);

  function goBack() {
    // Go to the page before; if this page was opened first (a shared link), go to the events.
    if (window.history.length > 1) navigate(-1);
    else navigate("/events");
  }

  if (error) {
    return (
      <div className="app-page center-page">
        <h1>
          {error === "notFound"
            ? t("This event is not available.")
            : messageFor(error)}
        </h1>
        <NavLink className="btn btn-primary" to="/events">
          {t("See all events")}
        </NavLink>
      </div>
    );
  }

  if (!event) return <EventSkeleton />;

  return (
    <div className="app-page">
      <EventView event={event} onBack={goBack} showReports />
    </div>
  );
}
