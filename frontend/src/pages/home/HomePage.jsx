import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  FaList,
  FaMagnifyingGlass,
  FaSun,
} from "react-icons/fa6";
import { FiSearch } from "react-icons/fi";
import { Navigate, NavLink, useSearchParams } from "react-router-dom";
import { getRegistrationLookups } from "../../api/auth";
import { readApiError } from "../../api/client";
import { searchProfiles } from "../../api/publicProfiles";
import { homeSeed, readCards, rememberScroll, restoreScroll, saveCards, whenIdle } from "../../lib/cardCache";
import { searchEvents } from "../../api/events";
import { useAuth } from "../../auth/useAuth";
import { LoadingScreen } from "../../components/layout/LoadingScreen";
import { NearestView } from "../../components/profile/NearestView";
import { Masonry } from "../../components/ui/Masonry";
import {
  ProfilePinCard,
  ProfilePinSkeleton,
} from "../../components/profile/ProfileCard";
import { SelectInput } from "../../components/ui/SelectInput";
import { useCityAreasState } from "../../components/profile/useCityAreas";
import { LandingStage } from "../../components/layout/LandingStage";
import { TextInput } from "../../components/ui/TextInput";
import { messageFor } from "../../lib/messages";
import { pinRatio } from "../../lib/pinSizes";
import { t } from "../../i18n/i18n";


// The filters live in the address (/?q=nagar&city_id=2&page=1), so
// the Back button, a refresh and a shared link all keep the same search.
const FILTER_NAMES = [
  "q",
  "city_id",
  "area_id",
  "job_category_id",
  "job_title_id",
  "page",
];

function filtersFromAddress(searchParams) {
  return Object.fromEntries(
    FILTER_NAMES.map((name) => [name, searchParams.get(name) ?? ""]),
  );
}

