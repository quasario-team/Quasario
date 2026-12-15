import { useEffect, useState } from "react";
import { FaRegBookmark } from "react-icons/fa6";
import { NavLink, useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import { getSavedProfiles } from "../../api/savedProfiles";
import { useAuth } from "../../auth/useAuth";
import { ProfileCard, ProfileCardSkeleton } from "../../components/profile/ProfileCard";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// "Saved" page (phase 3, feature 11): the providers my ACTIVE profile saved.
// Address: /saved. The page keeps its shape: grey cards while loading, a calm box when empty.
export function SavedPage() {
  const navigate = useNavigate();
  const { activeProfile } = useAuth();
  const [page, setPage] = useState(1);
  const [results, setResults] = useState({
    page: null,
    cards: [],
    meta: null,
    error: "",
  });

  // Ask Laravel again when the page number changes.
  useEffect(() => {
    getSavedProfiles(page)
      .then(({ cards, meta }) => setResults({ page, cards, meta, error: "" }))
      .catch((error) =>
        setResults({
          page,
          cards: [],
          meta: null,
          error: messageFor(readApiError(error).code),
        }),
      );
  }, [page]);

  // The cards on the screen belong to another page number: the new one is still loading.
  const loading = results.page !== page;
  const meta = results.meta;

  return (
    <div className="app-page app-page-wide page-ps">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/")}
          aria-label={t("Back to home")}
        >
          ←
        </button>
        <h1>{t("Saved")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {/* Each profile has its own list, so we say whose list this is. */}
      {activeProfile && (
        <p className="home-hello">
          {t("Saved by")} <strong>{activeProfile.display_name}</strong>
        </p>
      )}

      {results.error && !loading && (
        <p className="alert alert-error">{results.error}</p>
      )}

      {loading ? (
        <div className="card-grid">
          {[1, 2, 3].map((number) => (
            <ProfileCardSkeleton key={number} />
          ))}
        </div>
      ) : results.cards.length === 0 ? (
        <div className="empty-box">
          <FaRegBookmark className="empty-box-icon" />
          <p className="public-empty">{t("You have not saved anyone yet.")}</p>
          <p className="muted-text">
            {t(
              "Open the page of a service provider and press the bookmark to keep it here.",
            )}
          </p>
          <NavLink className="btn btn-outline" to="/">
            {t("Find service providers")}
          </NavLink>
        </div>
      ) : (
        <div className="card-grid">
          {results.cards.map((card) => (
            <ProfileCard key={card.id} card={card} />
          ))}
        </div>
      )}

      {/* Pages: only when there are more than 12 saved providers. */}
      {!loading && meta && meta.last_page > 1 && (
        <nav className="pager" aria-label={t("Pages")}>
          <button
            className="btn btn-outline"
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {t("Previous")}
          </button>
          <span className="muted-text">
            {t("Page")} {meta.current_page} {t("of")} {meta.last_page}
          </span>
          <button
            className="btn btn-outline"
            type="button"
            disabled={page >= meta.last_page}
            onClick={() => setPage(page + 1)}
          >
            {t("Next")}
          </button>
        </nav>
      )}
    </div>
  );
}
