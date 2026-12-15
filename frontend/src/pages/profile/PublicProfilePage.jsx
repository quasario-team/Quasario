import { placeName } from "../../api/areas";
import { FiMapPin } from "react-icons/fi";
import { createElement, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  FaArrowLeft,
  FaCheck,
  FaChevronLeft,
  FaChevronRight,
  FaFacebook,
  FaGithub,
  FaGlobe,
  FaInstagram,
  FaLinkedin,
  FaLocationDot,
  FaShieldHalved,
  FaTelegram,
  FaWhatsapp,
  FaXmark,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { useImageViewer } from "../../components/ui/useImageViewer";
import { ImageViewer } from "../../components/ui/ImageViewer";
import { readApiError } from "../../api/client";
import { getPublicProfile } from "../../api/publicProfiles";
import { LocationMap } from "../../components/profile/LocationMap";
import { MessageButton } from "../../components/profile/MessageButton";
import { PublicEndorsements } from "../../components/profile/PublicEndorsements";
import { prefetchProfilePages } from "../../components/page-builder/pagesPrefetch";
import { ProfilePagesList } from "../../components/page-builder/ProfilePagesList";
import { PublicSections } from "../../components/profile/PublicSections";
import { ReportButton } from "../../components/profile/ReportButton";
import { SaveButton } from "../../components/ui/SaveButton";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// The icon and the name of each platform (the same 9 as the backend).
const PLATFORMS = {
  whatsapp: { name: "WhatsApp", Icon: FaWhatsapp },
  facebook: { name: "Facebook", Icon: FaFacebook },
  linkedin: { name: "LinkedIn", Icon: FaLinkedin },
  youtube: { name: "YouTube", Icon: FaYoutube },
  x: { name: "X", Icon: FaXTwitter },
  instagram: { name: "Instagram", Icon: FaInstagram },
  telegram: { name: "Telegram", Icon: FaTelegram },
  github: { name: "GitHub", Icon: FaGithub },
  website: { name: t("Website"), Icon: FaGlobe },
};

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// Grey blocks shown while the page loads (the same shape as the real page).
function ProfileSkeleton() {
  return (
    <div className="app-page" aria-busy="true" aria-label={t("Loading")}>
      <div className="profile-hero">
        <div className="profile-cover skeleton" />
        <div className="profile-hero-row">
          <div className="profile-avatar skeleton-avatar" />
          <div className="skeleton skeleton-line skeleton-name" />
        </div>
        <div className="public-intro">
          <div className="skeleton skeleton-line skeleton-short" />
          <div className="skeleton skeleton-line skeleton-tiny" />
          <div className="skeleton skeleton-line" />
        </div>
      </div>
      {[
        t("Study"),
        t("Experience"),
        t("Get to know me more"),
        t("Team and contacts"),
        t("Endorsements"),
        t("Work gallery"),
        t("Location"),
      ].map((title) => (
        <section className="public-section" key={title}>
          <h3>{title}</h3>
          <div className="skeleton skeleton-line" />
        </section>
      ))}
    </div>
  );
}

// The profiles opened in this visit, kept in memory (key: profile number).
const keptProfiles = new Map();

// The page of a service provider, as a VISITOR sees it (phase 3, feature 9).
// Address: /p/12  (12 = the profile number). No sign in needed.
const GALLERY_FIRST = 8;

// Phase 148: all the gallery pictures on one full-screen sheet; a tap opens one big with its description.
function GallerySheet({ gallery, viewerOpen, onPick, onClose }) {
  const closeRef = useRef(null);
  const [openWords, setOpenWords] = useState({}); // which long descriptions are open
  const boxRef = useRef(null);
  const viewerRef = useRef(viewerOpen);

  // Keep the focus inside the sheet.
  function trapFocus(event) {
    if (event.key !== "Tab" || !boxRef.current) return;
    const items = [...boxRef.current.querySelectorAll("button")];
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  useEffect(() => {
    viewerRef.current = viewerOpen;
  }, [viewerOpen]);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const opener = document.activeElement;
    closeRef.current?.focus();
    const onKey = (event) => event.key === "Escape" && !viewerRef.current && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [onClose]);

  return createPortal(
    <div ref={boxRef} className="gs-backdrop" role="dialog" aria-modal="true" aria-label={t("Samples of my work")} onKeyDown={trapFocus}>
      <div className="gs-head">
        <h2>{t("Samples of my work")}</h2>
        <span className="pp-count">{`${gallery.length} ${t("pictures")}`}</span>
        <button ref={closeRef} type="button" className="gs-close" onClick={onClose} aria-label={t("Close")}>
          <FaXmark aria-hidden="true" />
        </button>
      </div>
      <ul className="gs-grid">
        {gallery.map((picture, index) => (
          <li key={picture.id} style={{ "--i": Math.min(index, 12) }}>
            <button
              type="button"
              className="gs-item"
              onClick={() => onPick(index)}
              aria-label={`${t("Open picture")} ${index + 1}${picture.description ? ` — ${picture.description}` : ""}`}
            >
              <Photo url={picture.image} alt="" />
            </button>
            {picture.description && (
              <div className="gs-words">
                <p className={openWords[picture.id] ? "gs-caption is-open" : "gs-caption"} dir="auto">
                  {picture.description}
                </p>
                {picture.description.length > 70 && (
                  <button
                    type="button"
                    className="gs-more"
                    aria-expanded={Boolean(openWords[picture.id])}
                    onClick={() => setOpenWords((now) => ({ ...now, [picture.id]: !now[picture.id] }))}
                  >
                    {openWords[picture.id] ? t("Show less") : t("Show more")}
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>,
    document.body,
  );
}

// Phase 147: the work gallery as one compact swipeable strip (first 8, then a "+N" tile).
// A tap opens the picture big with its caption; arrows, arrow keys and swipe move between them.
function BioCard({ bio }) {
  const [open, setOpen] = useState(false);
  const long = bio.length > 260;
  return (
    <section className="bio-card" aria-label={t("About")}>
      <h3 className="bio-label">{t("About")}</h3>
      <p className={long && !open ? "bio-text is-clamped" : "bio-text"} dir="auto">
        {bio}
      </p>
      {long && (
        <button type="button" className="bio-more" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          {open ? t("Show less") : t("Show more")}
        </button>
      )}
    </section>
  );
}

function WorkGallery({ gallery }) {
  const [open, setOpen] = useState(null); // the index of the picture shown big
  const [all, setAll] = useState(false); // the "all pictures" sheet
  const stripRef = useRef(null);
  const shown = gallery.slice(0, GALLERY_FIRST);
  const more = gallery.length - shown.length;
  const count = gallery.length;
  const current = open === null ? null : gallery[open];

  function scrollStrip(direction) {
    const strip = stripRef.current;
    if (!strip) return;
    const rtl = getComputedStyle(strip).direction === "rtl";
    strip.scrollBy({ left: direction * (rtl ? -1 : 1) * strip.clientWidth * 0.8, behavior: "smooth" });
  }

  return (
    <section className="public-section wg2">
      <div className="pp-head">
        <h3>{t("Work gallery")}</h3>
        <span className="pp-count">{`${count} ${t("pictures")}`}</span>
        <button type="button" className="wg2-all" onClick={() => setAll(true)}>
          {`${t("View all")} (${count})`}
        </button>
        <div className="wg2-arrows">
          <button type="button" className="wg2-arrow" onClick={() => scrollStrip(-1)} aria-label={t("Previous pictures")}>
            <FaChevronRight aria-hidden="true" />
          </button>
          <button type="button" className="wg2-arrow" onClick={() => scrollStrip(1)} aria-label={t("Next pictures")}>
            <FaChevronLeft aria-hidden="true" />
          </button>
        </div>
      </div>
      <ul className="wg2-strip" ref={stripRef}>
        {shown.map((picture, index) => (
          <li className="wg2-item" key={picture.id}>
            <button
              type="button"
              className="wg2-open"
              onClick={() => setOpen(index)}
              aria-label={`${t("Open picture")} ${index + 1} / ${count}${picture.description ? ` — ${picture.description}` : ""}`}
            >
              <Photo url={picture.image} alt="" />
            </button>
          </li>
        ))}
        {more > 0 && (
          <li className="wg2-item">
            <button type="button" className="wg2-open wg2-more" onClick={() => setAll(true)} aria-label={`${t("Show more")} (${more})`}>
              <Photo url={gallery[GALLERY_FIRST].image} alt="" />
              <span className="wg2-more-label">+{more}</span>
            </button>
          </li>
        )}
      </ul>
      {all && (
        <GallerySheet gallery={gallery} viewerOpen={open !== null} onPick={setOpen} onClose={() => setAll(false)} />
      )}
      {current && (
        <ImageViewer
          picture={{ src: current.image, alt: current.description ?? t("Work picture") }}
          caption={current.description ?? ""}
          position={`${open + 1} / ${count}`}
          onClose={() => setOpen(null)}
          onPrev={count > 1 ? () => setOpen((now) => (now - 1 + count) % count) : undefined}
          onNext={count > 1 ? () => setOpen((now) => (now + 1) % count) : undefined}
        />
      )}
    </section>
  );
}

export function PublicProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  // A profile seen before shows at once; a quiet refresh follows (no loading lines again).
  const [profile, setProfile] = useState(() => keptProfiles.get(id) ?? null);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState(""); // an error code from the Save or the Message button

  useEffect(() => {
    prefetchProfilePages(Number(id)); // the pages load together with the profile, not after it
    getPublicProfile(id)
      .then((loaded) => {
        keptProfiles.set(id, loaded);
        setProfile(loaded);
      })
      .catch((apiError) => {
        keptProfiles.delete(id);
        setError(readApiError(apiError).code);
      });
  }, [id]);

  const { onClick: openPicture, viewer } = useImageViewer(
    ".profile-cover img, .profile-avatar img, .gallery-item img, .location-photo img",
  );

  function goBack() {
    // The arrow on the cover always goes to the home page.
    navigate("/");
  }

  if (error) {
    return (
      <div className="app-page center-page">
        <h1>
          {error === "notFound"
            ? t("This profile is not available.")
            : messageFor(error)}
        </h1>
        <NavLink className="btn btn-primary" to="/">
          {t("Go to the home page")}
        </NavLink>
      </div>
    );
  }

  if (!profile) return <ProfileSkeleton />;

  const { location } = profile;

  // Scrolls to the Location box (the map) and lights it for a moment.
  function showLocation() {
    const box = document.getElementById("profile-location");
    if (!box) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
    box.classList.add("is-flashing");
    setTimeout(() => box.classList.remove("is-flashing"), 1400);
  }
  const mapAddress = location
    ? `https://www.google.com/maps?q=${location.latitude},${location.longitude}`
    : null;

  return (
    <div className="app-page page-ps" onClick={openPicture}>
      {viewer}
      {/* Cover + round photo + name (the same look as the Edit page). */}
      <div className="profile-hero">
        <div className="profile-cover">
          {profile.cover_image && <Photo url={profile.cover_image} alt="" />}
          <button
            className="cover-back"
            type="button"
            onClick={goBack}
            aria-label={t("Back")}
          >
            <FaArrowLeft />
          </button>
          {/* Phase 3 (feature 11): save this provider in my favourites. */}
          <SaveButton profileId={profile.id} onError={setSaveError} />
          {/* Phase 9: tell the admins that this page breaks the rules (beside the Save button). */}
          <ReportButton
            round
            targetType="profile"
            targetId={profile.id}
            ownerProfileId={profile.id}
          />
        </div>
        <div className="profile-hero-row">
          <div className="profile-avatar">
            {profile.display_image ? (
              <Photo url={profile.display_image} alt={profile.display_name} />
            ) : (
              profile.display_name.charAt(0).toUpperCase()
            )}
          </div>
          <h2>
            {profile.display_name}
          </h2>
          {profile.is_verified && (
            <span className="tm-pill tm-icon-only" role="img" aria-label={`${t("Trust Mark")} — ${t("Verified")}`} title={`${t("Trust Mark")} — ${t("Verified")}`}>
              <span className="tm-seal" aria-hidden="true">
                <FaShieldHalved />
                <FaCheck className="tm-check" />
              </span>
            </span>
          )}
        </div>

        <div className="public-intro">
          <p className="public-job">{profile.job_title.name}</p>
          {/* The city line shows only while the profile has a location (deleting the location removes it). */}
          {location && (
            <>
            {/* Phase 26: the city opens the Location box with the interactive map. */}
            <button
              className="public-city public-city-link"
              type="button"
              onClick={showLocation}
              title={t("Location")}
            >
              <FiMapPin className="public-city-icon" aria-hidden="true" /> {placeName(profile)}
            </button>
            </>
          )}
          {/* dir="auto": Arabic text goes right to left, English left to right. */}
          {profile.bio && (
<BioCard bio={profile.bio} />
          )}
          {/* Phase 11: start (or open) a conversation with this provider. */}
          <MessageButton profileId={profile.id} onError={setSaveError} />
          {saveError && (
            <p className="alert alert-error">{messageFor(saveError)}</p>
          )}
        </div>
      </div>

      {/* Phase 27: the pages of this profile (hidden when there is none). */}
      <ProfilePagesList key={`pages-${profile.id}`} profileId={profile.id} />

      {/* A section with nothing in it is not shown at all. */}
      {profile.study && (
        <section className="public-section">
          <h3>{t("Study")}</h3>
          <p className="public-text" dir="auto">
            {profile.study}
          </p>
        </section>
      )}

      {profile.experience && (
        <section className="public-section">
          <h3>{t("Experience")}</h3>
          <p className="public-text" dir="auto">
            {profile.experience}
          </p>
        </section>
      )}

      {profile.social_links.length > 0 && (
      <section className="public-section">
        <h3>{t("Get to know me more")}</h3>
        <div className="social-grid">
          {profile.social_links.map((link) => {
            const { name, Icon } =
              PLATFORMS[link.platform] ?? PLATFORMS.website;
            return (
              <a
                key={link.platform}
                className={`social-icon social-${link.platform}`}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={name}
                title={name}
              >
                <Icon />
              </a>
            );
          })}
        </div>
      </section>
      )}

      {/* Phase 4: "Our team" / "Contacts" sections with their member cards. */}
      <PublicSections key={profile.id} sections={profile.sections} />

      {/* Phase 5: the stars and the endorsements written by clients. */}
      <PublicEndorsements
        key={`endorsements-${profile.id}`}
        profileId={profile.id}
        endorsements={profile.endorsements}
      />

      {profile.gallery.length > 0 && (
      <WorkGallery gallery={profile.gallery} />
      )}

      {location && (
      <section className="public-section" id="profile-location">
        <h3>{t("Location")}</h3>
        {/* Phase 150: one card: the picture with the way to get there on it, then the map and the button. */}
        <article className={location.place_image ? "lc-card has-photo" : "lc-card"}>
          {location.place_image && (
            <div className="lc-photo location-photo">
              <Photo url={location.place_image} alt={t("The place")} />
              <span className="lc-badge">
                <FaLocationDot aria-hidden="true" /> {t("Location")}
              </span>
            </div>
          )}
          <div className="lc-body">
            {location.directions && (
              <div className="lc-directions">
                <span className="lc-pin" aria-hidden="true">
                  <FaLocationDot />
                </span>
                <p dir="auto">{location.directions}</p>
              </div>
            )}
            <div className="lc-map">
              <LocationMap latitude={location.latitude} longitude={location.longitude} />
            </div>
            <a className="btn btn-primary lc-go" href={mapAddress} target="_blank" rel="noopener noreferrer">
              <FaLocationDot aria-hidden="true" /> {t("Open in Google Maps")}
            </a>
          </div>
        </article>
      </section>
      )}
    </div>
  );
}