// The home page (phase 3, feature 10): search the service providers.
// A visitor and a signed-in user both see it.
export function HomePage() {
  const { status, user, activeProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = filtersFromAddress(searchParams);
  // Phase 20: two ways to see the providers: the list (search) or the nearest 10 (solar system).
  const nearest = searchParams.get("view") === "nearest";
  const addressKey = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== ""),
  ).toString(); // changes when any filter changes

  const [lookups, setLookups] = useState(null); // { cities, job_categories }
  const [words, setWords] = useState(filters.q); // the text box (sent when the user presses Search)
  const [seed] = useState(homeSeed);
  const [results, setResults] = useState(() => {
    // Phase 27: cards kept from the last visit (the same filters) show at once.
    const kept = readCards("home", addressKey);
    return kept
      ? { key: addressKey, cards: kept.cards, meta: kept.meta, error: "" }
      : { key: null, cards: [], meta: null, error: "" };
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const endRef = useRef(null); // an empty line under the cards: seen = load more
  const { areas: cityAreas, loading: areasLoading } = useCityAreasState(
    filters.city_id
  );

  useEffect(() => {
    getRegistrationLookups()
      .then(setLookups)
      .catch(() => setLookups({ cities: [], job_categories: [] }));
  }, []);

  // Ask Laravel again every time the filters in the address change.
  useEffect(() => {
    if (readCards("home", addressKey)) return; // kept cards: no new request
    const wanted = filtersFromAddress(new URLSearchParams(addressKey));
    searchProfiles({ ...wanted, page: 1, seed })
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
  }, [addressKey, seed]);

  // Phase 27: keep the cards, and the scroll place, for the next visit of this page.
  useEffect(() => {
    if (results.key === addressKey && !results.error) {
      saveCards("home", addressKey, { cards: results.cards, meta: results.meta });
    }
  }, [results, addressKey]);

  // Layout effect: its cleanup runs before the page leaves the screen, so the place saved is the real one.
  useLayoutEffect(() => {
    const onScroll = () => rememberScroll("home", addressKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    const kept = readCards("home", addressKey);
    const stopRestore = restoreScroll(kept?.scroll ?? 0);
    return () => {
      window.removeEventListener("scroll", onScroll);
      onScroll();
      stopRestore();
    };
  }, [addressKey]);

  // Load the first events while the browser is idle, so the Events page opens with its cards ready.
  useEffect(() => {
    if (readCards("events", "")) return;
    whenIdle(() =>
      searchEvents({})
        .then(({ cards, meta }) => saveCards("events", "", { cards, meta }))
        .catch(() => {}),
    );
  }, []);

  // The results on the screen belong to an older search: we are still loading the new one.
  const loading = results.key !== addressKey;
  const meta = results.meta;
  const hasMore =
    !loading && meta != null && meta.current_page < meta.last_page;

  // Phase 26: when the empty line under the cards comes near the screen, load the next cards.
  useEffect(() => {
    const end = endRef.current;
    if (!end || !hasMore || loadingMore) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        observer.disconnect();
        setLoadingMore(true);
        const wanted = filtersFromAddress(new URLSearchParams(addressKey));
        searchProfiles({ ...wanted, page: meta.current_page + 1, seed })
          .then(({ cards, meta: nextMeta }) =>
            setResults((old) => {
              if (old.key !== addressKey) return old; // a new search started meanwhile
              const known = new Set(old.cards.map((card) => card.id));
              return {
                ...old,
                cards: [
                  ...old.cards,
                  ...cards.filter((card) => !known.has(card.id)),
                ],
                meta: nextMeta,
              };
            }),
          )
          .catch(() => {
            // Not loaded (no internet): it tries again when the line is seen again.
          })
          .finally(() => setLoadingMore(false));
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, addressKey, meta, seed]);

  if (status === "loading") return <LoadingScreen />;

  // The admin has no profiles: his home is the dashboard.
  if (user?.role === "admin") return <Navigate to="/admin" replace />;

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
    changeFilters({ q: words.trim() });
  }

  function changeView(wanted) {
    if (wanted === "nearest") {
      setSearchParams({ view: "nearest" });
    } else {
      setSearchParams(new URLSearchParams(addressKey));
    }
  }

  function clearFilters() {
    setWords("");
    setSearchParams({});
  }

  const chosenCategory = lookups?.job_categories.find(
    (category) => String(category.id) === filters.job_category_id,
  );
  // Phase 29: the areas of the chosen city (the Area part shows only then).
  // It shows right after a city is picked, even when that city has no areas yet.
  const showArea = filters.city_id !== "";
  const hasFilters = FILTER_NAMES.some(
    (name) => name !== "page" && filters[name] !== "",
  );

  // Not the Nearest view: the list page keeps the dark glass look.
  const planet = !nearest;

  return (
    <div
      className={
        planet
          ? "app-page app-page-wide has-planet-background"
          : "app-page app-page-wide"
      }
    >
      <header className="app-header">
        <h1 className="brand-dark">Quasario</h1>
      </header>

      {/* Empty landing stage, full screen width, above the service cards. */}
      {!nearest && <LandingStage />}

      {/* Phase 28: everything under the city comes up as one sheet over it. */}
      <div className="landing-next">

      {/* Onboarding: the active profile has no photo and no bio yet. */}
      {activeProfile && !activeProfile.profile_image && !activeProfile.bio && (
        <section className="panel home-onboarding">
          <div>
            <h2>{t("Complete your profile")}</h2>
            <p className="muted-text">
              {t("Add a photo and a few words about your work.")}
            </p>
          </div>
          <NavLink className="btn btn-primary" to="/onboarding">
            {t("Start")}
          </NavLink>
        </section>
      )}

      {/* Phase 20: List | Nearest */}
      <div
        className="view-switch"
        role="group"
        aria-label={t("How to show the providers")}
      >
        <button
          type="button"
          className={nearest ? "view-option" : "view-option is-on"}
          aria-pressed={!nearest}
          onClick={() => changeView("list")}
        >
          <FaList aria-hidden="true" /> {t("List")}
        </button>
        <button
          type="button"
          className={nearest ? "view-option is-on" : "view-option"}
          aria-pressed={nearest}
          onClick={() => changeView("nearest")}
        >
          <FaSun aria-hidden="true" /> {t("Nearest")}
        </button>
      </div>

      {nearest ? <NearestView /> : renderList()}
      </div>
    </div>
  );

  // The list (a function, not a component, so the text box keeps its focus).
  function renderList() {
    return (
      <>
        {/* Search box and filters: one bar cut in 4 parts + a round button (design S2). */}
        <form
          className={showArea ? "search-bar search-bar-area" : "search-bar"}
          onSubmit={handleSearch}
          role="search"
        >
          <TextInput
            id="q"
            label={t("Who are you looking for?")}
            placeholder={t("Enter a name...")}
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
            options={lookups?.cities ?? []}
            value={filters.city_id}
            // A new city means the old area does not fit any more.
            onChange={(value) => changeFilters({ city_id: value, area_id: "" })}
          />
          {showArea && (
            <SelectInput
              id="area_id"
              label={t("Area")}
              placeholder={
                areasLoading
                  ? t("Loading areas...")
                  : cityAreas.length > 0
                    ? t("All areas")
                    : t("No areas in this city yet")
              }
              options={cityAreas}
              value={filters.area_id}
              onChange={(value) => changeFilters({ area_id: value })}
              disabled={areasLoading || cityAreas.length === 0}
            />
          )}
          <SelectInput
            id="job_category_id"
            label={t("Job field")}
            placeholder={t("All fields")}
            options={lookups?.job_categories ?? []}
            value={filters.job_category_id}
            // A new field means the old job title does not fit any more.
            onChange={(value) =>
              changeFilters({ job_category_id: value, job_title_id: "" })
            }
          />
          {chosenCategory && (
            <SelectInput
              id="job_title_id"
              label={t("Job title")}
              placeholder={
                chosenCategory ? t("All titles") : t("Choose a field first")
              }
              options={chosenCategory ? chosenCategory.job_titles : []}
              value={filters.job_title_id}
              onChange={(value) => changeFilters({ job_title_id: value })}
              disabled={!chosenCategory}
            />
          )}
        </form>

        {/* Results */}
        <div className="results-head">
          <div className="results-links">
            {hasFilters && (
              <button
                className="link-button"
                type="button"
                onClick={clearFilters}
              >
                {t("Clear filters")}
              </button>
            )}
          </div>
        </div>

        {results.error && !loading && (
          <p className="alert alert-error">{results.error}</p>
        )}

        {loading ? (
          <Masonry
            items={[1, 2, 3, 4, 5, 6, 7, 8].map((number) => ({
              key: number,
              weight: pinRatio(number) + 0.5,
              node: <ProfilePinSkeleton id={number} />,
            }))}
          />
        ) : results.cards.length === 0 ? (
          <div className="empty-box">
            <FiSearch className="empty-box-icon" strokeWidth={2.6} aria-hidden="true" />
            <p className="public-empty">
              {t("No service providers match your search.")}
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
              weight: pinRatio(card.id) + 0.5,
              node: <ProfilePinCard card={card} />,
            }))}
          />
        )}

        {/* Phase 26: the next cards load by themselves near the bottom. */}
        {loadingMore && (
          <Masonry
            className="list-more"
            items={[1, 2, 3, 4].map((number) => ({
              key: number,
              weight: pinRatio(number) + 0.5,
              node: <ProfilePinSkeleton id={number} />,
            }))}
          />
        )}
        {hasMore && (
          <div ref={endRef} className="list-end" aria-hidden="true" />
        )}
        {!loading && !hasMore && results.cards.length > 0 && (
          <p className="list-done muted-text">{t("You have seen everyone.")}</p>
        )}
      </>
    );
  }
}
