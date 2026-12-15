import { createElement, useEffect, useRef, useState } from "react";
import { FaXmark } from "react-icons/fa6";
import { useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import { prepareImage } from "../../lib/imageTools";
import { createEndorsementRequest } from "../../api/endorsements";
import { useAuth } from "../../auth/useAuth";
import { PeoplePicker } from "../../components/profile/PeoplePicker";
import { PersonRow } from "../../components/profile/PersonRow";
import { TextArea } from "../../components/ui/TextArea";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// The same limits as Laravel (EndorsementRequest::MAX_IMAGES and MESSAGE_MAX).
const MAX_IMAGES = 20;
const MESSAGE_MAX = 1000;
const MAX_SIZE = 20 * 1024 * 1024; // 20 MB
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// A button that opens the "choose pictures" window. "multiple" = several at once.
function AddPhotosButton({ disabled, onPick }) {
  const hiddenBox = createElement("input", {
    type: "file",
    accept: IMAGE_TYPES.join(","),
    multiple: true,
    hidden: true,
    disabled,
    onChange: async (event) => {
      const files = Array.from(event.target.files);
      event.target.value = ""; // so choosing the same file again still works
      if (files.length === 0) return;
      // No metadata, smaller (phase 26).
      onPick(await Promise.all(files.map((file) => prepareImage(file, "photo"))));
    },
  });

  return (
    <label
      className={disabled ? "btn btn-outline is-disabled" : "btn btn-outline"}
    >
      {t("Add pictures")}
      {hiddenBox}
    </label>
  );
}

// "Ask for an endorsement" page (phase 5, feature 31).
// My ACTIVE profile chooses ONE person, writes a message to him ("please rate
// my work"), adds 1 to 20 pictures of the work from the device, and sends.
// The person gets a notification.
export function NewEndorsementRequestPage() {
  const navigate = useNavigate();
  const { activeProfile } = useAuth();
  const [endorser, setEndorser] = useState(null); // the chosen person
  const [message, setMessage] = useState(""); // my words to him
  const [pictures, setPictures] = useState([]); // [{ file, url }]
  const [errors, setErrors] = useState({}); // { endorser, message, images: code }
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // A preview address lives in the browser memory: free them all when the page closes.
  const picturesRef = useRef(pictures);
  useEffect(() => {
    picturesRef.current = pictures; // always the newest list
  }, [pictures]);
  useEffect(
    () => () =>
      picturesRef.current.forEach((picture) =>
        URL.revokeObjectURL(picture.url),
      ),
    [],
  );

  // The person pressed "Choose": keep him and close the search box.
  async function choose(person) {
    setEndorser(person);
    setErrors((current) => ({ ...current, endorser: undefined }));
  }

  // Check the new files in the browser first (type, size, at most 20 in all).
  function addPictures(files) {
    let problem;
    const good = [];
    files.forEach((file) => {
      if (!IMAGE_TYPES.includes(file.type)) problem = "notAnImage";
      else if (file.size > MAX_SIZE) problem = "imageTooBig";
      else good.push(file);
    });
    const room = MAX_IMAGES - pictures.length;
    if (good.length > room) problem = "tooManyImages";

    const added = good
      .slice(0, room)
      .map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPictures((current) => [...current, ...added]);
    setErrors((current) => ({ ...current, images: problem }));
  }

  function removePicture(index) {
    URL.revokeObjectURL(pictures[index].url); // free its preview
    setPictures((current) => current.filter((_, place) => place !== index));
    setErrors((current) => ({ ...current, images: undefined }));
  }

  async function handleSend(event) {
    event.preventDefault();
    setError("");

    const found = {};
    if (!endorser) found.endorser = "chooseEndorser";
    if (message.trim() === "") found.message = "writeMessage";
    if (pictures.length === 0) found.images = "chooseImages";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSending(true);
    try {
      const request = await createEndorsementRequest(
        endorser.id,
        message.trim(),
        pictures.map((picture) => picture.file),
      );
      // Open the new request (replace = "Back" does not return to this form).
      navigate(`/endorsements/requests/${request.id}`, { replace: true });
    } catch (apiError) {
      const { code, fields } = readApiError(apiError);
      // Laravel names a bad picture "images.2": show it under the pictures.
      const imageField = Object.keys(fields).find((name) =>
        name.startsWith("images"),
      );
      setErrors({
        endorser: fields.endorser_id,
        message: fields.message,
        images: imageField ? fields[imageField] : undefined,
      });
      // profileNotFound, selfSelection, alreadyRequested, validationFailed ...
      setError(messageFor(code));
      setSending(false);
    }
  }

  return (
    <div className="app-page page-ps page-ps-polish">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/endorsements?box=sent")}
          aria-label={t("Back to endorsements")}
        >
          ←
        </button>
        <h1>{t("Ask for an endorsement")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {activeProfile && (
        <p className="home-hello">
          {t("For the work of")}{" "}
          <strong dir="auto">{activeProfile.display_name}</strong>
        </p>
      )}

      {error && <p className="alert alert-error">{error}</p>}

      <form className="endorsement-new" onSubmit={handleSend}>
        <div className="panel field">
          <h2>{t("1. Who should endorse you?")}</h2>
          {endorser ? (
            <PersonRow person={endorser}>
              <button
                className="btn btn-outline btn-small"
                type="button"
                onClick={() => setEndorser(null)}
                disabled={sending}
              >
                {t("Change")}
              </button>
            </PersonRow>
          ) : (
            <PeoplePicker
              label={t("Search by name")}
              actionText={t("Choose")}
              busyText={t("Choose")}
              statusFor={(person) =>
                person.id === activeProfile?.id ? t("You") : null
              }
              onInvite={choose}
            />
          )}
          {errors.endorser && (
            <span className="field-error">{messageFor(errors.endorser)}</span>
          )}
        </div>

        <div className="panel field">
          <h2>{t("2. Your message")}</h2>
          <TextArea
            id="message"
            label={t("Tell them what you want")}
            placeholder={t(
              "Hello, I fixed your kitchen last week. Could you rate my work?",
            )}
            value={message}
            onChange={(value) => {
              setMessage(value);
              setErrors((current) => ({ ...current, message: undefined }));
            }}
            error={errors.message}
            hint={`${message.length}/${MESSAGE_MAX}`}
            maxLength={MESSAGE_MAX}
            rows={4}
            dir="auto"
          />
        </div>

        <div className="panel field">
          <h2>
            {t("3. Pictures of the work (")}
            {pictures.length}/{MAX_IMAGES})
          </h2>
          {pictures.length > 0 && (
            <div className="gallery-grid">
              {pictures.map((picture, index) => (
                <div className="gallery-item" key={picture.url}>
                  <Photo url={picture.url} alt={picture.file.name} />
                  <button
                    className="gallery-delete"
                    type="button"
                    onClick={() => removePicture(index)}
                    disabled={sending}
                    aria-label={t("Remove this picture")}
                  >
                    <FaXmark />
                  </button>
                </div>
              ))}
            </div>
          )}
          <AddPhotosButton
            disabled={sending || pictures.length >= MAX_IMAGES}
            onPick={addPictures}
          />
          <span className="field-hint">
            {t("JPG, PNG or WEBP, 20 MB each, from 1 to")} {MAX_IMAGES}{" "}
            {t("pictures. You can choose several at once.")}
          </span>
          {errors.images && (
            <span className="field-error">{messageFor(errors.images)}</span>
          )}
        </div>

        <div className="menu-gap" />
        <button
          className="btn btn-primary btn-block"
          type="submit"
          disabled={sending}
        >
          {sending ? t("Sending...") : t("Send the request")}
        </button>
      </form>
    </div>
  );
}
