import { createElement, useEffect, useMemo, useState } from "react";
import { FaTrash } from "react-icons/fa6";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { readApiError } from "../../api/client";
import {
  createEvent,
  deleteEvent,
  deletePost,
  getEventPage,
  getMyEvent,
  updateEvent,
} from "../../api/events";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { EventCard } from "../../components/events/EventCard";
import { ImagePickerButton } from "../../components/ui/ImagePickerButton";
import { LoadingScreen } from "../../components/layout/LoadingScreen";
import { PlacePicker } from "../../components/profile/PlacePicker";
import { TextArea } from "../../components/ui/TextArea";
import { DateInput } from "../../components/ui/DateInput";
import { TextInput } from "../../components/ui/TextInput";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// The same rules as the backend (SaveEventRequest).
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 20 * 1024 * 1024; // 20 MB
const MAX_POST_IMAGES = 10; // post_image + 9 post_images
const EMPTY_FORM = {
  name: "",
  description: "",
  start_date: "",
  end_date: "",
  latitude: null,
  longitude: null,
};

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// Today as "2026-12-03" (the smallest day the date boxes accept).
function todayText() {
  return new Date().toLocaleDateString("en-CA");
}

// Turn a saved event into the values of the form.
function formFromEvent(event) {
  return {
    name: event.name,
    description: event.description,
    start_date: event.start_date,
    end_date: event.end_date,
    latitude: event.latitude,
    longitude: event.longitude,
  };
}

// The checks the browser can do before sending (Laravel checks everything again).
function checkForm(form, postFiles, postText) {
  const errors = {};
  for (const name of ["name", "description", "start_date", "end_date"]) {
    if (form[name].trim() === "") errors[name] = "requiredField";
  }
  if (form.start_date && form.end_date && form.end_date < form.start_date) {
    errors.end_date = "endBeforeStart";
  }
  if (form.latitude == null) errors.latitude = "choosePlace";
  // Pictures are optional (the event is designed on its page); a text alone is not a post.
  if (postFiles.length === 0 && postText.trim() !== "") {
    errors.post_image = "chooseEventPhoto";
  }
  return errors;
}

