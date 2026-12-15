import { FaHouse, FaMapLocationDot, FaUser } from "react-icons/fa6";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { t } from "../../i18n/i18n";
import { SparklesIcon } from "./SparklesIcon";

// Phase 26: the bar at the bottom of the main pages: Home (the services), Events, Messages.
// A glass capsule of round buttons. The page you are on opens into a pill with its name.
function Item({ to, end, icon, label, extraClass = "" }) {
  return (
    // state.fromNav: coming from the bar brings the page back to the place where it was left.
    <NavLink
      to={to}
      end={end}
      state={{ fromNav: true }}
      className={`bottom-nav-item ${extraClass}`.trim()}
      aria-label={label}
    >
      <span className="bottom-nav-icon">{icon}</span>
      <span className="bottom-nav-label">{label}</span>
    </NavLink>
  );
}

export function BottomNav() {
  const { status, activeProfile } = useAuth();
  // My profile: my active profile page; an account without one (admin) goes to Settings; a guest signs in.
  const profileTo =
    status === "guest" ? "/sign-in" : activeProfile ? `/p/${activeProfile.id}` : "/settings";
  return (
    <nav className="bottom-nav" aria-label={t("Main pages")}>
      <div className="bottom-nav-capsule">
        <Item to="/" end icon={<FaHouse aria-hidden="true" />} label={t("Home")} />
        <Item
          to="/events"
          icon={<SparklesIcon />}
          label={t("Events")}
        />
        <Item
          to="/map"
          icon={<FaMapLocationDot aria-hidden="true" />}
          label={t("Map")}
          extraClass="bottom-nav-item-map"
        />
        <Item
          to={profileTo}
          icon={<FaUser aria-hidden="true" />}
          label={t("My profile")}
        />
      </div>
    </nav>
  );
}
