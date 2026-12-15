import { createElement, useEffect, useRef, useState } from "react";
import { FaChevronLeft, FaChevronRight, FaQuoteLeft, FaRegStar, FaTrashCan, FaXmark } from "react-icons/fa6";
import { NavLink } from "react-router-dom";
import { readApiError } from "../../api/client";
import { deleteEndorsement } from "../../api/endorsements";
import { getMyProfiles } from "../../api/profiles";
import { useAuth } from "../../auth/useAuth";
import { messageFor } from "../../lib/messages";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ImageViewer } from "../ui/ImageViewer";
import { PersonRow } from "./PersonRow";
import { StarRating } from "../ui/StarRating";
import { LOCALE, t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// The day only (22 Nov 2026), from the date Laravel sends.
function shortDate(value) {
  return new Date(value).toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// The window of ONE endorsement: who wrote it, the stars, the comment, all the pictures.
function EndorsementWindow({ endorsement, onClose }) {
  const [view, setView] = useState(null); // the index of the picture shown big
  const count = endorsement.images.length;
  const shown = view === null ? null : endorsement.images[view];
  return (
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="dialog dialog-wide endorsement-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t("Endorsement")}
        onClick={(event) => event.stopPropagation()} // a click inside does not close it
      >
        <div className="ew-top">
          <NavLink
            className="invite-from ew-person"
            to={`/p/${endorsement.endorser.id}`}
            onClick={onClose}
          >
            <PersonRow person={endorsement.endorser} />
          </NavLink>
          <button className="ew-close" type="button" onClick={onClose} aria-label={t("Close")}>
            <FaXmark aria-hidden="true" />
          </button>
        </div>
        <div className="ew-rating">
          <StarRating value={endorsement.rating} size="big" />
          <span className="ew-score">{endorsement.rating}/5</span>
          <span className="ew-date">{shortDate(endorsement.created_at)}</span>
        </div>
        <blockquote className="ew-quote">
          <FaQuoteLeft className="ew-quote-mark" aria-hidden="true" />
          <p className="public-text" dir="auto">
            {endorsement.comment}
          </p>
        </blockquote>
        {endorsement.images.length > 0 && (
          <>
            <h4 className="ew-photos-title">
              {t("Work picture")} <span>{endorsement.images.length}</span>
            </h4>
            <div className="gallery-grid ew-gallery">
              {endorsement.images.map((picture, index) => (
                // A click opens the picture big, with arrows to go through all of them.
                <button
                  className="gallery-item ew-thumb"
                  type="button"
                  key={picture.id}
                  onClick={() => setView(index)}
                  aria-label={t("Work picture")}
                >
                  <Photo url={picture.image} alt="" />
                </button>
              ))}
            </div>
          </>
        )}
        {shown && (
          <ImageViewer
            picture={{ src: shown.image, alt: t("Work picture") }}
            position={`${view + 1} / ${count}`}
            onClose={() => setView(null)}
            onPrev={count > 1 ? () => setView((now) => (now - 1 + count) % count) : undefined}
            onNext={count > 1 ? () => setView((now) => (now + 1) % count) : undefined}
          />
        )}
      </div>
    </div>
  );
}

// "Endorsements" on the public page (phase 5, feature 32):
// the average stars, then each endorsement (newest first). A click opens it.
// The owner of the page (any profile of the same account) can delete one.
// endorsements = what Laravel sent (endorsements of banned accounts are already hidden).
export function PublicEndorsements({ profileId, endorsements }) {
  const { status } = useAuth();
  const [list, setList] = useState(endorsements);
  const [isOwner, setIsOwner] = useState(false);
  const [opened, setOpened] = useState(null); // the endorsement in the window
  const [toDelete, setToDelete] = useState(null); // the one waiting for "Delete?"
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const rowRef = useRef(null);

  // Is this page one of MY profiles? Only then the Delete buttons show.
  const signedIn = status === "signedIn";
  useEffect(() => {
    if (!signedIn) return;
    getMyProfiles()
      .then((profiles) =>
        setIsOwner(profiles.some((profile) => profile.id === profileId)),
      )
      .catch(() => setIsOwner(false)); // an admin has no profiles: no buttons
  }, [signedIn, profileId]);

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      await deleteEndorsement(toDelete.id);
      setList((current) => current.filter((item) => item.id !== toDelete.id));
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
    setDeleting(false);
    setToDelete(null);
  }

  // The arrows move the row by about one card (and flip in Arabic by themselves: scrollBy follows the direction).
  function slide(direction) {
    const row = rowRef.current;
    if (!row) return;
    const step = Math.max(240, row.clientWidth * 0.8);
    const sign = getComputedStyle(row).direction === "rtl" ? -1 : 1;
    row.scrollBy({ left: direction * sign * step, behavior: "smooth" });
  }

  // No endorsements: the whole part is hidden (nothing to show).
  if (list.length === 0) return null;
  const average = list.reduce((sum, item) => sum + item.rating, 0) / list.length;

  return (
    <section className="public-section">
      <h3>{t("Endorsements")}</h3>

      {error && <p className="alert alert-error">{error}</p>}

      <div className="rate-summary">
        <div className="rate-score">
          <strong>{average.toFixed(1)}</strong>
          <StarRating value={Math.round(average)} />
          <small>{t("{0} endorsement{1}", [list.length, list.length === 1 ? "" : "s"])}</small>
        </div>
        <div className="rate-bars" aria-hidden="true">
          {[5, 4, 3, 2, 1].map((stars) => {
            const count = list.filter((item) => item.rating === stars).length;
            return (
              <div className="rate-bar" key={stars}>
                <span>{stars}</span>
                <span className="rate-track">
                  <span className="rate-fill" style={{ width: `${(count / list.length) * 100}%` }} />
                </span>
                <span>{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="empty-box">
          <FaRegStar className="empty-box-icon" />
          <p className="public-empty">{t("No endorsements yet.")}</p>
        </div>
      ) : (
        <>
          <div className="ec-scroller">
            {list.length > 1 && (
              <button type="button" className="ec-arrow ec-arrow-prev" onClick={() => slide(-1)} aria-label={t("Previous")}>
                <FaChevronLeft aria-hidden="true" />
              </button>
            )}
            <div className="ec-row" ref={rowRef}>
            {list.map((endorsement) => {
              return (
                <div className="ec-wrap" key={endorsement.id}>
                  <button className="ec-card" type="button" onClick={() => setOpened(endorsement)}>
                    <span className="ec-by">
                      <span className="ec-avatar" aria-hidden="true">
                        {endorsement.endorser.display_image ? (
                          <Photo url={endorsement.endorser.display_image} alt="" />
                        ) : (
                          endorsement.endorser.display_name.charAt(0).toUpperCase()
                        )}
                      </span>
                      <span className="ec-who">
                        <strong dir="auto">{endorsement.endorser.display_name}</strong>
                        <small>{shortDate(endorsement.created_at)}</small>
                      </span>
                    </span>
                    <span className="ec-stars">
                      <StarRating value={endorsement.rating} />
                    </span>
                    <span className="ec-comment" dir="auto">
                      {endorsement.comment}
                    </span>
                    <span className="ec-showmore">
                      {t("Show more")}
                      <FaChevronRight aria-hidden="true" />
                    </span>
                    {endorsement.images.length > 0 && (
                      <span className="ec-thumbs">
                        {endorsement.images.slice(0, 3).map((picture, index) => (
                          <span className="ec-thumb" key={picture.id}>
                            <Photo url={picture.image} alt="" />
                            {index === 2 && endorsement.images.length > 3 && (
                              <span className="ec-more">+{endorsement.images.length - 3}</span>
                            )}
                          </span>
                        ))}
                      </span>
                    )}
                  </button>
                  {isOwner && (
                    <button
                      className="ec-delete"
                      type="button"
                      onClick={() => setToDelete(endorsement)}
                      aria-label={t("Delete this endorsement")}
                      title={t("Delete")}
                    >
                      <FaTrashCan />
                    </button>
                  )}
                </div>
              );
            })}
            </div>
            {list.length > 1 && (
              <button type="button" className="ec-arrow ec-arrow-next" onClick={() => slide(1)} aria-label={t("Next")}>
                <FaChevronRight aria-hidden="true" />
              </button>
            )}
          </div>
        </>
      )}

      {opened && (
        <EndorsementWindow
          endorsement={opened}
          onClose={() => setOpened(null)}
        />
      )}

      {toDelete && (
        <ConfirmDialog
          title={t("Delete this endorsement?")}
          text={t(
            "The endorsement of {0} leaves your page and its stars are not counted any more. This cannot be undone.",
            [toDelete.endorser.display_name],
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
