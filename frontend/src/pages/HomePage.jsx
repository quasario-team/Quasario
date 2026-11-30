import { useEffect, useState } from "react";
import {
  FaBookmark,
  FaGear,
  FaMagnifyingGlass,
  FaMapLocationDot,
  FaUserGroup,
} from "react-icons/fa6";
import { Navigate, NavLink, useSearchParams } from "react-router-dom";
import { getRegistrationLookups } from "../api/auth";
import { readApiError } from "../api/client";
import { searchProfiles } from "../api/publicProfiles";
import { useAuth } from "../auth/useAuth";
import { LoadingScreen } from "../components/LoadingScreen";
import { ProfileCard, ProfileCardSkeleton } from "../components/ProfileCard";
import { SelectInput } from "../components/SelectInput";
import { TextInput } from "../components/TextInput";
import { messageFor } from "../messages";

// The filters live in the address (/?q=nagar&city_id=2&page=1), so
// the Back button, a refresh and a shared link all keep the same search.
const FILTER_NAMES = [
  "q",
  "city_id",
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
  const addressKey = searchParams.toString(); // changes when any filter changes

  const [lookups, setLookups] = useState(null); // { cities, job_categories }
  const [words, setWords] = useState(filters.q); // the text box (sent when the user presses Search)
  const [results, setResults] = useState({
    key: null,
    cards: [],
    meta: null,
    error: "",
  });

  useEffect(() => {
    getRegistrationLookups()
      .then(setLookups)
      .catch(() => setLookups({ cities: [], job_categories: [] }));
  }, []);

  // Ask Laravel again every time the filters in the address change.
  useEffect(() => {
    const wanted = filtersFromAddress(new URLSearchParams(addressKey));
    searchProfiles(wanted)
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

  // The results on the screen belong to an older search: we are still loading the new one.
  const loading = results.key !== addressKey;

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

  function clearFilters() {
    setWords("");
    setSearchParams({});
  }

  const chosenCategory = lookups?.job_categories.find(
    (category) => String(category.id) === filters.job_category_id,
  );
  const hasFilters = FILTER_NAMES.some(
    (name) => name !== "page" && filters[name] !== "",
  );
  const meta = results.meta;
  const mapFilters = new URLSearchParams(
    Object.entries(filters).filter(
      ([name, value]) => name !== "page" && value !== "",
    ),
  ).toString();

  return (
    <div className="app-page app-page-wide">
      <header className="app-header">
        <h1 className="brand-dark">Quasario</h1>
        {status === "guest" ? (
          <div className="header-actions">
            <NavLink className="btn btn-outline" to="/sign-in">
              Sign in
            </NavLink>
            <NavLink className="btn btn-primary" to="/sign-up">
              Sign up
            </NavLink>
          </div>
        ) : (
          <div className="header-actions">
            <NavLink
              className="icon-link"
              to="/saved"
              aria-label="Saved"
              title="Saved"
            >
              <FaBookmark />
            </NavLink>
            <NavLink
              className="icon-link"
              to="/profiles"
              aria-label="My profiles"
              title="My profiles"
            >
              <FaUserGroup />
            </NavLink>
            <NavLink
              className="icon-link"
              to="/settings"
              aria-label="Settings"
              title="Settings"
            >
              <FaGear />
            </NavLink>
          </div>
        )}
      </header>

      {status === "signedIn" && (
        <p className="home-hello">
          Hello,{" "}
          <strong>
            {activeProfile ? activeProfile.display_name : user.username}
          </strong>
        </p>
      )}

      {/* Onboarding: the active profile has no photo and no bio yet. */}
      {activeProfile && !activeProfile.profile_image && !activeProfile.bio && (
        <section className="panel home-onboarding">
          <div>
            <h2>Complete your profile</h2>
            <p className="muted-text">
              Add a photo and a few words about your work.
            </p>
          </div>
          <NavLink className="btn btn-primary" to="/onboarding">
            Start
          </NavLink>
        </section>
      )}

      {/* Search box and filters */}
      <form
        className="panel search-panel"
        onSubmit={handleSearch}
        role="search"
      >
        <div className="search-row">
          <TextInput
            id="q"
            label="What do you need?"
            placeholder="Electrician, teacher, a name..."
            maxLength={100}
            value={words}
            onChange={setWords}
          />
          <button className="btn btn-primary search-button" type="submit">
            <FaMagnifyingGlass /> Search
          </button>
        </div>

        <div className="filters">
          <SelectInput
            id="city_id"
            label="City"
            placeholder="All cities"
            options={lookups?.cities ?? []}
            value={filters.city_id}
            onChange={(value) => changeFilters({ city_id: value })}
          />
          <SelectInput
            id="job_category_id"
            label="Job field"
            placeholder="All fields"
            options={lookups?.job_categories ?? []}
            value={filters.job_category_id}
            // A new field means the old job title does not fit any more.
            onChange={(value) =>
              changeFilters({ job_category_id: value, job_title_id: "" })
            }
          />
          <SelectInput
            id="job_title_id"
            label="Job title"
            placeholder={chosenCategory ? "All titles" : "Choose a field first"}
            options={chosenCategory ? chosenCategory.job_titles : []}
            value={filters.job_title_id}
            onChange={(value) => changeFilters({ job_title_id: value })}
            disabled={!chosenCategory}
          />
        </div>
      </form>

      {/* Results */}
      <div className="results-head">
        <p className="muted-text">
          {loading
            ? "Searching..."
            : `${meta?.total ?? 0} service provider${meta?.total === 1 ? "" : "s"}`}
        </p>
        <div className="results-links">
          {hasFilters && (
            <button
              className="link-button"
              type="button"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          )}
          {/* The same search on the map (the page number is not needed there). */}
          <NavLink className="link-button map-link" to={`/map?${mapFilters}`}>
            <FaMapLocationDot /> Show on map
          </NavLink>
        </div>
      </div>

      {results.error && !loading && (
        <p className="alert alert-error">{results.error}</p>
      )}

      {loading ? (
        <div className="card-grid">
          {[1, 2, 3, 4, 5, 6].map((number) => (
            <ProfileCardSkeleton key={number} />
          ))}
        </div>
      ) : results.cards.length === 0 ? (
        <div className="empty-box">
          <FaMagnifyingGlass className="empty-box-icon" />
          <p className="public-empty">
            No service providers match your search.
          </p>
          {hasFilters && (
            <button
              className="btn btn-outline"
              type="button"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="card-grid">
          {results.cards.map((card) => (
            <ProfileCard key={card.id} card={card} />
          ))}
        </div>
      )}

      {/* Pages: only when there is more than one page. */}
      {!loading && meta && meta.last_page > 1 && (
        <nav className="pager" aria-label="Pages">
          <button
            className="btn btn-outline"
            type="button"
            disabled={meta.current_page <= 1}
            onClick={() =>
              changeFilters({ ...filters, page: String(meta.current_page - 1) })
            }
          >
            Previous
          </button>
          <span className="muted-text">
            Page {meta.current_page} of {meta.last_page}
          </span>
          <button
            className="btn btn-outline"
            type="button"
            disabled={meta.current_page >= meta.last_page}
            onClick={() =>
              changeFilters({ ...filters, page: String(meta.current_page + 1) })
            }
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
