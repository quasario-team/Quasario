import { useEffect, useState } from "react";
import {
  FaCalendarDays,
  FaCircleCheck,
  FaCircleXmark,
  FaClock,
  FaMagnifyingGlass,
} from "react-icons/fa6";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { getAdminEvents } from "../../api/adminEvents";
import { readApiError } from "../../api/client";
import { EventCard, EventCardSkeleton } from "../../components/events/EventCard";
import { TextInput } from "../../components/ui/TextInput";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// The three tabs: the word Laravel knows, the title and the icon.
const TABS = [
  { status: "pending", title: t("Waiting"), Icon: FaClock },
  { status: "accepted", title: t("Accepted"), Icon: FaCircleCheck },
  { status: "rejected", title: t("Rejected"), Icon: FaCircleXmark },
];

// "Events" page of the admin (phase 7, feature 39).
// Tab Waiting = the events to check (the oldest first, like a queue).
// The tab and the searched name are kept in the address (?status=accepted&name=fair),
// so "Back" from one event returns to the same list.
export function AdminEventsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // A sentence sent by the event page after deleting ("The event was deleted.").
  const notice = location.state?.notice ?? "";
  const [searchParams, setSearchParams] = useSearchParams();
  const asked = searchParams.get("status");
  const status = TABS.some((tab) => tab.status === asked) ? asked : "pending";
  const name = searchParams.get("name") ?? "";
  const listKey = `${status}|${name}`; // changes when the tab or the name changes

  const [words, setWords] = useState(name); // the text box (sent when the admin presses Search)
  const [result, setResult] = useState({ key: null, events: [], error: "" });

  // Load again when the tab or the searched name changes.
  useEffect(() => {
    getAdminEvents(status, name)
      .then((events) => setResult({ key: listKey, events, error: "" }))
      .catch((error) =>
        setResult({
          key: listKey,
          events: [],
          error: messageFor(readApiError(error).code),
        }),
      );
  }, [status, name, listKey]);

  // While the list of THIS tab / search is not here yet, we show the grey cards.
  const loaded = result.key === listKey;

  // Build the address from the tab and the name (empty values are left out).
  function openList(nextStatus, nextName) {
    const params = {};
    if (nextStatus !== "pending") params.status = nextStatus;
    if (nextName) params.name = nextName;
    setSearchParams(params);
  }

  function handleSearch(event) {
    event.preventDefault();
    openList(status, words.trim());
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
        <h1>{t("Events")}</h1>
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
            onClick={() => openList(tabName, name)}
          >
            <Icon aria-hidden="true" /> {title}
          </button>
        ))}
      </div>

      <form
        className="panel search-panel"
        onSubmit={handleSearch}
        role="search"
      >
        <div className="search-row">
          <TextInput
            id="name"
            label={t("Event name")}
            placeholder={t("Book fair...")}
            maxLength={100}
            value={words}
            onChange={setWords}
          />
          <button className="btn btn-primary search-button" type="submit">
            <FaMagnifyingGlass /> {t("Search")}
          </button>
        </div>
      </form>

      {result.error && loaded && (
        <p className="alert alert-error">{result.error}</p>
      )}

      {!loaded ? (
        <div className="event-grid">
          {[1, 2, 3].map((number) => (
            <EventCardSkeleton key={number} />
          ))}
        </div>
      ) : result.error ? null : result.events.length === 0 ? (
        <div className="empty-box">
          <FaCalendarDays className="empty-box-icon" />
          <p className="public-empty">
            {name
              ? t("No events match this name.")
              : status === "pending"
                ? t("No events waiting.")
                : t("Nothing here yet.")}
          </p>
        </div>
      ) : (
        <div className="event-grid">
          {result.events.map((card) => (
            // A click opens the admin page of the event (to check, accept, reject or delete).
            <EventCard
              key={card.id}
              card={card}
              to={`/admin/events/${card.id}`}
            >
              <span className="muted-text event-card-owner">
                {t("By")} {card.owner.display_name}
              </span>
            </EventCard>
          ))}
        </div>
      )}
    </div>
  );
}
