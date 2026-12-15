import { createElement, useEffect, useState } from "react";
import { FaUserGear } from "react-icons/fa6";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import {
  deleteReportedContent,
  dismissReport,
  getAdminReport,
} from "../../api/adminReports";
import { readApiError } from "../../api/client";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { EventCard } from "../../components/events/EventCard";
import { LoadingScreen } from "../../components/layout/LoadingScreen";
import { ProfileCard } from "../../components/profile/ProfileCard";
import { messageFor } from "../../lib/messages";
import { reportDay, TARGET_WORDS, targetName } from "../../lib/reportTargets";
import { t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt });
}

// The state of the report as a small colored label.
const STATES = {
  pending: { word: t("Waiting"), className: "status-chip status-pending" },
  dismissed: { word: t("Dismissed"), className: "status-chip status-rejected" },
};

// What "Delete content" does, for each kind (shown in the "Are you sure?" window).
const DELETE_TEXTS = {
  profile: t(
    "The profile is deleted with its events. If it is the only profile of the account, the whole account is deleted.",
  ),
  event: t(
    "The event and all its posts are deleted. The owner gets a notification.",
  ),
  post: t(
    "The post is deleted. If it is the last post of the event, the whole event is deleted.",
  ),
};

// The reported content: a profile card, an event card, or one post with the card of its event.
function ReportedContent({ report }) {
  const { target } = report;
  if (report.target_type === "profile") return <ProfileCard card={target} />;
  if (report.target_type === "event") {
    return <EventCard card={target} to={`/admin/events/${target.id}`} />;
  }
  return (
    <div className="report-post">
      <article className="event-post">
        <Photo url={target.image} alt={target.text ?? t("Reported picture")} />
        {target.text && (
          <p className="public-text" dir="auto">
            {target.text}
          </p>
        )}
      </article>
      <p className="muted-text">{t("From the event:")}</p>
      <EventCard card={target.event} to={`/admin/events/${target.event.id}`} />
    </div>
  );
}

// One report, as the ADMIN sees it (phase 9): why, who, what,
// and the buttons Dismiss / Delete content (only while it waits).
export function AdminReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState({ loaded: false, report: null, error: "" });
  const [ask, setAsk] = useState(""); // "dismiss" | "delete" | "" = which window is open
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let stillHere = true; // the page may close before the answer comes
    getAdminReport(id)
      .then((report) => {
        if (stillHere) setPage({ loaded: true, report, error: "" });
      })
      .catch((error) => {
        if (stillHere) {
          setPage({
            loaded: true,
            report: null,
            error: messageFor(readApiError(error).code),
          });
        }
      });
    return () => {
      stillHere = false;
    };
  }, [id]);

  // After an error: reportHandled = another admin was faster; notFound = the content is gone.
  async function showError(error) {
    const { code } = readApiError(error);
    setActionError(messageFor(code));
    if (code === "reportHandled") {
      const report = await getAdminReport(id).catch(() => null);
      if (report) setPage({ loaded: true, report, error: "" });
    }
  }

  async function handleDismiss() {
    setActionError("");
    setBusy(true);
    try {
      const report = await dismissReport(id);
      setPage({ loaded: true, report, error: "" });
      setDone(t("Dismissed. The person who reported it gets a notification."));
    } catch (error) {
      await showError(error);
    }
    setBusy(false);
    setAsk("");
  }

  async function handleDelete() {
    setActionError("");
    setBusy(true);
    try {
      await deleteReportedContent(id);
      navigate("/admin/reports", {
        replace: true,
        state: {
          notice: t("The content was deleted. The owner gets a notification."),
        },
      });
    } catch (error) {
      await showError(error);
      setBusy(false);
      setAsk("");
    }
  }

  if (!page.loaded) return <LoadingScreen />;

  const report = page.report;
  const state = report ? STATES[report.status] : null;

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
        <h1>{t("Report")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {page.error && <p className="alert alert-error">{page.error}</p>}
      {done && <p className="alert alert-success">{done}</p>}
      {actionError && <p className="alert alert-error">{actionError}</p>}

      {report && (
        <>
          <section className="panel">
            <p>
              <span className={state.className}>{state.word}</span>{" "}
              <span className="chip report-kind">
                {TARGET_WORDS[report.target_type]}
              </span>
            </p>
            <h2 dir="auto">{targetName(report)}</h2>
            <p className="report-reason" dir="auto">
              {report.reason}
            </p>
            <p className="muted-text report-meta">
              {t("Sent by")} {report.reporter.username} {t("on")}{" "}
              {reportDay(report.created_at)}
            </p>
          </section>

          <section className="public-section">
            <h3>{t("Reported content")}</h3>
            <ReportedContent report={report} />
          </section>

          <section className="public-section">
            <h3>{t("Owner")}</h3>
            {/* The account page: ban the owner when he breaks the rules again and again. */}
            <NavLink
              className="menu-item"
              to={`/admin/accounts/${report.owner.account_id}`}
            >
              <span>
                <FaUserGear aria-hidden="true" /> {report.owner.display_name}
                {t(": open the account")}
              </span>
              <span aria-hidden="true">›</span>
            </NavLink>
          </section>

          {/* Dismiss / Delete content: only while the report waits. */}
          {report.status === "pending" && (
            <div className="dialog-actions admin-answer">
              <button
                className="btn btn-outline"
                type="button"
                onClick={() => setAsk("dismiss")}
                disabled={busy}
              >
                {t("Dismiss")}
              </button>
              <button
                className="btn btn-danger"
                type="button"
                onClick={() => setAsk("delete")}
                disabled={busy}
              >
                {t("Delete content")}
              </button>
            </div>
          )}
        </>
      )}

      {ask === "dismiss" && (
        <ConfirmDialog
          title={t("Dismiss this report?")}
          text={t(
            "Nothing is deleted. The person who reported it gets a notification.",
          )}
          confirmLabel={t("Dismiss")}
          busyLabel={t("Saving...")}
          busy={busy}
          onCancel={() => setAsk("")}
          onConfirm={handleDismiss}
        />
      )}

      {ask === "delete" && (
        <ConfirmDialog
          title={t("Delete this {0}?", [t(report.target_type)])}
          text={DELETE_TEXTS[report.target_type]}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={busy}
          onCancel={() => setAsk("")}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
