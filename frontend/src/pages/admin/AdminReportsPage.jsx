import { useEffect, useState } from "react";
import { FaCircleXmark, FaClock, FaFlag } from "react-icons/fa6";
import {
  NavLink,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { getAdminReports } from "../../api/adminReports";
import { readApiError } from "../../api/client";
import { messageFor } from "../../lib/messages";
import { reportDay, TARGET_WORDS, targetName } from "../../lib/reportTargets";
import { t } from "../../i18n/i18n";

// The two tabs: the word Laravel knows, the title and the icon.
const TABS = [
  { status: "pending", title: t("Waiting"), Icon: FaClock },
  { status: "dismissed", title: t("Dismissed"), Icon: FaCircleXmark },
];

// "Reports" page of the admin (phase 9).
// Tab Waiting = the reports to check (the oldest first, like a queue), 20 in one page.
// The tab and the page are kept in the address (?status=dismissed&page=2),
// so "Back" from one report returns to the same list.
export function AdminReportsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // A sentence sent by the report page after deleting ("The content was deleted.").
  const notice = location.state?.notice ?? "";
  const [searchParams, setSearchParams] = useSearchParams();
  const asked = searchParams.get("status");
  const status = TABS.some((tab) => tab.status === asked) ? asked : "pending";
  const page = searchParams.get("page") ?? "";
  const listKey = `${status}|${page}`; // changes when the tab or the page changes

  const [result, setResult] = useState({
    key: null,
    reports: [],
    meta: null,
    error: "",
  });

  useEffect(() => {
    getAdminReports({ status, page })
      .then(({ reports, meta }) =>
        setResult({ key: listKey, reports, meta, error: "" }),
      )
      .catch((error) =>
        setResult({
          key: listKey,
          reports: [],
          meta: null,
          error: messageFor(readApiError(error).code),
        }),
      );
  }, [status, page, listKey]);

  // The list on the screen belongs to an older tab / page: we are still loading the new one.
  const loading = result.key !== listKey;
  const meta = result.meta;

  // Build the address from the tab and the page (empty values are left out).
  function openList(nextStatus, nextPage) {
    const params = {};
    if (nextStatus !== "pending") params.status = nextStatus;
    if (nextPage) params.page = String(nextPage);
    setSearchParams(params);
  }

  function goToPage(number) {
    openList(status, number);
    window.scrollTo(0, 0); // the new page starts at the top
  }

  return (
    <div className="app-page app-page-wide admin-page">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/admin")}
          aria-label={t("Back to the dashboard")}
        >
          ←
        </button>
        <h1>{t("Reports")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {notice && <p className="alert alert-success">{notice}</p>}

      <div className="tabs" role="tablist">
        {TABS.map(({ status: tabName, title, Icon }) => (
          <button
            key={tabName}
            type="button"
            role="tab"
            aria-selected={status === tabName}
            className={status === tabName ? "tab tab-active" : "tab"}
            onClick={() => openList(tabName, "")}
          >
            <Icon aria-hidden="true" /> {title}
          </button>
        ))}
      </div>

      {!loading && result.error && (
        <p className="alert alert-error">{result.error}</p>
      )}

      {loading ? (
        <div className="account-list">
          {[1, 2, 3].map((number) => (
            <div className="result-card" key={number} aria-hidden="true">
              <div className="result-text">
                <div className="skeleton skeleton-line skeleton-short" />
                <div className="skeleton skeleton-line" />
              </div>
            </div>
          ))}
        </div>
      ) : result.error ? null : result.reports.length === 0 ? (
        <div className="empty-box">
          <FaFlag className="empty-box-icon" />
          <p className="public-empty">
            {status === "pending"
              ? t("No reports waiting.")
              : t("Nothing here yet.")}
          </p>
        </div>
      ) : (
        <div className="account-list">
          {result.reports.map((report) => (
            // A click opens the report (to delete the content or dismiss it).
            <NavLink
              key={report.id}
              className="result-card report-card"
              to={`/admin/reports/${report.id}`}
            >
              <div className="result-text">
                <p className="result-name" dir="auto">
                  <span className="chip report-kind">
                    {TARGET_WORDS[report.target_type]}
                  </span>{" "}
                  {targetName(report)}
                </p>
                <p className="report-reason" dir="auto">
                  {report.reason}
                </p>
                <p className="muted-text report-meta">
                  {t("By")} {report.reporter.username} ·{" "}
                  {reportDay(report.created_at)}
                </p>
              </div>
            </NavLink>
          ))}
        </div>
      )}

      {/* Pages: only when there is more than one page (20 reports in one page). */}
      {!loading && meta && meta.last_page > 1 && (
        <nav className="pager" aria-label={t("Pages")}>
          <button
            className="btn btn-outline"
            type="button"
            disabled={meta.current_page <= 1}
            onClick={() => goToPage(meta.current_page - 1)}
          >
            {t("Previous")}
          </button>
          <span className="muted-text">
            {t("Page")} {meta.current_page} {t("of")} {meta.last_page}
          </span>
          <button
            className="btn btn-outline"
            type="button"
            disabled={meta.current_page >= meta.last_page}
            onClick={() => goToPage(meta.current_page + 1)}
          >
            {t("Next")}
          </button>
        </nav>
      )}
    </div>
  );
}
