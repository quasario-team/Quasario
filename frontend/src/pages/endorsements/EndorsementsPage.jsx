import { useEffect, useState } from "react";
import { FaInbox, FaPaperPlane, FaPlus } from "react-icons/fa6";
import { NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { readApiError } from "../../api/client";
import { getEndorsementRequests } from "../../api/endorsements";
import { useAuth } from "../../auth/useAuth";
import { EndorsementStatus } from "../../components/profile/EndorsementStatus";
import { PersonRow } from "../../components/profile/PersonRow";
import { messageFor } from "../../lib/messages";
import { LOCALE, t } from "../../i18n/i18n";

// Grey boxes with the shape of a request, shown while the list loads.
function RequestSkeleton() {
  return (
    <div className="invite-card" aria-hidden="true">
      <div className="person-row">
        <div className="result-avatar person-avatar skeleton-avatar" />
        <div className="result-text">
          <div className="skeleton skeleton-line skeleton-short" />
          <div className="skeleton skeleton-line skeleton-tiny" />
        </div>
      </div>
      <div className="skeleton skeleton-line" />
    </div>
  );
}

// The day only (22 Nov 2026), from the date Laravel sends.
function shortDate(value) {
  return new Date(value).toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// "Endorsements" page (phase 5, feature 31): the requests of my ACTIVE profile.
// Tab "Incoming" = others ask ME to endorse them (waiting for my answer).
// Tab "Sent"     = I asked others to endorse ME (waiting, accepted or rejected).
// The tab is kept in the address (?box=sent), so "Back" returns to the same tab.
export function EndorsementsPage() {
  const navigate = useNavigate();
  const { activeProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const box = searchParams.get("box") === "sent" ? "sent" : "incoming";
  const [result, setResult] = useState({
    box: null, // which tab the loaded list belongs to
    requests: [],
    error: "",
  });

  // Load again when the tab or the active profile changes.
  const activeId = activeProfile?.id ?? null;
  useEffect(() => {
    getEndorsementRequests(box)
      .then((requests) => setResult({ box, requests, error: "" }))
      .catch((error) =>
        setResult({
          box,
          requests: [],
          error: messageFor(readApiError(error).code),
        }),
      );
  }, [box, activeId]);

  // While the list of THIS tab is not here yet, we show the grey boxes.
  const loaded = result.box === box;

  function openTab(name) {
    setSearchParams(name === "sent" ? { box: "sent" } : {});
  }

  return (
    <div className="app-page page-ps page-ps-polish">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/settings")}
          aria-label={t("Back to settings")}
        >
          ←
        </button>
        <h1>{t("Endorsements")}</h1>
        {/* Phase 5 R4: ask someone to endorse my work. */}
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/endorsements/new")}
          aria-label={t("Ask for an endorsement")}
          title={t("Ask for an endorsement")}
        >
          <FaPlus />
        </button>
      </header>

      {activeProfile && (
        <p className="home-hello">
          {t("Requests of")}{" "}
          <strong dir="auto">{activeProfile.display_name}</strong>
        </p>
      )}

      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={box === "incoming"}
          className={box === "incoming" ? "tab tab-active" : "tab"}
          onClick={() => openTab("incoming")}
        >
          <FaInbox aria-hidden="true" /> {t("Incoming")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={box === "sent"}
          className={box === "sent" ? "tab tab-active" : "tab"}
          onClick={() => openTab("sent")}
        >
          <FaPaperPlane aria-hidden="true" /> {t("Sent")}
        </button>
      </div>

      {/* A clear button for a new request: the + in the header can hide under the round buttons on a phone. */}
      <NavLink className="btn btn-primary endorse-new" to="/endorsements/new">
        <FaPlus aria-hidden="true" /> {t("Send a new endorsement request")}
      </NavLink>

      {result.error && loaded && (
        <p className="alert alert-error">{result.error}</p>
      )}

      {!loaded ? (
        <div className="invite-list">
          {[1, 2, 3].map((number) => (
            <RequestSkeleton key={number} />
          ))}
        </div>
      ) : result.error ? null : result.requests.length === 0 ? (
        <div className="empty-box">
          {box === "incoming" ? (
            <FaInbox className="empty-box-icon" />
          ) : (
            <FaPaperPlane className="empty-box-icon" />
          )}
          <p className="public-empty">
            {box === "incoming"
              ? t("No requests waiting for you.")
              : t("You did not ask anyone yet.")}
          </p>
          <p className="muted-text">
            {box === "incoming"
              ? t("When someone asks you to endorse their work, it shows here.")
              : t(
                  "Ask a client to endorse your work, and the request shows here.",
                )}
          </p>
          {box === "sent" && (
            <NavLink className="btn btn-primary" to="/endorsements/new">
              {t("Ask for an endorsement")}
            </NavLink>
          )}
        </div>
      ) : (
        <div className="invite-list">
          {result.requests.map((request) => (
            <NavLink
              className="invite-card endorsement-card"
              key={request.id}
              to={`/endorsements/requests/${request.id}`}
            >
              {/* Incoming: the one who asks me. Sent: the one I asked. */}
              <PersonRow
                person={
                  box === "incoming" ? request.requester : request.endorser
                }
              >
                <span aria-hidden="true">›</span>
              </PersonRow>
              <p className="invite-text">
                <EndorsementStatus request={request} />
                <span className="muted-text">
                  {request.images.length > 0 &&
                    t("{0} picture{1} · ", [
                      request.images.length,
                      request.images.length > 1 ? "s" : "",
                    ])}
                  {shortDate(request.created_at)}
                </span>
              </p>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
