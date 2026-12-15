import { useState } from "react";
import { FaStar } from "react-icons/fa6";
import { t } from "../../i18n/i18n";

const STARS = [1, 2, 3, 4, 5];

// Five stars. Two ways to use it:
// 1. To SHOW a rating:  <StarRating value={4} />
// 2. To CHOOSE a rating: <StarRating value={stars} onChange={setStars} />
//    (each star becomes a button; a click on the 3rd star = 3 stars)
export function StarRating({ value, onChange, size = "normal" }) {
  const className = size === "big" ? "stars stars-big" : "stars";
  const [hover, setHover] = useState(0);

  // Show only: plain stars, yellow up to the value, grey after it.
  if (!onChange) {
    return (
      <span className={className} aria-label={t("{0} out of 5 stars", [value])}>
        {STARS.map((star) => (
          <FaStar
            key={star}
            className={star <= value ? "star star-on" : "star"}
          />
        ))}
      </span>
    );
  }

  // Choose: each star is a button.
  return (
    <span
      className={`${className} stars-choose`}
      role="group"
      aria-label={t("Choose the stars")}
      onMouseLeave={() => setHover(0)}
    >
      {STARS.map((star) => (
        <button
          key={star}
          type="button"
          className="star-button"
          onClick={() => onChange(star)}
          onMouseEnter={() => setHover(star)}
          aria-label={t("{0} star{1}", [star, star > 1 ? "s" : ""])}
          aria-pressed={star === value}
        >
          <FaStar className={star <= (hover || value) ? "star star-on" : "star"} />
        </button>
      ))}
    </span>
  );
}
