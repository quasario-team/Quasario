import { placeName } from "../../api/areas";
import { createElement, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import { activateProfile, deleteProfile, getMyProfiles } from "../../api/profiles";
import { useAuth } from "../../auth/useAuth";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// The same limit as the backend (ProfileService): at most 5 profiles.
const MAX_PROFILES = 5;

// "My profiles" page (phase 2, features 4 and 5): list, add, edit, delete, switch.
export function MyProfilesPage() {
  const navigate = useNavigate();
  const { refreshMe } = useAuth();
  const [profiles, setProfiles] = useState(null); // null = still loading
  const [error, setError] = useState("");
  const [toDelete, setToDelete] = useState(null); // the profile in the confirm window
  const [deleting, setDeleting] = useState(false);
  const [switching, setSwitching] = useState(false);

  // When the page opens: ask Laravel for my profiles.
  useEffect(() => {
    getMyProfiles()
      .then(setProfiles)
      .catch((apiError) => {
        setError(messageFor(readApiError(apiError).code));
        setProfiles([]);
      });
  }, []);

  // Feature 5 "switch profile": this profile becomes the active one.
  async function handleActivate(profile) {
    setError("");
    setSwitching(true);
    try {
      await activateProfile(profile.id);
      // The list shows the active profile first: load it again.
      setProfiles(await getMyProfiles());
      // The home page shows the active profile: tell it too.
      await refreshMe();
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
    setSwitching(false);
  }

  async function handleDelete() {
    setError("");
    setDeleting(true);
    try {
      await deleteProfile(toDelete.id);
      // Load the list again: if we deleted the active profile,
      // Laravel made another one active.
      setProfiles(await getMyProfiles());
      // Also tell the rest of the site (home page) which profile is active now.
      await refreshMe();
    } catch (apiError) {
      // lastProfile, notFound, server off ...
      setError(messageFor(readApiError(apiError).code));
    }
    setDeleting(false);
    setToDelete(null);
  }

  return (
    <div className="app-page page-ps my-profiles-page">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/")}
          aria-label={t("Back to home")}
        >
          ←
        </button>
        <h1>{t("My profiles")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {error && <p className="alert alert-error">{error}</p>}

      {profiles === null ? (
        <p className="muted-text">{t("Loading...")}</p>
      ) : (
        <>
          <ul className="mp-list">
            {profiles.map((profile) => (
              <li
                className={profile.is_active ? "mp-card is-active" : "mp-card"}
                key={profile.id}
              >
                {/* The top of the card opens the page of this profile, as other people see it. */}
                <NavLink
                  className="mp-top"
                  to={`/p/${profile.id}`}
                  aria-label={t("Open the page of {0}", [profile.display_name])}
                >
                  <span className="mp-avatar">
                    {profile.display_image ? (
                      <Photo
                        url={profile.display_image}
                        alt={profile.display_name}
                      />
                    ) : (
                      profile.display_name.charAt(0).toUpperCase()
                    )}
                  </span>
                  <span className="mp-text">
                    <span className="mp-name-row">
                      <span className="mp-name" dir="auto">
                        {profile.display_name}
                      </span>
                      {profile.is_active && (
                        <span className="mp-badge">{t("Active")}</span>
                      )}
                    </span>
                    <span className="mp-meta">
                      {profile.job_title.name} · {placeName(profile)}
                    </span>
                    <span className="mp-view">{t("View my page →")}</span>
                  </span>
                </NavLink>

                <div className="mp-actions">
                  {!profile.is_active && (
                    <button
                      className="btn btn-primary mp-use"
                      type="button"
                      onClick={() => handleActivate(profile)}
                      disabled={switching}
                    >
                      {switching ? t("Switching...") : t("Use this profile")}
                    </button>
                  )}
                  <NavLink
                    className="btn mp-edit"
                    to={`/profiles/${profile.id}/edit`}
                  >
                    {t("Edit")}
                  </NavLink>
                  {/* The last profile cannot be deleted (backend: lastProfile). */}
                  <button
                    className="btn mp-delete"
                    type="button"
                    onClick={() => setToDelete(profile)}
                    disabled={profiles.length === 1}
                  >
                    {t("Delete")}
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {profiles.length < MAX_PROFILES ? (
            <NavLink className="btn btn-primary btn-block mp-add" to="/profiles/new">
              {t("Add profile")}
            </NavLink>
          ) : (
            <p className="muted-text">
              {t("An account can have at most")} {MAX_PROFILES} {t("profiles.")}
            </p>
          )}
          <p className="field-hint mp-count">
            {profiles.length} / {MAX_PROFILES} {t("profiles")}
          </p>
        </>
      )}

      {toDelete && (
        <ConfirmDialog
          title={t('Delete "{0}"?', [toDelete.display_name])}
          text={t(
            "This profile and everything in it will be deleted. This cannot be undone.",
          )}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={deleting}
          onCancel={() => setToDelete(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
