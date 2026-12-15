import { FiMapPin } from "react-icons/fi";
import { createElement, useEffect, useState } from "react";
import {
  FaArrowLeft,
  FaCalendarDays,
  FaCircleCheck,
  FaLocationDot,
  FaUser,
} from "react-icons/fa6";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { readApiError } from "../../api/client";
import { getEvent } from "../../api/events";
import { LocationMap } from "../../components/profile/LocationMap";
import { ReportButton } from "../../components/profile/ReportButton";
import { eventDates, eventTime } from "../../lib/eventDays";
import { messageFor } from "../../lib/messages";
import { LOCALE, t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// The day a post was added: "3 Dec 2026".
function postDay(value) {
  return new Date(value).toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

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

  const time = eventTime(event.start_date, event.end_date);
  const mapAddress = `https://www.google.com/maps?q=${event.latitude},${event.longitude}`;

  return (
    <div className="app-page">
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
          onClick={goBack}
          aria-label={t("Back")}
        >
          <FaArrowLeft />
        </button>
      </div>

      <div className="public-intro">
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

      {/* Every post = one picture + a few words (an event has at least one). */}
      <section className="public-section">
        <h3>
          {t("Posts (")}
          {event.posts.length})
        </h3>
        <div className="event-posts">
          {event.posts.map((post) => (
            <article className="event-post" key={post.id}>
              {(post.images ?? [post.image]).length > 1 ? (
                <div className="event-post-images">
                  {post.images.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer">
                      <Photo url={url} alt={post.text ?? t("Event picture")} />
                    </a>
                  ))}
                </div>
              ) : (
                <Photo url={post.image} alt={post.text ?? t("Event picture")} />
              )}
              {post.text && (
                <p className="public-text" dir="auto">
                  {post.text}
                </p>
              )}
              <div className="event-post-foot">
                <p className="muted-text event-post-day">
                  {postDay(post.created_at)}
                </p>
                {/* Phase 9: report only this picture. */}
                <ReportButton
                  targetType="post"
                  targetId={post.id}
                  ownerProfileId={event.owner.id}
                  label={t("Report")}
                />
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Phase 9: tell the admins that this event breaks the rules. */}
      <div className="report-row">
        <ReportButton
          targetType="event"
          targetId={event.id}
          ownerProfileId={event.owner.id}
        />
      </div>
    </div>
  );
}
