import { createElement, useEffect, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import {
  acceptVerificationRequest,
  getVerificationPhotoUrl,
  getVerificationRequest,
  rejectVerificationRequest,
} from "../../api/adminVerification";
import { readApiError } from "../../api/client";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { LoadingScreen } from "../../components/layout/LoadingScreen";
import { PersonRow } from "../../components/profile/PersonRow";
import { messageFor } from "../../lib/messages";
import { LOCALE, t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt });
}

// Day and hour: "22 Nov 2026, 23:40".
function dateTime(value) {
  return new Date(value).toLocaleString(LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// The state of a request as a small colored label (the same colors as endorsements).
function VerificationStatus({ status }) {
  if (status === "accepted") {
    return <span className="status-chip status-accepted">{t("Accepted")}</span>;
  }
  if (status === "rejected") {
    return <span className="status-chip status-rejected">{t("Rejected")}</span>;
  }
  return <span className="status-chip status-pending">{t("Waiting")}</span>;
}

// One Trust Mark request, as the ADMIN sees it (phase 6, feature 52):
// the profile, its account, the ID photo, and the buttons Accept / Reject.
export function AdminVerificationRequestPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState({ loaded: false, request: null, error: "" });
  const [photo, setPhoto] = useState({ url: "", error: "" });
  const [askReject, setAskReject] = useState(false);
  const [busy, setBusy] = useState(""); // "accept" | "reject" | ""
  const [done, setDone] = useState("");
  const [actionError, setActionError] = useState("");

  // The request (profile + account + state).
  useEffect(() => {
    let stillHere = true; // the page may close before the answer comes
    getVerificationRequest(id)
      .then((request) => {
        if (stillHere) setPage({ loaded: true, request, error: "" });
      })
      .catch((error) => {
        if (stillHere) {
          setPage({
            loaded: true,
            request: null,
            error: messageFor(readApiError(error).code),
          });
        }
      });
    return () => {
      stillHere = false;
    };
  }, [id]);

  // The ID photo, downloaded with the token. Its local address is freed when the page closes.
  useEffect(() => {
    let stillHere = true;
    let madeUrl = "";
    getVerificationPhotoUrl(id)
      .then((url) => {
        madeUrl = url;
        if (stillHere) setPhoto({ url, error: "" });
        else URL.revokeObjectURL(url);
      })
      .catch(() => {
        if (stillHere)
          setPhoto({ url: "", error: t("The photo cannot be loaded.") });
      });
    return () => {
      stillHere = false;
      if (madeUrl) URL.revokeObjectURL(madeUrl);
    };
  }, [id]);

  // answer = acceptVerificationRequest or rejectVerificationRequest.
  async function answer(kind, send, doneText) {
    setActionError("");
    setDone("");
    setBusy(kind);
    try {
      const request = await send(id);
      setPage({ loaded: true, request, error: "" });
      setDone(doneText);
    } catch (error) {
      const { code } = readApiError(error);
      setActionError(messageFor(code));
      // requestAnswered: another admin was faster -> show the real state.
      if (code === "requestAnswered") {
        const request = await getVerificationRequest(id).catch(() => null);
        if (request) setPage({ loaded: true, request, error: "" });
      }
    }
    setBusy("");
    setAskReject(false);
  }

  if (!page.loaded) return <LoadingScreen />;

  const request = page.request;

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
        <h1>{t("Verification request")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {page.error && <p className="alert alert-error">{page.error}</p>}
      {done && <p className="alert alert-success">{done}</p>}
      {actionError && <p className="alert alert-error">{actionError}</p>}

      {request && (
        <>
          <div className="panel endorsement-people">
            <p className="label">{t("Profile")}</p>
            <NavLink className="invite-from" to={`/p/${request.profile.id}`}>
              <PersonRow person={request.profile} />
            </NavLink>
            <p className="label">{t("Account")}</p>
            <p className="admin-account">
              <strong>{request.account.username}</strong>
              <span className="muted-text">{request.account.email}</span>
            </p>
            <p className="invite-text">
              <VerificationStatus status={request.status} />
              <span className="muted-text">
                {t("Sent")} {dateTime(request.created_at)}
              </span>
            </p>
            {request.reviewed_at && (
              <p className="muted-text">
                {t("Answered")} {dateTime(request.reviewed_at)}
                {request.reviewer && t(" by {0}", [request.reviewer.username])}
              </p>
            )}
          </div>

          <section className="public-section">
            <h3>{t("ID photo")}</h3>
            <div className="verify-preview admin-id-photo">
              {photo.url ? (
                <Photo url={photo.url} alt={t("ID photo")} />
              ) : (
                <p className="muted-text">{photo.error || t("Loading...")}</p>
              )}
            </div>
            <p className="muted-text admin-hint">
              {t(
                "Check that the name and the photo match this account. Never save or share this photo.",
              )}
            </p>
          </section>

          {request.status === "pending" && (
            <div className="dialog-actions admin-answer">
              <button
                className="btn btn-danger-outline"
                type="button"
                onClick={() => setAskReject(true)}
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
                    acceptVerificationRequest,
                    t("Accepted. The profile now has the Trust Mark."),
                  )
                }
                disabled={busy !== ""}
              >
                {busy === "accept" ? t("Saving...") : t("Accept")}
              </button>
            </div>
          )}
        </>
      )}

      {askReject && (
        <ConfirmDialog
          title={t("Reject this request?")}
          text={t(
            "The profile will not get the Trust Mark. Its owner can send a new photo later.",
          )}
          confirmLabel={t("Reject")}
          busyLabel={t("Saving...")}
          busy={busy === "reject"}
          onCancel={() => setAskReject(false)}
          onConfirm={() =>
            answer(
              "reject",
              rejectVerificationRequest,
              t("Rejected. The owner gets a notification."),
            )
          }
        />
      )}
    </div>
  );
}
