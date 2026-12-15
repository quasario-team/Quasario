import { useEffect, useLayoutEffect, useState } from "react";
import { FaCalendarDays, FaMagnifyingGlass } from "react-icons/fa6";
import { useSearchParams } from "react-router-dom";
import { getRegistrationLookups } from "../../api/auth";
import { readApiError } from "../../api/client";
import { searchEvents } from "../../api/events";
import { homeSeed, readCards, rememberScroll, restoreScroll, saveCards, whenIdle } from "../../lib/cardCache";
import { searchProfiles } from "../../api/publicProfiles";
import { EventCard, EventCardSkeleton } from "../../components/events/EventCard";
import { Masonry } from "../../components/ui/Masonry";
import { SelectInput } from "../../components/ui/SelectInput";
import { TextInput } from "../../components/ui/TextInput";
import { messageFor } from "../../lib/messages";
import { pinRatio } from "../../lib/pinSizes";
import { t } from "../../i18n/i18n";
import { LandingStage } from "../../components/layout/LandingStage";

// The filters live in the address (/events?name=fair&city_id=2&page=1), like the home page,
// so the Back button, a refresh and a shared link all keep the same search.
const FILTER_NAMES = ["name", "city_id", "page"];

function filtersFromAddress(searchParams) {
  return Object.fromEntries(
    FILTER_NAMES.map((name) => [name, searchParams.get(name) ?? ""]),
  );
}

// The events page (phase 7, feature 38): the events the admin accepted.
// A visitor and a signed-in user both see it. The newest start date comes first.
export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = filtersFromAddress(searchParams);
  const addressKey = searchParams.toString(); // changes when any filter changes

  const [cities, setCities] = useState([]);
  const [words, setWords] = useState(filters.name); // the text box (sent when the user presses Search)
  const [results, setResults] = useState(() => {
    // Phase 27: cards kept from the last visit (the same filters) show at once.
    const kept = readCards("events", addressKey);
    return kept
      ? { key: addressKey, cards: kept.cards, meta: kept.meta, error: "" }
      : { key: null, cards: [], meta: null, error: "" };
  });

  useEffect(() => {
    getRegistrationLookups()
      .then((lookups) => setCities(lookups.cities))
      .catch(() => setCities([]));
  }, []);

  // Ask Laravel again every time the filters in the address change.
  useEffect(() => {
    if (readCards("events", addressKey)) return; // kept cards: no new request
    const wanted = filtersFromAddress(new URLSearchParams(addressKey));
    searchEvents(wanted)
      .then(({ cards, meta }) =>
        setResults({ key: addressKey, cards, meta, error: "" }),
      )
      .catch((error) =>
        setResults({
          key: addressKey,
          cards: [],
          meta: null,
          error: messageFor(readApiError(error).code),
        }),
      );
  }, [addressKey]);

  // Phase 27: keep the cards, and the scroll place, for the next visit of this page.
  useEffect(() => {
    if (results.key === addressKey && !results.error) {
      saveCards("events", addressKey, { cards: results.cards, meta: results.meta });
    }
  }, [results, addressKey]);

  // Layout effect: its cleanup runs before the page leaves the screen, so the place saved is the real one.
  useLayoutEffect(() => {
    const onScroll = () => rememberScroll("events", addressKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    const kept = readCards("events", addressKey);
    const stopRestore = restoreScroll(kept?.scroll ?? 0);
    return () => {
      window.removeEventListener("scroll", onScroll);
      onScroll();
      stopRestore();
    };
  }, [addressKey]);

  // Load the first home cards while the browser is idle, so Home opens with its cards ready.
  useEffect(() => {
    if (readCards("home", "")) return;
    whenIdle(() =>
      searchProfiles({ page: 1, seed: homeSeed() })
        .then(({ cards, meta }) => saveCards("home", "", { cards, meta }))
        .catch(() => {}),
    );
  }, []);

  // The results on the screen belong to an older search: we are still loading the new one.
  const loading = results.key !== addressKey;
  const meta = results.meta;
  const hasFilters = filters.name !== "" || filters.city_id !== "";

  // Change some filters; any change of a filter goes back to page 1.
  function changeFilters(changes) {
    const next = { ...filters, page: "", ...changes };
    const cleaned = Object.fromEntries(
      Object.entries(next).filter(([, value]) => value !== ""),
    );
    setSearchParams(cleaned);
  }

  function handleSearch(event) {
    event.preventDefault();
    changeFilters({ name: words.trim() });
  }

  function clearFilters() {
    setWords("");
    setSearchParams({});
  }

  function goToPage(number) {
    changeFilters({ page: String(number) });
    window.scrollTo(0, 0); // the new page starts at the top
  }

  return (
    <div className="app-page app-page-wide has-planet-background">
      <header className="app-header">
        <h1 className="brand-dark">Quasario</h1>
      </header>

      {/* The same landing as the home page: the shared 3D city, the list rises over it. */}
      <LandingStage />
      <div className="landing-next">

      {/* Search box and the city: the same glass bar as the home page (phase 26). */}
      <form
        className="search-bar search-bar-events"
        onSubmit={handleSearch}
        role="search"
      >
        <TextInput
          id="name"
          label={t("Event name")}
          placeholder={t("Book fair, exhibition...")}
          maxLength={100}
          value={words}
          onChange={setWords}
            labelAction={
              <button className="search-inline-go" type="submit" aria-label={t("Search")}>
                <FaMagnifyingGlass aria-hidden="true" />
              </button>
            }
        />
        <SelectInput
          id="city_id"
          label={t("City")}
          placeholder={t("All cities")}
          options={cities}
          value={filters.city_id}
          onChange={(value) => changeFilters({ city_id: value })}
        />
      </form>

      {/* Results */}
      <div className="results-head">
        <p className="muted-text">
          {loading
            ? t("Searching...")
            : t("{0} event{1}", [
                meta?.total ?? 0,
                meta?.total === 1 ? "" : "s",
              ])}
        </p>
        {hasFilters && (
          <button className="link-button" type="button" onClick={clearFilters}>
            {t("Clear filters")}
          </button>
        )}
      </div>

      {results.error && !loading && (
        <p className="alert alert-error">{results.error}</p>
      )}

      {loading ? (
        <Masonry
          items={[1, 2, 3, 4, 5, 6].map((number) => ({
            key: number,
            weight: pinRatio(number) + 0.6,
            node: <EventCardSkeleton id={number} />,
          }))}
        />
      ) : results.cards.length === 0 ? (
        <div className="empty-box">
          <FaCalendarDays className="empty-box-icon" />
          <p className="public-empty">
            {hasFilters
              ? t("No events match your search.")
              : t("No events yet.")}
          </p>
          {hasFilters && (
            <button
              className="btn btn-outline"
              type="button"
              onClick={clearFilters}
            >
              {t("Clear filters")}
            </button>
          )}
        </div>
      ) : (
        <Masonry
          items={results.cards.map((card) => ({
            key: card.id,
            weight: pinRatio(card.id) + 0.6,
            node: <EventCard card={card} pin />,
          }))}
        />
      )}

      {/* Pages: only when there is more than one page (12 events in one page). */}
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
    </div>
  );
}
