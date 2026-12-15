import { createElement, useEffect, useState } from "react";
import { FaCircleCheck, FaClock, FaIdCard } from "react-icons/fa6";
import { useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import { prepareImage } from "../../lib/imageTools";
import {
  getMyVerification,
  sendVerificationRequest,
} from "../../api/verification";
import { useAuth } from "../../auth/useAuth";
import { messageFor } from "../../lib/messages";
import { LOCALE, t } from "../../i18n/i18n";

// The same limits as Laravel (VerificationRequest::MAX_IMAGE_KB = 20 MB, JPG or PNG).
const MAX_SIZE = 20 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png"];

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// A button that opens the "choose a photo" window.
// camera = true: on a phone it opens the camera directly ("environment" = the back camera).
// On a computer both buttons simply open the file window.
function PhotoButton({ text, camera, disabled, onPick }) {
  const hiddenBox = createElement("input", {
    type: "file",
    accept: PHOTO_TYPES.join(","),
    capture: camera ? "environment" : undefined,
    hidden: true,
    disabled,
    onChange: async (event) => {
      const file = event.target.files[0];
      event.target.value = ""; // so choosing the same file again still works
      // No metadata (no GPS place, no phone details), still sharp enough to read (phase 26).
      if (file) onPick(await prepareImage(file, "idCard"));
    },
  });

  return (
    <label
      className={disabled ? "btn btn-outline is-disabled" : "btn btn-outline"}
    >
      {text}
      {hiddenBox}
    </label>
  );
}

// Since when, in a short date: "22 Nov 2026".
function shortDate(value) {
  return new Date(value).toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// "Trust Mark" page (phase 6, feature 34).
// Shows whether my ACTIVE profile is verified, waiting, or was refused,
// and lets it send ONE photo of the ID card (from the device or the camera).
export function VerificationPage() {
  const navigate = useNavigate();
  const { activeProfile } = useAuth();
  const [state, setState] = useState(null); // the answer of GET /me/verification
  const [loading, setLoading] = useState(true);
  const [photo, setPhoto] = useState(null); // { file, url } = the chosen photo
  const [photoError, setPhotoError] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Load the state once when the page opens.
  useEffect(() => {
    let stillHere = true; // the page may close before the answer comes
    getMyVerification()
      .then((answer) => stillHere && setState(answer))
      .catch((apiError) => {
        if (stillHere) setError(messageFor(readApiError(apiError).code));
      })
      .finally(() => stillHere && setLoading(false));
    return () => {
      stillHere = false;
    };
  }, []);

  // The preview address lives in the browser memory: free it when it changes or the page closes.
  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo.url);
    };
  }, [photo]);

  // Check the photo in the browser first (type and size), then show it.
  function pickPhoto(file) {
    setNotice("");
    if (!PHOTO_TYPES.includes(file.type)) {
      setPhotoError("notAnIdPhoto");
      return;
    }
    if (file.size > MAX_SIZE) {
      setPhotoError("idPhotoTooBig");
      return;
    }
    setPhotoError("");
    setPhoto({ file, url: URL.createObjectURL(file) });
  }

  async function handleSend(event) {
    event.preventDefault();
    setError("");
    if (!photo) {
      setPhotoError("chooseIdPhoto");
      return;
    }

    setSending(true);
    try {
      const answer = await sendVerificationRequest(photo.file);
      setState(answer);
      setPhoto(null);
      setNotice(t("Your photo was sent. An admin will check it soon."));
    } catch (apiError) {
      const { code, fields } = readApiError(apiError);
      if (fields.id_image) setPhotoError(fields.id_image);
      // alreadyRequested or alreadyVerified: someone was faster (another tab): show the real state.
      if (code === "alreadyRequested" || code === "alreadyVerified") {
        setState(await getMyVerification().catch(() => state));
        setPhoto(null);
      }
      setError(
        code === "alreadyRequested"
          ? messageFor("verificationWaiting")
          : messageFor(code),
      );
    } finally {
      setSending(false);
    }
  }

  const latest = state?.latest_request ?? null;
  const verified = state?.is_verified === true;
  const waiting = !verified && latest?.status === "pending";
  const refused = !verified && latest?.status === "rejected";
  // The form shows only when there is nothing waiting and no badge yet.
  const canSend = state !== null && !verified && !waiting;

  return (
    <div className="app-page page-ps page-ps-polish">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/settings")}
          aria-label={t("Back to settings")}
        >
          ←
        </button>
        <h1>{t("Trust Mark")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {activeProfile && (
        <p className="home-hello">
          {t("For the profile")}{" "}
          <strong dir="auto">{activeProfile.display_name}</strong>
        </p>
      )}

      {error && <p className="alert alert-error">{error}</p>}
      {notice && <p className="alert alert-success">{notice}</p>}

      {loading && <p className="muted-text">{t("Loading...")}</p>}

      {/* 1. The state of my profile. */}
      {verified && (
        <div className="panel verify-state verify-verified">
          <FaCircleCheck className="verify-icon" />
          <div>
            <h2>{t("Your profile is verified")}</h2>
            <p className="muted-text">
              {t("People see the Trust Mark next to your name")}
              {state.verified_at &&
                t(" since {0}", [shortDate(state.verified_at)])}
              .
            </p>
          </div>
        </div>
      )}
      {waiting && (
        <div className="panel verify-state verify-waiting">
          <FaClock className="verify-icon" />
          <div>
            <h2>{t("Waiting for an admin")}</h2>
            <p className="muted-text">
              {t("You sent your ID photo on")} {shortDate(latest.created_at)}
              {t(". We will send you a notification when an admin answers.")}
            </p>
          </div>
        </div>
      )}
      {refused && (
        <div className="panel verify-state verify-refused">
          <FaIdCard className="verify-icon" />
          <div>
            <h2>{t("Your last request was not accepted")}</h2>
            <p className="muted-text">
              {t(
                "The photo was not clear enough or did not match the account. You can send a new photo.",
              )}
            </p>
          </div>
        </div>
      )}

      {/* 2. The form: one photo of the ID card. */}
      {canSend && (
        <form className="panel field" onSubmit={handleSend}>
          <h2>{t("Get the Trust Mark")}</h2>
          <p className="muted-text verify-intro">
            {t(
              "The Trust Mark tells people that we checked who is behind this profile. Send a clear photo of your ID card. Only the admins can see it.",
            )}
          </p>

          {photo && (
            <div className="verify-preview">
              <Photo url={photo.url} alt={t("Your ID photo")} />
            </div>
          )}

          <div className="verify-buttons">
            <PhotoButton
              text={photo ? t("Change photo") : t("Choose a photo")}
              disabled={sending}
              onPick={pickPhoto}
            />
            <PhotoButton
              text={t("Take a photo")}
              camera
              disabled={sending}
              onPick={pickPhoto}
            />
          </div>
          <span className="field-hint">{t("JPG or PNG, 20 MB at most.")}</span>
          {photoError && (
            <span className="field-error">{messageFor(photoError)}</span>
          )}

          <div className="menu-gap" />
          <button
            className="btn btn-primary btn-block"
            type="submit"
            disabled={sending}
          >
            {sending ? t("Sending...") : t("Send for checking")}
          </button>
        </form>
      )}
    </div>
  );
}