// The page to make a NEW event (/my-events/new) or to EDIT one (/my-events/7/edit).
// Phase 7, feature 37. Every save sends the event to an admin again (it waits until accepted).
export function MyEventFormPage() {
  const { id } = useParams(); // undefined on /my-events/new
  const isNew = id === undefined;
  const navigate = useNavigate();

  const [event, setEvent] = useState(null); // the saved event (edit only)
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [postFiles, setPostFiles] = useState([]); // the pictures of the new post (1 to 10)
  const [cardFile, setCardFile] = useState(null); // the new picture of the card
  const [showPreview, setShowPreview] = useState(false);
  const [postText, setPostText] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removingPost, setRemovingPost] = useState(null); // the id of the post being deleted

  // Edit: load the event once.
  useEffect(() => {
    if (isNew) return;
    getMyEvent(id)
      .then((saved) => {
        setEvent(saved);
        setForm(formFromEvent(saved));
      })
      .catch((error) => setLoadError(readApiError(error).code));
  }, [id, isNew]);

  // Local links to the chosen files (for the preview), freed when they change.
  const cardUrl = useMemo(
    () => (cardFile ? URL.createObjectURL(cardFile) : ""),
    [cardFile],
  );
  const firstUrl = useMemo(
    () => (postFiles[0] ? URL.createObjectURL(postFiles[0]) : ""),
    [postFiles],
  );
  useEffect(() => () => cardUrl && URL.revokeObjectURL(cardUrl), [cardUrl]);
  useEffect(() => () => firstUrl && URL.revokeObjectURL(firstUrl), [firstUrl]);

  function setField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    setNotice("");
  }

  // A click on the map, a drag of the pin or "Use my current location".
  function pickPlace(latitude, longitude) {
    setForm((current) => ({ ...current, latitude, longitude }));
    setFieldErrors((current) => ({
      ...current,
      latitude: undefined,
      longitude: undefined,
    }));
    setNotice("");
  }

  // The browser checks of one picture: null = good, else the error code.
  function photoProblem(file) {
    if (!ALLOWED_TYPES.includes(file.type)) return "notAnIdPhoto";
    if (file.size > MAX_SIZE) return "idPhotoTooBig";
    return null;
  }

  // Several pictures at once; they are added after the ones already chosen.
  function pickPhotos(files) {
    setFieldErrors((current) => ({ ...current, post_image: undefined }));
    const problem = files.map(photoProblem).find(Boolean);
    if (problem) {
      setFieldErrors((current) => ({ ...current, post_image: problem }));
      return;
    }
    if (postFiles.length + files.length > MAX_POST_IMAGES) {
      setFieldErrors((current) => ({
        ...current,
        post_image: "tooManyPostImages",
      }));
      return;
    }
    setPostFiles((current) => [...current, ...files]);
    setNotice("");
  }

  function pickCard(file) {
    const problem = photoProblem(file);
    setFieldErrors((current) => ({ ...current, card_image: problem ?? undefined }));
    if (problem) return;
    setCardFile(file);
    setNotice("");
  }

  async function openDesign() {
    try {
      navigate(`/my-pages/${await getEventPage(id)}`);
    } catch (error) {
      setFormError(messageFor(readApiError(error).code));
    }
  }

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();
    setFormError("");
    setNotice("");

    const errors = checkForm(form, postFiles, postText);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError(messageFor("validationFailed"));
      return;
    }

    const fields = {
      name: form.name.trim(),
      description: form.description.trim(),
      start_date: form.start_date,
      end_date: form.end_date,
      latitude: form.latitude.toFixed(7),
      longitude: form.longitude.toFixed(7),
    };
    const post = { files: postFiles, text: postText.trim() };

    setSending(true);
    try {
      if (isNew) {
        const created = await createEvent(fields, post, cardFile);
        // Then design it like a page.
        const pageId = created.page_id ?? (await getEventPage(created.id));
        navigate(`/my-pages/${pageId}`, { replace: true });
        return;
      }
      const saved = await updateEvent(id, fields, post, cardFile);
      setEvent(saved);
      setForm(formFromEvent(saved));
      setPostFiles([]);
      setCardFile(null);
      setPostText("");
      setNotice(t("Saved. An admin will check your event again."));
    } catch (error) {
      const { code, fields: wrong } = readApiError(error);
      setFieldErrors(wrong);
      setFormError(messageFor(code));
    }
    setSending(false);
  }

  async function handleDeletePost(postId) {
    setFormError("");
    setNotice("");
    setRemovingPost(postId);
    try {
      await deletePost(postId);
      setEvent((current) => ({
        ...current,
        posts: current.posts.filter((post) => post.id !== postId),
      }));
    } catch (error) {
      setFormError(messageFor(readApiError(error).code));
    }
    setRemovingPost(null);
  }

  async function handleDeleteEvent() {
    setDeleting(true);
    try {
      await deleteEvent(id);
      navigate("/my-events", {
        replace: true,
        state: { notice: t("Your event was deleted.") },
      });
    } catch (error) {
      setFormError(messageFor(readApiError(error).code));
      setDeleting(false);
      setAskDelete(false);
    }
  }

  if (loadError) {
    return (
      <div className="app-page center-page">
        <h1>
          {loadError === "notFound"
            ? t("This event does not exist.")
            : messageFor(loadError)}
        </h1>
        <NavLink className="btn btn-primary" to="/my-events">
          {t("Back to my events")}
        </NavLink>
      </div>
    );
  }

  if (!isNew && !event) return <LoadingScreen />;

  const today = todayText();

  // The error of the new pictures (post_image, or post_images / post_images.3 from Laravel).
  const postError =
    fieldErrors.post_image ??
    Object.entries(fieldErrors).find(
      ([name, code]) => name.startsWith("post_images") && code,
    )?.[1];

  // The card as people will see it, built from the form (phase 26).
  const previewCard = {
    id: event?.id ?? 0,
    name: form.name.trim() || t("Your event"),
    start_date: form.start_date || today,
    end_date: form.end_date || form.start_date || today,
    city: { name: event?.city?.name ?? "" },
    image: firstUrl || event?.image || null,
    card_image: cardUrl || event?.card_image || null,
  };

  return (
    <div className="app-page page-ps page-ps-edit page-ps-polish">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/events")}
          aria-label={t("Back to events")}
        >
          ←
        </button>
        <h1>{isNew ? t("New event") : t("Edit event")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>
      {!isNew && (
        <div className="ev-design-bar">
          <span>{t("Design your event like a page: pictures, words, video and more.")}</span>
          <button type="button" className="btn btn-primary" onClick={openDesign}>
            {t("Design the event page")}
          </button>
        </div>
      )}

      <form className="form panel" onSubmit={handleSubmit} noValidate>
        <p className="field-hint">
          {isNew
            ? t("An admin checks every event before people can see it.")
            : t(
                "Any change sends the event to an admin again; people see it after it is accepted.",
              )}
        </p>

        {formError && <p className="alert alert-error">{formError}</p>}
        {notice && <p className="alert alert-success">{notice}</p>}

        <TextInput
          id="name"
          label={t("Event name")}
          placeholder={t("Book fair")}
          maxLength={150}
          value={form.name}
          onChange={(value) => setField("name", value)}
          error={fieldErrors.name}
        />
        <TextArea
          id="description"
          label={t("Description")}
          placeholder={t("What happens, for whom, the hours...")}
          maxLength={5000}
          rows={5}
          value={form.description}
          onChange={(value) => setField("description", value)}
          error={fieldErrors.description}
        />
        <div className="field-row">
          <DateInput
            id="start_date"
            label={t("First day")}
            // A new event cannot start in the past (an old event keeps its first day).
            min={isNew ? today : undefined}
            value={form.start_date}
            onChange={(value) => setField("start_date", value)}
            error={fieldErrors.start_date}
          />
          <DateInput
            id="end_date"
            label={t("Last day")}
            min={form.start_date > today ? form.start_date : today}
            value={form.end_date}
            onChange={(value) => setField("end_date", value)}
            error={fieldErrors.end_date}
          />
        </div>

        <PlacePicker
          latitude={form.latitude}
          longitude={form.longitude}
          onPick={pickPlace}
          error={fieldErrors.latitude ?? fieldErrors.longitude}
        />

        {/* The new post: required for a new event, optional when editing. 1 to 10 pictures. */}
        <div className="field">
          <span className="label">
            {isNew ? t("Pictures (optional)") : t("Add a new post (optional)")}
          </span>
          <span className="field-hint">
            {t("JPG, PNG or WEBP, 20 MB each, up to 10 pictures.")}
          </span>
          {postFiles.length > 0 && (
            <span className="field-hint">
              {postFiles.length} {t("pictures chosen")}:{" "}
              {postFiles.map((file) => file.name).join("، ")}
            </span>
          )}
          <div className="dialog-actions">
            <ImagePickerButton
              label={postFiles.length > 0 ? t("Add pictures") : t("Choose pictures")}
              onPick={pickPhotos}
              preset="card"
              disabled={sending || postFiles.length >= MAX_POST_IMAGES}
              multiple
            />
            {postFiles.length > 0 && (
              <button
                className="btn btn-danger-outline"
                type="button"
                onClick={() => setPostFiles([])}
                disabled={sending}
              >
                {t("Remove pictures")}
              </button>
            )}
          </div>
          {postError && (
            <span className="field-error">{messageFor(postError)}</span>
          )}
        </div>
        <TextArea
          id="post_text"
          label={t("Words with the picture (optional)")}
          maxLength={1000}
          rows={2}
          value={postText}
          onChange={(value) => {
            setPostText(value);
            setFieldErrors((current) => ({ ...current, post_text: undefined }));
          }}
          error={fieldErrors.post_text}
        />

        {/* The picture of the card in the lists, and how the card looks. */}
        <div className="field">
          <span className="label">{t("Card picture (optional)")}</span>
          <span className="field-hint">
            {t("Without it, the card shows the first picture.")}
          </span>
          {cardFile && (
            <span className="field-hint">
              {t("Chosen:")} {cardFile.name}
            </span>
          )}
          <div className="dialog-actions">
            <ImagePickerButton
              label={
                cardFile || event?.card_image
                  ? t("Change card picture")
                  : t("Choose card picture")
              }
              onPick={pickCard}
              preset="card"
              disabled={sending}
            />
            {cardFile && (
              <button
                className="btn btn-danger-outline"
                type="button"
                onClick={() => setCardFile(null)}
                disabled={sending}
              >
                {t("Remove card picture")}
              </button>
            )}
            <button
              className="btn btn-outline"
              type="button"
              aria-expanded={showPreview}
              onClick={() => setShowPreview((open) => !open)}
            >
              {showPreview ? t("Hide preview") : t("Preview my card")}
            </button>
          </div>
          {fieldErrors.card_image && (
            <span className="field-error">
              {messageFor(fieldErrors.card_image)}
            </span>
          )}
          {showPreview && (
            <div className="pin-preview">
              <p className="field-hint">
                {t("This is how people see your card.")}
              </p>
              <div className="pin-preview-card" inert>
                <EventCard card={previewCard} to="#" pin />
              </div>
            </div>
          )}
        </div>

        <button
          className="btn btn-primary btn-block"
          type="submit"
          disabled={sending}
        >
          {sending
            ? t("Sending...")
            : isNew
              ? t("Send to the admin")
              : t("Save changes")}
        </button>
      </form>

      {/* Edit only: the posts already saved, and deleting the event. */}
      {!isNew && (
        <>
          <section className="public-section">
            <h3>
              {t("Posts (")}
              {event.posts.length})
            </h3>
            <p className="field-hint">
              {t("An event keeps at least one post.")}
            </p>
            {event.posts.map((post) => (
              <div className="my-post" key={post.id}>
                <span className="my-post-photo">
                  <Photo url={post.image} alt="" />
                  {(post.images?.length ?? 1) > 1 && (
                    <span className="my-post-count">+{post.images.length - 1}</span>
                  )}
                </span>
                <p className="my-post-text" dir="auto">
                  {post.text ?? t("(no words)")}
                </p>
                <button
                  className="my-post-delete"
                  type="button"
                  onClick={() => handleDeletePost(post.id)}
                  disabled={event.posts.length <= 1 || removingPost !== null}
                  aria-label={t("Delete this post")}
                  title={t("Delete this post")}
                >
                  <FaTrash />
                </button>
              </div>
            ))}
          </section>

          <div className="my-event-danger">
            <button
              className="btn btn-danger-outline btn-block"
              type="button"
              onClick={() => setAskDelete(true)}
            >
              {t("Delete this event")}
            </button>
          </div>
        </>
      )}

      {askDelete && (
        <ConfirmDialog
          title={t("Delete this event?")}
          text={t("The event and all its posts will be gone for good.")}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={deleting}
          onCancel={() => setAskDelete(false)}
          onConfirm={handleDeleteEvent}
        />
      )}
    </div>
  );
}
