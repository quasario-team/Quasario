import {
  FaBan,
  FaCalendarDays,
  FaFlag,
  FaIdCard,
  FaListUl,
  FaUsers,
} from "react-icons/fa6";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { t } from "../../i18n/i18n";

// Admin home page. Use case A01: after sign in the admin comes here.
// Phase 6 adds the first real tool: the Trust Mark (verification) requests;
// phase 7 adds the events to check; phase 8 the accounts (ban, unban, Trust Mark);
// phase 9 the reports; phase 10 the lists (cities, job fields, job titles).
export function AdminDashboardPage() {
  const { user } = useAuth();

  return (
    <div className="app-page admin-page">
      <header className="app-header">
        <h1>{t("Admin dashboard")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      <section className="panel">
        <p className="muted-text">{t("Signed in as")}</p>
        <h2>{user.username}</h2>
        <span className="chip">{t("Admin")}</span>
      </section>

      <nav className="menu admin-tools">
        {/* Phase 6: check the ID photos and give the Trust Mark. */}
        <NavLink className="menu-item" to="/admin/verifications">
          <span>
            <FaIdCard aria-hidden="true" /> {t("Verification requests")}
          </span>
          <span aria-hidden="true">›</span>
        </NavLink>
        {/* Phase 7: check the events before visitors see them. */}
        <NavLink className="menu-item" to="/admin/events">
          <span>
            <FaCalendarDays aria-hidden="true" /> {t("Events")}
          </span>
          <span aria-hidden="true">›</span>
        </NavLink>
        {/* Phase 8: find an account, ban / unban it, withdraw a Trust Mark. */}
        <NavLink className="menu-item" to="/admin/accounts">
          <span>
            <FaUsers aria-hidden="true" /> {t("Accounts")}
          </span>
          <span aria-hidden="true">›</span>
        </NavLink>
        {/* Every banned account in one list, searchable by name. */}
        <NavLink className="menu-item" to="/admin/banned">
          <span>
            <FaBan aria-hidden="true" /> {t("Banned accounts")}
          </span>
          <span aria-hidden="true">›</span>
        </NavLink>
        {/* Phase 9: the reports of the users (delete the bad content or dismiss). */}
        <NavLink className="menu-item" to="/admin/reports">
          <span>
            <FaFlag aria-hidden="true" /> {t("Reports")}
          </span>
          <span aria-hidden="true">›</span>
        </NavLink>
        {/* Phase 10: the cities, job fields and job titles people choose from. */}
        <NavLink className="menu-item" to="/admin/lookups">
          <span>
            <FaListUl aria-hidden="true" /> {t("Cities and job fields")}
          </span>
          <span aria-hidden="true">›</span>
        </NavLink>
      </nav>
    </div>
  );
}
