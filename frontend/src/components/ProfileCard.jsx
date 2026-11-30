import { createElement } from "react";
import { FaCircleCheck, FaLocationDot } from "react-icons/fa6";
import { NavLink } from "react-router-dom";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt });
}

// One small card of a service provider. Clicking it opens the public page /p/:id.
// Used by the search results (and later by the saved profiles).
export function ProfileCard({ card }) {
  return (
    <NavLink className="result-card" to={`/p/${card.id}`}>
      <div className="result-avatar">
        {card.profile_image ? (
          <Photo url={card.profile_image} alt="" />
        ) : (
          card.display_name.charAt(0).toUpperCase()
        )}
      </div>
      <div className="result-text">
        <p className="result-name">
          {card.display_name}
          {card.is_verified && (
            <FaCircleCheck className="verified-badge" title="Verified" />
          )}
        </p>
        <p className="result-job">{card.job_title.name}</p>
        <p className="public-city">
          <FaLocationDot className="public-city-icon" /> {card.city.name}
        </p>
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
