import { useEffect, useState } from "react";
import { FaCircleCheck, FaCircleXmark, FaClock } from "react-icons/fa6";
import { NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { getVerificationRequests } from "../../api/adminVerification";
import { readApiError } from "../../api/client";
import { PersonRow } from "../../components/profile/PersonRow";
import { messageFor } from "../../lib/messages";
import { LOCALE, t } from "../../i18n/i18n";

// The three tabs: the word Laravel knows, the title and the icon.
const TABS = [
  { status: "pending", title: t("Waiting"), Icon: FaClock },
  { status: "accepted", title: t("Accepted"), Icon: FaCircleCheck },
  { status: "rejected", title: t("Rejected"), Icon: FaCircleXmark },
];

// The day only (22 Nov 2026), from the date Laravel sends.
function shortDate(value) {
  return new Date(value).toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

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
    </div>
  );
}

// "Verification requests" page of the admin (phase 6, feature 51).
// Tab Waiting = the requests to check (the oldest first, like a queue).
// The tab is kept in the address (?status=accepted), so "Back" returns to the same tab.
export function AdminVerificationsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const asked = searchParams.get("status");
  const status = TABS.some((tab) => tab.status === asked) ? asked : "pending";
  const [result, setResult] = useState({
    status: null, // which tab the loaded list belongs to
    requests: [],
    error: "",
  });

  // Load again when the tab changes.
  useEffect(() => {
    getVerificationRequests(status)
      .then((requests) => setResult({ status, requests, error: "" }))
      .catch((error) =>
        setResult({
          status,
          requests: [],
          error: messageFor(readApiError(error).code),
        }),
      );
  }, [status]);

  // While the list of THIS tab is not here yet, we show the grey boxes.
  const loaded = result.status === status;

  function openTab(name) {
    setSearchParams(name === "pending" ? {} : { status: name });
  }

  return (
    <div className="app-page admin-page">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/admin")}
          aria-label={t("Back to the dashboard")}
        >
          ←
        </button>
        <h1>{t("Verification requests")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      <div className="tabs" role="tablist">
        {TABS.map(({ status: name, title, Icon }) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={status === name}
            className={status === name ? "tab tab-active" : "tab"}
            onClick={() => openTab(name)}
          >
            <Icon aria-hidden="true" /> {title}
          </button>
        ))}
      </div>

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
          <FaCircleCheck className="empty-box-icon" />
          <p className="public-empty">
            {status === "pending"
              ? t("No requests waiting.")
              : t("Nothing here yet.")}
          </p>
          {status === "pending" && (
            <p className="muted-text">
              {t("When a profile sends an ID photo, it shows here.")}
            </p>
          )}
        </div>
      ) : (
        <div className="invite-list">
          {result.requests.map((request) => (
            <NavLink
              className="invite-card endorsement-card"
              key={request.id}
              to={`/admin/verifications/${request.id}`}
            >
              <PersonRow person={request.profile}>
                <span aria-hidden="true">›</span>
              </PersonRow>
              <p className="invite-text muted-text">
                {request.account.username} {t("· sent")}{" "}
                {shortDate(request.created_at)}
                {request.reviewed_at &&
                  t(" · answered {0}", [shortDate(request.reviewed_at)])}
              </p>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
