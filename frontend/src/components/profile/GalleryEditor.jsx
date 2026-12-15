import { createElement, useEffect, useState } from "react";
import { readApiError } from "../../api/client";
import {
  addGalleryImage,
  deleteGalleryImage,
  getGallery,
} from "../../api/profiles";
import { messageFor } from "../../lib/messages";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ImagePickerButton } from "../ui/ImagePickerButton";
import { TextInput } from "../ui/TextInput";
import { t } from "../../i18n/i18n";

// The same rules as the backend (StoreGalleryImageRequest, GalleryImage::MAX_PER_PROFILE).
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 20 * 1024 * 1024; // 20 MB
const MAX_PICTURES = 30;

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// "Work gallery" box of the Edit profile page (phase 2, feature 7).
export function GalleryEditor({ profileId }) {
  const [pictures, setPictures] = useState(null); // null = still loading
  const [description, setDescription] = useState("");
  const [staged, setStaged] = useState(null); // the chosen picture, waiting for its description
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    getGallery(profileId)
      .then(setPictures)
      .catch((apiError) => {
        setError(messageFor(readApiError(apiError).code));
        setPictures([]);
      });
  }, [profileId]);

  // Free the preview picture when it is replaced, and when the editor closes.
  function dropStaged() {
    setStaged((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
  }

  // Step 1: choose the picture (nothing is sent yet).
  function handlePick(file) {
    setError("");
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError(messageFor("notAnImage"));
      return;
    }
    if (file.size > MAX_SIZE) {
      setError(messageFor("imageTooBig"));
      return;
    }
    setDescription("");
    setStaged({ file, url: URL.createObjectURL(file) });
  }

  // Step 2: write the description (optional) and add the picture.
  async function handleAdd() {
    if (!staged) return;
    setError("");
    setUploading(true);
    try {
      const added = await addGalleryImage(profileId, staged.file, description.trim());
      // The newest picture goes first, like the list from Laravel.
      setPictures((current) => [added, ...current]);
      setDescription("");
      dropStaged();
    } catch (apiError) {
      // galleryFull, invalidField, notFound ...
      setError(messageFor(readApiError(apiError).code));
    }
    setUploading(false);
  }

  async function handleDelete() {
    setError("");
    setDeleting(true);
    try {
      await deleteGalleryImage(profileId, toDelete.id);
      setPictures((current) =>
        current.filter((picture) => picture.id !== toDelete.id),
      );
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
    setDeleting(false);
    setToDelete(null);
  }

  const isFull = pictures !== null && pictures.length >= MAX_PICTURES;

  return (
    <section className="panel">
      <h2>{t("Work gallery")}</h2>
      {error && <p className="alert alert-error">{error}</p>}

      {pictures === null ? (
        <p className="muted-text">{t("Loading...")}</p>
      ) : (
        <>
          {pictures.length === 0 && (
            <p className="muted-text">
              {t("No pictures yet. Show people your work!")}
            </p>
          )}

          <div className="ge-grid">
            {pictures.map((picture) => (
              <div className="ge-item" key={picture.id}>
                <div className="ge-photo">
                  <Photo
                    url={picture.image}
                    alt={picture.description ?? t("Work picture")}
                  />
                </div>
                <button
                  className="gallery-delete"
                  type="button"
                  aria-label={t("Delete picture")}
                  onClick={() => setToDelete(picture)}
                >
                  ×
                </button>
                {picture.description && (
                  <p className="ge-caption" dir="auto">{picture.description}</p>
                )}
              </div>
            ))}
          </div>

          {isFull ? (
            <p className="muted-text">
              {t("The gallery is full (")}
              {MAX_PICTURES} {t("pictures).")}
            </p>
          ) : staged ? (
            <div className="gallery-stage">
              <div className="gallery-stage-photo"><Photo url={staged.url} alt={t("Work picture")} /></div>
              <TextInput
                id="gallery_description"
                label={t("Write a description for this picture (optional)")}
                maxLength={500}
                value={description}
                onChange={setDescription}
                autoFocus
              />
              <div className="gallery-stage-actions">
                <button type="button" className="btn btn-primary" disabled={uploading} onClick={handleAdd}>
                  {uploading ? t("Uploading...") : t("Add to the gallery")}
                </button>
                <button type="button" className="btn btn-outline" disabled={uploading} onClick={dropStaged}>
                  {t("Cancel")}
                </button>
              </div>
            </div>
          ) : (
            <div className="form gallery-add">
              <ImagePickerButton label={t("Add picture")} onPick={handlePick} disabled={uploading} />
            </div>
          )}
          <p className="field-hint text-end">
            {pictures.length} / {MAX_PICTURES}{" "}
            {t("pictures · JPG, PNG or WEBP, up to 20 MB")}
          </p>
        </>
      )}

      {toDelete && (
        <ConfirmDialog
          title={t("Delete this picture?")}
          text={t(
            "It will be removed from your gallery. This cannot be undone.",
          )}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={deleting}
          onCancel={() => setToDelete(null)}
          onConfirm={handleDelete}
        />
      )}
    </section>
  );
}
