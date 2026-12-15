import { createElement, useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { readApiError } from "../../api/client";
import {
  acceptEndorsementRequest,
  getEndorsementRequest,
  rejectEndorsementRequest,
} from "../../api/endorsements";
import { useAuth } from "../../auth/useAuth";
import { EndorsementStatus } from "../../components/profile/EndorsementStatus";
import { LoadingScreen } from "../../components/layout/LoadingScreen";
import { PersonRow } from "../../components/profile/PersonRow";
import { StarRating } from "../../components/ui/StarRating";
import { TextArea } from "../../components/ui/TextArea";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

const COMMENT_MAX = 1000; // the same limit as Laravel

// One endorsement request (phase 5, feature 31), opened from the Endorsements page
// or from a notification. Both profiles of the request can open it.
// - I am the ENDORSER and it waits: I choose the stars, write a comment, Accept or Reject.
// - I am the one who ASKED: I see if it waits, was accepted (with the stars) or rejected.
export function EndorsementRequestPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { activeProfile } = useAuth();
  const [page, setPage] = useState({ loaded: false, request: null, error: "" });
  const [rating, setRating] = useState(0); // 0 = no star chosen yet
  const [comment, setComment] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [busy, setBusy] = useState(""); // "accept" | "reject" | ""
  const [done, setDone] = useState("");
  const [actionError, setActionError] = useState("");

  // Ask Laravel for the request (again after an answer, to show its new state).
  const load = useCallback(
    () =>
      getEndorsementRequest(id)
        .then((request) => setPage({ loaded: true, request, error: "" }))
        .catch((error) =>
          setPage({
            loaded: true,
            request: null,
            error: messageFor(readApiError(error).code),
          }),
        ),
    [id],
  );

  // Load again when the address or the active profile changes.
  const activeId = activeProfile?.id ?? null;
  useEffect(() => {
    load();
  }, [load, activeId]);

  async function handleAccept(event) {
    event.preventDefault(); // stop the browser from reloading the page
    setActionError("");
    setDone("");

    // Checked in the browser first (Laravel checks again).
    const errors = {};
    if (rating < 1) errors.rating = "requiredField";
    if (comment.trim() === "") errors.comment = "requiredField";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setBusy("accept");
    try {
      await acceptEndorsementRequest(id, rating, comment.trim());
      setDone(t("Thank you! Your endorsement is now on their page."));
      await load();
    } catch (error) {
      const { code, fields } = readApiError(error);
      setFieldErrors(fields);
      // requestAnswered: someone already answered it (another tab) -> show the real state.
      setActionError(messageFor(code));
      if (code === "requestAnswered") await load();
    }
    setBusy("");
  }

  async function handleReject() {
    setActionError("");
    setDone("");
    setBusy("reject");
    try {
      await rejectEndorsementRequest(id);
      setDone(t("You said no to this request."));
      await load();
    } catch (error) {
      const { code } = readApiError(error);
      setActionError(messageFor(code));
      if (code === "requestAnswered") await load();
    }
    setBusy("");
  }

  if (!page.loaded) return <LoadingScreen />;

  const request = page.request;
  const iAmEndorser = request && request.endorser.id === activeId;
  const canAnswer = iAmEndorser && request.status === "pending";

  return (
    <div className="app-page page-ps page-ps-polish">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t("Back")}
        >
          ←
        </button>
        <h1>{t("Endorsement request")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {page.error && <p className="alert alert-error">{page.error}</p>}
      {done && <p className="alert alert-success">{done}</p>}
      {actionError && <p className="alert alert-error">{actionError}</p>}

      {request && (
        <>
          <div className="panel endorsement-people">
            <p className="label">{t("Asked by")}</p>
            <NavLink className="invite-from" to={`/p/${request.requester.id}`}>
              <PersonRow person={request.requester} />
            </NavLink>
            <p className="label">{t("Asked to endorse")}</p>
            <NavLink className="invite-from" to={`/p/${request.endorser.id}`}>
              <PersonRow person={request.endorser} />
            </NavLink>
            <p className="invite-text">
              <EndorsementStatus request={request} />
            </p>
          </div>

          {/* The words of the one who asked (old requests have none). */}
          {request.message && (
            <section className="public-section">
              <h3>{t("Message")}</h3>
              <div className="panel">
                <p className="public-text" dir="auto">
                  {request.message}
                </p>
              </div>
            </section>
          )}

          <section className="public-section">
            <h3>
              {t("Pictures of the work (")}
              {request.images.length})
            </h3>
            <div className="gallery-grid">
              {request.images.map((picture) => (
                // A click opens the picture in its full size, in a new tab.
                <a
                  className="gallery-item"
                  key={picture.id}
                  href={picture.image}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Photo url={picture.image} alt={t("Work picture")} />
                </a>
              ))}
            </div>
          </section>

          {/* Accepted: the stars and the comment that are on the page now. */}
          {request.endorsement && (
            <section className="public-section">
              <h3>{t("The endorsement")}</h3>
              <div className="panel">
                <StarRating value={request.endorsement.rating} size="big" />
                <p className="public-text endorsement-comment" dir="auto">
                  {request.endorsement.comment}
                </p>
              </div>
            </section>
          )}

          {/* Waiting, and I am the one who asked: nothing to do but wait. */}
          {request.status === "pending" && !iAmEndorser && (
            <p className="muted-text endorsement-wait">
              {t("Waiting for the answer of")}{" "}
              <strong dir="auto">{request.endorser.display_name}</strong>.
            </p>
          )}

          {/* Waiting, and I am the endorser: my answer. */}
          {canAnswer && (
            <form className="panel endorsement-answer" onSubmit={handleAccept}>
              <h2>{t("Your answer")}</h2>
              <div className="field">
                <span className="label">{t("Stars")}</span>
                <StarRating value={rating} onChange={setRating} size="big" />
                {fieldErrors.rating && (
                  <span className="field-error">
                    {fieldErrors.rating === "requiredField"
                      ? t("Choose from 1 to 5 stars.")
                      : messageFor(fieldErrors.rating)}
                  </span>
                )}
              </div>
              <TextArea
                id="comment"
                label={t("Comment")}
                value={comment}
                onChange={setComment}
                error={fieldErrors.comment}
                hint={t("What was good about their work? ({0}/{1})", [
                  comment.length,
                  COMMENT_MAX,
                ])}
                maxLength={COMMENT_MAX}
                rows={4}
                dir="auto"
              />
              <div className="dialog-actions">
                <button
                  className="btn btn-outline"
                  type="button"
                  onClick={handleReject}
                  disabled={busy !== ""}
                >
                  {busy === "reject" ? t("Saving...") : t("Reject")}
                </button>
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={busy !== ""}
                >
                  {busy === "accept" ? t("Saving...") : t("Accept")}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
