import { useEffect, useState } from "react";
import { FaBookmark, FaPen, FaRegBookmark } from "react-icons/fa6";
import { NavLink, useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import { getSaveState, saveProfile, unsaveProfile } from "../../api/savedProfiles";
import { useAuth } from "../../auth/useAuth";
import { t } from "../../i18n/i18n";

// The round button on the right of the cover of a public profile (phase 3, feature 11).
// - Someone else's profile: a bookmark. Empty = not saved, full yellow = saved. A click switches it.
// - One of MY profiles: a pen that opens the Edit page (I cannot save myself).
// onError(code) tells the page what went wrong, so the page can show the message.
export function SaveButton({ profileId, onError }) {
  const { status, user, activeProfile } = useAuth();
  const navigate = useNavigate();
  // What Laravel told us, and for which profile (so an old answer is never used for a new page).
  const [check, setCheck] = useState({
    profileId: null,
    saved: false,
    own: false,
  });
  const [busy, setBusy] = useState(false);

  // The admin has no profiles, so he gets no button.
  const signedIn =
    status === "signedIn" && user.role !== "admin" && activeProfile !== null;
  const isActiveMine = signedIn && activeProfile.id === profileId; // no need to ask Laravel

  // When the page opens: ask Laravel "is this profile saved? is it one of mine?".
  useEffect(() => {
    if (!signedIn || isActiveMine) return;
    getSaveState(profileId)
      .then(({ saved, own }) => setCheck({ profileId, saved, own }))
      .catch(() => setCheck({ profileId, saved: false, own: false }));
  }, [signedIn, isActiveMine, profileId]);

  if (status === "loading" || user?.role === "admin") return null;

  // A visitor: the bookmark is there, but it asks him to sign in first.
  if (status === "guest") {
    return (
      <button
        className="cover-back cover-save"
        type="button"
        aria-label={t("Save")}
        title={t("Save")}
        onClick={() =>
          navigate("/sign-in", {
            state: { notice: t("Sign in to save service providers.") },
          })
        }
      >
        <FaRegBookmark />
      </button>
    );
  }

  const known = check.profileId === profileId; // false while the first answer is coming

  // My own page: a pen to edit it.
  if (isActiveMine || (known && check.own)) {
    return (
      <NavLink
        className="cover-back cover-save"
        to={`/profiles/${profileId}/edit`}
        aria-label={t("Edit my profile")}
        title={t("Edit")}
      >
        <FaPen />
      </NavLink>
    );
  }

  const saved = known && check.saved;

  async function toggle() {
    setBusy(true);
    onError("");
    try {
      if (saved) await unsaveProfile(profileId);
      else await saveProfile(profileId);
      setCheck({ profileId, saved: !saved, own: false });
    } catch (apiError) {
      onError(readApiError(apiError).code); // notFound, networkError ...
    }
    setBusy(false);
  }

  return (
    <button
      className={`cover-back cover-save${saved ? " is-saved" : ""}`}
      type="button"
      aria-label={saved ? t("Remove from saved") : t("Save")}
      aria-pressed={saved}
      title={saved ? t("Remove from saved") : t("Save")}
      disabled={!known || busy}
      onClick={toggle}
    >
      {saved ? <FaBookmark /> : <FaRegBookmark />}
    </button>
  );
}
