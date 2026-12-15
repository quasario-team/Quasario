import { useEffect, useState } from "react";
import {
  FaBan,
  FaCircleCheck,
  FaMagnifyingGlass,
  FaUsers,
} from "react-icons/fa6";
import { NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { getAdminAccounts } from "../../api/adminAccounts";
import { readApiError } from "../../api/client";
import { TextInput } from "../../components/ui/TextInput";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// The three tabs: the word Laravel knows ("" = all), the title and the icon.
const TABS = [
  { status: "", title: t("All"), Icon: FaUsers },
  { status: "active", title: t("Active"), Icon: FaCircleCheck },
  { status: "banned", title: t("Banned"), Icon: FaBan },
];

// The state of an account as a small colored label.
const ACCOUNT_STATES = {
  active: { word: t("Active"), className: "status-chip status-accepted" },
  banned: { word: t("Banned"), className: "status-chip status-rejected" },
};

// The filters live in the address (/admin/accounts?status=banned&q=ali&page=2),
// so "Back" from one account returns to the same list and the same page.
const FILTER_NAMES = ["status", "q", "page"];

function filtersFromAddress(searchParams) {
  return Object.fromEntries(
    FILTER_NAMES.map((name) => [name, searchParams.get(name) ?? ""]),
  );
}

// "Accounts" page of the admin (phase 8): find an account and open it.
// The newest accounts come first, 20 in one page.
// bannedOnly = the "Banned accounts" page (/admin/banned): only banned accounts, search by name.
export function AdminAccountsPage({ bannedOnly = false }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = filtersFromAddress(searchParams);
  if (bannedOnly) filters.status = "banned";
  const addressKey = bannedOnly ? `status=banned&${searchParams.toString()}` : searchParams.toString();

  const [words, setWords] = useState(filters.q); // the text box (sent when the admin presses Search)
  const [result, setResult] = useState({
    key: null,
    accounts: [],
    meta: null,
    error: "",
  });

  // Ask Laravel again every time the filters in the address change.
  useEffect(() => {
    const wanted = filtersFromAddress(new URLSearchParams(addressKey));
    getAdminAccounts(wanted)
      .then(({ accounts, meta }) =>
        setResult({ key: addressKey, accounts, meta, error: "" }),
      )
      .catch((error) =>
        setResult({
          key: addressKey,
          accounts: [],
          meta: null,
          error: messageFor(readApiError(error).code),
        }),
      );
  }, [addressKey]);

  // The list on the screen belongs to an older search: we are still loading the new one.
  const loading = result.key !== addressKey;
  const meta = result.meta;

  // Change some filters; any change of a filter goes back to page 1.
  function changeFilters(changes) {
    const next = { ...filters, page: "", ...changes };
    if (bannedOnly) delete next.status;
    const cleaned = Object.fromEntries(
      Object.entries(next).filter(([, value]) => value !== ""),
    );
    setSearchParams(cleaned);
  }

  function handleSearch(event) {
    event.preventDefault();
    changeFilters({ q: words.trim() });
  }

  function goToPage(number) {
    changeFilters({ page: String(number) });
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
        <h1>{bannedOnly ? t("Banned accounts") : t("Accounts")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {!bannedOnly && <div className="tabs" role="tablist">
        {TABS.map(({ status, title, Icon }) => (
          <button
            key={title}
            type="button"
            role="tab"
            aria-selected={filters.status === status}
            className={filters.status === status ? "tab tab-active" : "tab"}
            onClick={() => changeFilters({ status })}
          >
            <Icon aria-hidden="true" /> {title}
          </button>
        ))}
      </div>}

      <form
        className="panel search-panel"
        onSubmit={handleSearch}
        role="search"
      >
        <div className="search-row">
          <TextInput
            id="q"
            label={t("Username, email, phone or profile name")}
            placeholder={t("ali...")}
            maxLength={100}
            value={words}
            onChange={setWords}
          />
          <button className="btn btn-primary search-button" type="submit">
            <FaMagnifyingGlass /> {t("Search")}
          </button>
        </div>
      </form>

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
      ) : result.error ? null : result.accounts.length === 0 ? (
        <div className="empty-box">
          <FaUsers className="empty-box-icon" />
          <p className="public-empty">
            {filters.q
              ? t("No accounts match this search.")
              : t("No accounts here.")}
          </p>
        </div>
      ) : (
        <div className="account-list">
          {result.accounts.map((account) => {
            const state = ACCOUNT_STATES[account.status];
            return (
              // A click opens the page of the account (ban, unban, Trust Mark).
              <NavLink
                key={account.id}
                className="result-card"
                to={`/admin/accounts/${account.id}`}
              >
                <div className="result-text">
                  <p className="result-name">{account.username}</p>
                  <p className="result-job">{account.email}</p>
                  <p className="muted-text account-count">
                    {account.profiles_count === 1
                      ? t("1 profile")
                      : t("{0} profiles", [account.profiles_count])}
                  </p>
                </div>
                <span className={state.className}>{state.word}</span>
              </NavLink>
            );
          })}
        </div>
      )}

      {/* Pages: only when there is more than one page (20 accounts in one page). */}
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
