import { createElement, useState } from "react";
import { readApiError } from "../../api/client";
import { uploadProfileImages } from "../../api/profiles";
import { messageFor } from "../../lib/messages";
import { ImagePickerButton } from "../ui/ImagePickerButton";
import { ProfilePinCard } from "./ProfileCard";
import { t } from "../../i18n/i18n";
import { pinRatio } from "../../lib/pinSizes";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// The same rules as the backend (UploadProfileImagesRequest).
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 20 * 1024 * 1024; // 20 MB

// Top of the "Edit profile" page: the cover picture, the round picture
// and the name, like the profile design. Each picture is uploaded at once.
export function ProfileImagesEditor({ profile, onUploaded }) {
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showPreview, setShowPreview] = useState(false); // phase 26: the card as people see it

  async function upload(field, file) {
    setError("");

    // Check in the browser first, so the user does not wait for nothing.
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError(messageFor("notAnImage"));
      return;
    }
    if (file.size > MAX_SIZE) {
      setError(messageFor("imageTooBig"));
      return;
    }

    setUploading(true);
    try {
      const updated = await uploadProfileImages(profile.id, { [field]: file });
      onUploaded(updated);
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
    setUploading(false);
  }

  return (
    <section className="profile-hero">
      <div className="profile-cover">
        {profile.cover_image && (
          <Photo url={profile.cover_image} alt={t("Cover")} />
        )}
      </div>

      <div className="profile-hero-row">
        <div className="profile-avatar">
          {profile.display_image ? (
            <Photo url={profile.display_image} alt={profile.display_name} />
          ) : (
            <span aria-hidden="true">
              {profile.display_name.charAt(0).toUpperCase()}
            </span>
          )}
        </div>
        <h2>{profile.display_name}</h2>
      </div>

      {error && <p className="alert alert-error">{error}</p>}

      <div className="profile-hero-actions">
        <ImagePickerButton
          label={uploading ? t("Uploading...") : t("Change photo")}
          onPick={(file) => upload("profileImage", file)}
          preset="avatar"
          frame={{ ratio: 1, round: true, kind: "avatar", label: t("Profile picture") }}
          disabled={uploading}
        />
        <ImagePickerButton
          label={uploading ? t("Uploading...") : t("Change cover")}
          onPick={(file) => upload("coverImage", file)}
          preset="card"
          frame={{ ratio: 16 / 9, kind: "cover", label: t("Cover") }}
          disabled={uploading}
        />
        {/* Phase 26: the big picture of the card in the lists (the Pinterest look). */}
        <ImagePickerButton
          label={uploading ? t("Uploading...") : t("Change card picture")}
          onPick={(file) => upload("cardImage", file)}
          preset="card"
          frame={{ ratio: 1 / pinRatio(profile.id), kind: "card", label: t("Card picture") }}
          disabled={uploading}
        />
        <button
          className="btn btn-outline"
          type="button"
          aria-expanded={showPreview}
          onClick={() => setShowPreview((open) => !open)}
        >
          {showPreview ? t("Hide preview") : t("Preview my card")}
        </button>
      </div>
      {showPreview && (
        <div className="pin-preview">
          <p className="field-hint">{t("This is how people see your card.")}</p>
          <div className="pin-preview-card" inert>
            <ProfilePinCard card={profile} />
          </div>
        </div>
      )}
      <p className="field-hint">{t("JPG, PNG or WEBP, up to 20 MB.")}</p>
    </section>
  );
}
