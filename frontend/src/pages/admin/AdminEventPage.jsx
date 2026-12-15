import { FiMapPin } from "react-icons/fi";
import { createElement, useEffect, useState } from "react";
import {
  FaCalendarDays,
  FaCircleCheck,
  FaUser,
} from "react-icons/fa6";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import {
  acceptEvent,
  deleteAdminEvent,
  getAdminEvent,
  rejectEvent,
} from "../../api/adminEvents";
import { readApiError } from "../../api/client";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { LoadingScreen } from "../../components/layout/LoadingScreen";
import { LocationMap } from "../../components/profile/LocationMap";
import { eventDates } from "../../lib/eventDays";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt });
}

// The state of the event as a small colored label (the same colors as the other requests).
const STATES = {
  pending: { word: t("Waiting"), className: "status-chip status-pending" },
  accepted: { word: t("Accepted"), className: "status-chip status-accepted" },
  rejected: { word: t("Rejected"), className: "status-chip status-rejected" },
};

// One event, as the ADMIN sees it (phase 7, feature 39): everything the owner wrote,
// and the buttons Accept / Reject (only while it waits) and Delete (always).
export function AdminEventPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState({ loaded: false, event: null, error: "" });
  const [ask, setAsk] = useState(""); // "reject" | "delete" | "" = which "Are you sure?" window is open
  const [busy, setBusy] = useState(""); // "accept" | "reject" | "delete" | ""
  const [done, setDone] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let stillHere = true; // the page may close before the answer comes
    getAdminEvent(id)
      .then((event) => {
        if (stillHere) setPage({ loaded: true, event, error: "" });
      })
      .catch((error) => {
        if (stillHere) {
          setPage({
            loaded: true,
            event: null,
            error: messageFor(readApiError(error).code),
          });
        }
      });
    return () => {
      stillHere = false;
    };
  }, [id]);

  // kind = "accept" or "reject"; send = acceptEvent or rejectEvent.
  async function answer(kind, send, doneText) {
    setActionError("");
    setDone("");
    setBusy(kind);
    try {
      const event = await send(id);
      setPage({ loaded: true, event, error: "" });
      setDone(doneText);
    } catch (error) {
      const { code } = readApiError(error);
      setActionError(messageFor(code));
      // requestAnswered: another admin was faster -> show the real state.
      if (code === "requestAnswered") {
        const event = await getAdminEvent(id).catch(() => null);
        if (event) setPage({ loaded: true, event, error: "" });
      }
    }
    setBusy("");
    setAsk("");
  }

  async function handleDelete() {
    setActionError("");
    setBusy("delete");
    try {
      await deleteAdminEvent(id);
      navigate("/admin/events", {
        replace: true,
        state: {
          notice: t("The event was deleted. The owner gets a notification."),
        },
      });
    } catch (error) {
      setActionError(messageFor(readApiError(error).code));
      setBusy("");
      setAsk("");
    }
  }

  if (!page.loaded) return <LoadingScreen />;

  const event = page.event;
  const state = event ? STATES[event.status] : null;

  return (
    <div className="app-page admin-page">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t("Back")}
        >
          ←
        </button>
        <h1>{t("Check event")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {page.error && <p className="alert alert-error">{page.error}</p>}
      {done && <p className="alert alert-success">{done}</p>}
      {actionError && <p className="alert alert-error">{actionError}</p>}

      {event && (
        <>
          <div className="event-hero">
            {event.image ? (
              <Photo url={event.image} alt="" />
            ) : (
              <FaCalendarDays className="event-card-icon" />
            )}
          </div>

          <div className="public-intro">
            <p>
              <span className={state.className}>{state.word}</span>
            </p>
            <h2 className="event-title" dir="auto">
              {event.name}
            </h2>
            <p className="event-dates">
              <FaCalendarDays /> {eventDates(event.start_date, event.end_date)}
            </p>
            <p className="public-city">
              <FiMapPin className="public-city-icon" aria-hidden="true" /> {event.city.name}
            </p>
            <NavLink className="event-owner" to={`/p/${event.owner.id}`}>
              <FaUser /> {t("By")} {event.owner.display_name}
              {event.owner.is_verified && (
                <FaCircleCheck
                  className="verified-badge"
                  title={t("Verified")}
                />
              )}
            </NavLink>
          </div>

          <section className="public-section">
            <h3>{t("About the event")}</h3>
            <p className="public-text" dir="auto">
              {event.description}
            </p>
          </section>

          <section className="public-section">
            <h3>{t("Place")}</h3>
            <LocationMap kind="event"
              latitude={event.latitude}
              longitude={event.longitude}
            />
          </section>

          <section className="public-section">
            <h3>
              {t("Posts (")}
              {event.posts.length})
            </h3>
            <div className="event-posts">
              {event.posts.map((post) => (
                <article className="event-post" key={post.id}>
                  <Photo
                    url={post.image}
                    alt={post.text ?? t("Event picture")}
                  />
                  {post.text && (
                    <p className="public-text" dir="auto">
                      {post.text}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>

          <p className="muted-text admin-hint">
            {t(
              "Check the words and every picture. Accept only what follows the rules.",
            )}
          </p>

          {/* Accept / Reject: only while the event waits. */}
          {event.status === "pending" && (
            <div className="dialog-actions admin-answer">
              <button
                className="btn btn-danger-outline"
                type="button"
                onClick={() => setAsk("reject")}
                disabled={busy !== ""}
              >
                {t("Reject")}
              </button>
              <button
                className="btn btn-primary"
                type="button"
                onClick={() =>
                  answer(
                    "accept",
                    acceptEvent,
                    t("Accepted. Everyone can see this event now."),
                  )
                }
                disabled={busy !== ""}
              >
                {busy === "accept" ? t("Saving...") : t("Accept")}
              </button>
            </div>
          )}

          {/* Delete: any event, e.g. a published one that breaks the rules. */}
          <div className="my-event-danger">
            <button
              className="btn btn-danger-outline btn-block"
              type="button"
              onClick={() => setAsk("delete")}
              disabled={busy !== ""}
            >
              {t("Delete this event")}
            </button>
          </div>
        </>
      )}

      {ask === "reject" && (
        <ConfirmDialog
          title={t("Reject this event?")}
          text={t(
            "People will not see it. The owner can change it and send it again.",
          )}
          confirmLabel={t("Reject")}
          busyLabel={t("Saving...")}
          busy={busy === "reject"}
          onCancel={() => setAsk("")}
          onConfirm={() =>
            answer(
              "reject",
              rejectEvent,
              t("Rejected. The owner gets a notification."),
            )
          }
        />
      )}

      {ask === "delete" && (
        <ConfirmDialog
          title={t("Delete this event?")}
          text={t(
            "The event and all its posts will be gone for good. The owner gets a notification.",
          )}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={busy === "delete"}
          onCancel={() => setAsk("")}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
