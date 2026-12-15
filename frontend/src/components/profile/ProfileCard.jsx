import { placeName } from "../../api/areas";
import { FiMapPin } from "react-icons/fi";
import { isPhotoKept, keepPhoto } from "../../lib/cardCache";
import { createElement } from "react";
import { FaCircleCheck, FaStar } from "react-icons/fa6";
import { NavLink } from "react-router-dom";
import { pinRatio } from "../../lib/pinSizes";
import { t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  const kept = isPhotoKept(url);
  return createElement("img", {
    src: url,
    alt,
    loading: kept ? "eager" : "lazy",
    decoding: "async",
    onLoad: () => keepPhoto(url),
  });
}

// One small card of a service provider. Clicking it opens the public page /p/:id.
// Used by the search results and the saved profiles (phase 5: + the stars in the search).
// Phase 17: display_image = its own picture, or the default picture of its job field.
export function ProfileCard({ card }) {
  return (
    <NavLink className="result-card" to={`/p/${card.id}`}>
      {/* Phase 23: the cover of the profile shows, faded, when the mouse is over the card.
          Phase 26: only a card that has its own cover gets one (no picture in its place). */}
      {card.cover_image && (
        <span
          className="result-cover"
          style={{ backgroundImage: `url("${card.cover_image}")` }}
          aria-hidden="true"
        />
      )}
      <div className="result-avatar">
        {card.display_image ? (
          <Photo url={card.display_image} alt="" />
        ) : (
          card.display_name.charAt(0).toUpperCase()
        )}
      </div>
      <div className="result-text">
        <p className="result-name">
          {card.display_name}
          {card.is_verified && (
            <FaCircleCheck className="verified-badge" title={t("Verified")} />
          )}
        </p>
        <p className="result-job">{card.job_title.name}</p>
        <p className="public-city">
          <FiMapPin className="public-city-icon" aria-hidden="true" /> {placeName(card)}
        </p>
        {/* Phase 5: the average stars (the search sends them; null = none yet). */}
        {card.rating_average != null && (
          <p className="card-rating">
            <FaStar /> {Number(card.rating_average).toFixed(1)} (
            {card.endorsements_count})
          </p>
        )}
      </div>
    </NavLink>
  );
}

// A grey card with the same shape, shown while the results load.
export function ProfileCardSkeleton() {
  return (
    <div className="result-card" aria-hidden="true">
      <div className="result-avatar skeleton-avatar" />
      <div className="result-text">
        <div className="skeleton skeleton-line skeleton-short" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line skeleton-tiny" />
      </div>
    </div>
  );
}

// Phase 26: the Pinterest card: a big picture (its own height) and the text under it.
// The big picture is the card picture the owner picked (Edit profile), else a colour with the first letter.
// The round profile picture sits on the edge between the big picture and the text.
export function ProfilePinCard({ card }) {
  const picture = card.card_image;
  const hue = (Number(card.id) * 47) % 360;

  return (
    <NavLink className="pin-card" to={`/p/${card.id}`}>
      <div
        className="pin-media"
        style={{
          aspectRatio: `1 / ${pinRatio(card.id)}`,
          "--pin-hue": hue,
        }}
      >
        {picture ? (
          <Photo url={picture} alt="" />
        ) : (
          <span className="pin-letter" aria-hidden="true">
            {card.display_name.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <div className="pin-text">
        <span className="pin-avatar" aria-hidden="true">
          {card.display_image ? (
            <Photo url={card.display_image} alt="" />
          ) : (
            card.display_name.charAt(0).toUpperCase()
          )}
        </span>
        <p className="result-name" dir="auto">
          {card.display_name}
          {card.is_verified && (
            <FaCircleCheck className="verified-badge" title={t("Verified")} />
          )}
        </p>
        <p className="result-job">{card.job_title.name}</p>
        <p className="public-city">
          <FiMapPin className="public-city-icon" aria-hidden="true" /> {placeName(card)}
        </p>
      </div>
    </NavLink>
  );
}

// A grey card of the same kind, shown while the list loads (id picks the height).
export function ProfilePinSkeleton({ id }) {
  return (
    <div className="pin-card" aria-hidden="true">
      <div
        className="pin-media skeleton"
        style={{ aspectRatio: `1 / ${pinRatio(id)}` }}
      />
      <div className="pin-text">
        <div className="skeleton skeleton-line skeleton-short" />
        <div className="skeleton skeleton-line" />
      </div>
    </div>
  );
}
