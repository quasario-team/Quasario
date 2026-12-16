import { useEffect, useState } from "react";
import { FaShieldHalved } from "react-icons/fa6";
import { useNavigate, useParams } from "react-router-dom";
import {
  acceptEvent,
  deleteAdminEvent,
  getAdminEvent,
  getAdminEventPage,
  rejectEvent,
} from "../../api/adminEvents";
import { readApiError } from "../../api/client";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { EventView } from "../../components/events/EventView";
import { LoadingScreen } from "../../components/layout/LoadingScreen";
import { messageFor } from "../../lib/messages";
import { ProfilePageView } from "../profile/ProfilePageView";
import { t } from "../../i18n/i18n";

// The state of the event as a small colored label (the same colors as the other requests).
const STATES = {
  pending: { word: t("Waiting"), className: "status-chip status-pending" },
  accepted: { word: t("Accepted"), className: "status-chip status-accepted" },
  rejected: { word: t("Rejected"), className: "status-chip status-rejected" },
};

// One event, as the ADMIN sees it (phase 7, feature 39): the same look as the visitor page,
// then the admin box: Accept / Reject (only while it waits) and Delete (always).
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

  function goBack() {
    if (window.history.length > 1) navigate(-1);
    else navigate("/admin/events");
  }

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

  if (!event) {
    return (
      <div className="app-page center-page">
        <h1>{page.error}</h1>
        <button className="btn btn-primary" type="button" onClick={goBack}>
          {t("Back")}
        </button>
      </div>
    );
  }

  const state = STATES[event.status];

  const tools = (
    <>
      {/* The admin box: kept apart from the event itself. */}
      <section className="admin-event-tools" aria-label={t("Check event")}>
        <h3 className="admin-event-tools-title">
          <FaShieldHalved aria-hidden="true" /> {t("Check event")}
          {state && <span className={state.className}>{state.word}</span>}
        </h3>

        {done && <p className="alert alert-success">{done}</p>}
        {actionError && <p className="alert alert-error">{actionError}</p>}

        <p className="muted-text admin-event-tools-hint">
          {t("Check the words and every picture. Accept only what follows the rules.")}
        </p>

        {/* Accept / Reject: only while the event waits. */}
        {event.status === "pending" && (
          <div className="admin-event-tools-row">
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
        <button
          className="btn btn-danger-outline btn-block"
          type="button"
          onClick={() => setAsk("delete")}
          disabled={busy !== ""}
        >
          {t("Delete this event")}
        </button>
      </section>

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
            "The event and its page will be gone for good. The owner gets a notification.",
          )}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={busy === "delete"}
          onCancel={() => setAsk("")}
          onConfirm={handleDelete}
        />
      )}
    </>
  );

  // An event designed with the page builder: the admin sees that page, like visitors do.
  if (event.page_id) {
    return (
      <ProfilePageView pageKey={String(event.id)} loadPage={getAdminEventPage} adminView>
        <div className="admin-event-tools-wrap">{tools}</div>
      </ProfilePageView>
    );
  }

  return (
    <div className="app-page">
      <EventView
        event={event}
        onBack={goBack}
        badge={state && <span className={state.className}>{state.word}</span>}
      />
      {tools}
    </div>
  );
}
