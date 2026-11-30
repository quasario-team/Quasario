import { createElement, useEffect, useState } from "react";
import {
  FaArrowLeft,
  FaCircleCheck,
  FaFacebook,
  FaGithub,
  FaGlobe,
  FaInstagram,
  FaLinkedin,
  FaLocationDot,
  FaMapLocationDot,
  FaRegImages,
  FaTelegram,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { readApiError } from "../api/client";
import { getPublicProfile } from "../api/publicProfiles";
import { LocationMap } from "../components/LocationMap";
import { SaveButton } from "../components/SaveButton";
import { messageFor } from "../messages";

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
  website: { name: "Website", Icon: FaGlobe },
};

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt });
}

// The text of an empty section: the section stays, so the page keeps its shape.
function EmptyNote({ children }) {
  return <p className="public-empty">{children}</p>;
}

// Grey blocks shown while the page loads (the same shape as the real page).
function ProfileSkeleton() {
  return (
    <div className="app-page" aria-busy="true" aria-label="Loading">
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
        "Study",
        "Experience",
        "Get to know me more",
        "Work gallery",
        "Location",
      ].map((title) => (
        <section className="public-section" key={title}>
          <h3>{title}</h3>
          <div className="skeleton skeleton-line" />
        </section>
      ))}
    </div>
  );
}

// The page of a service provider, as a VISITOR sees it (phase 3, feature 9).
// Address: /p/12  (12 = the profile number). No sign in needed.
export function PublicProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState(""); // an error code from the Save button

  useEffect(() => {
    getPublicProfile(id)
      .then(setProfile)
      .catch((apiError) => setError(readApiError(apiError).code));
  }, [id]);

  function goBack() {
    // Go to the page before; if this page was opened first (a shared link), go home.
    if (window.history.length > 1) navigate(-1);
    else navigate("/");
  }

  if (error) {
    return (
      <div className="app-page center-page">
        <h1>
          {error === "notFound"
            ? "This profile is not available."
            : messageFor(error)}
        </h1>
        <NavLink className="btn btn-primary" to="/">
          Go to the home page
        </NavLink>
      </div>
    );
  }

  if (!profile) return <ProfileSkeleton />;

  const { location } = profile;
  const mapAddress = location
    ? `https://www.google.com/maps?q=${location.latitude},${location.longitude}`
    : null;

  return (
    <div className="app-page">
      {/* Cover + round photo + name (the same look as the Edit page). */}
      <div className="profile-hero">
        <div className="profile-cover">
          {profile.cover_image && <Photo url={profile.cover_image} alt="" />}
          <button
            className="cover-back"
            type="button"
            onClick={goBack}
            aria-label="Back"
          >
            <FaArrowLeft />
          </button>
          {/* Phase 3 (feature 11): save this provider in my favourites. */}
          <SaveButton profileId={profile.id} onError={setSaveError} />
        </div>
        <div className="profile-hero-row">
          <div className="profile-avatar">
            {profile.profile_image ? (
              <Photo url={profile.profile_image} alt={profile.display_name} />
            ) : (
              profile.display_name.charAt(0).toUpperCase()
            )}
          </div>
          <h2>
            {profile.display_name}
            {profile.is_verified && (
              <FaCircleCheck className="verified-badge" title="Verified" />
            )}
          </h2>
        </div>

        <div className="public-intro">
          <p className="public-job">{profile.job_title.name}</p>
          <p className="public-city">
            <FaLocationDot className="public-city-icon" /> {profile.city.name}
          </p>
          {/* dir="auto": Arabic text goes right to left, English left to right. */}
          {profile.bio ? (
            <p className="public-text" dir="auto">
              {profile.bio}
            </p>
          ) : (
            <EmptyNote>No bio yet.</EmptyNote>
          )}
          {saveError && (
            <p className="alert alert-error">{messageFor(saveError)}</p>
          )}
        </div>
      </div>

      {/* Every section is always shown; an empty one says so (the page keeps its shape). */}
      <section className="public-section">
        <h3>Study</h3>
        {profile.study ? (
          <p className="public-text" dir="auto">
            {profile.study}
          </p>
        ) : (
          <EmptyNote>Not added yet.</EmptyNote>
        )}
      </section>

      <section className="public-section">
        <h3>Experience</h3>
        {profile.experience ? (
          <p className="public-text" dir="auto">
            {profile.experience}
          </p>
        ) : (
          <EmptyNote>Not added yet.</EmptyNote>
        )}
      </section>

      <section className="public-section">
        <h3>Get to know me more</h3>
        <div className="social-grid">
          {profile.social_links.length === 0 && (
            <EmptyNote>No contact links yet.</EmptyNote>
          )}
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

      <section className="public-section">
        <h3>Work gallery</h3>
        {profile.gallery.length === 0 ? (
          <div className="empty-box">
            <FaRegImages className="empty-box-icon" />
            <EmptyNote>No work pictures yet.</EmptyNote>
          </div>
        ) : (
          <div className="gallery-grid">
            {profile.gallery.map((picture) => (
              <div className="gallery-item" key={picture.id}>
                <Photo
                  url={picture.image}
                  alt={picture.description ?? "Work picture"}
                />
                {picture.description && (
                  <p className="gallery-caption">{picture.description}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="public-section">
        <h3>Location</h3>
        {location ? (
          <>
            {/* Phase 3 (feature 12): the place on a small map. */}
            <LocationMap
              latitude={location.latitude}
              longitude={location.longitude}
            />
            {location.place_image && (
              <div className="location-photo">
                <Photo url={location.place_image} alt="The place" />
              </div>
            )}
            {location.directions && (
              <p className="public-text" dir="auto">
                {location.directions}
              </p>
            )}
            <a
              className="btn btn-outline btn-block"
              href={mapAddress}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FaLocationDot /> Open in Google Maps
            </a>
          </>
        ) : (
          <div className="empty-box">
            <FaMapLocationDot className="empty-box-icon" />
            <EmptyNote>No location yet.</EmptyNote>
          </div>
        )}
      </section>
    </div>
  );
}
