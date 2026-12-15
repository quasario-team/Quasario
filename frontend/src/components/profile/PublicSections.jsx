import { useState } from "react";
import { FaEnvelope, FaPhone } from "react-icons/fa6";
import { readApiError } from "../../api/client";
import { leaveSection } from "../../api/sections";
import { useAuth } from "../../auth/useAuth";
import { messageFor } from "../../lib/messages";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ProfileCard } from "./ProfileCard";
import { t } from "../../i18n/i18n";

// The sections of a public profile page (phase 4, features 26 and 29):
// each section with its phone / email and its member cards.
// A member who opens the page sees "Leave this section".
export function PublicSections({ sections: firstSections }) {
  const { status, activeProfile } = useAuth();
  const [sections, setSections] = useState(firstSections);
  const [toLeave, setToLeave] = useState(null); // a section
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");

  // The profile I am using now (null for a visitor).
  const myId = status === "signedIn" && activeProfile ? activeProfile.id : null;

  async function handleLeave() {
    setError("");
    setLeaving(true);
    try {
      await leaveSection(toLeave.id);
      // Take my card out of this section on the screen.
      setSections((current) =>
        current.map((section) =>
          section.id === toLeave.id
            ? {
                ...section,
                members: section.members.filter((member) => member.id !== myId),
              }
            : section,
        ),
      );
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
    setLeaving(false);
    setToLeave(null);
  }

  // No sections: the whole part is hidden (nothing to show).
  const filled = sections.filter((section) => section.members.length > 0);
  if (filled.length === 0) return null;

  return (
    <>
      {error && <p className="alert alert-error">{error}</p>}

      {filled.map((section) => {
        const iAmMember = section.members.some((member) => member.id === myId);
        return (
          <section className="public-section" key={section.id}>
            <h3 className="public-section-title">
              <span dir="auto">{section.name}</span>
            </h3>

            {(section.phone || section.email) && (
              <div className="section-contacts">
                {section.phone && (
                  <a href={`tel:${section.phone}`}>
                    <FaPhone /> {section.phone}
                  </a>
                )}
                {section.email && (
                  <a href={`mailto:${section.email}`}>
                    <FaEnvelope /> {section.email}
                  </a>
                )}
              </div>
            )}

            {section.members.length === 0 ? (
              <p className="public-empty empty-line">{t("No members yet.")}</p>
            ) : (
              <div className="card-grid">
                {section.members.map((member) => (
                  <ProfileCard key={member.id} card={member} />
                ))}
              </div>
            )}

            {iAmMember && (
              <button
                className="btn btn-danger-outline btn-small public-leave"
                type="button"
                onClick={() => setToLeave(section)}
              >
                {t("Leave this section")}
              </button>
            )}
          </section>
        );
      })}

      {toLeave && (
        <ConfirmDialog
          title={t("Leave this section?")}
          text={t(
            'You will not be in "{0}" any more. The owner will get a notification.',
            [toLeave.name],
          )}
          confirmLabel={t("Leave")}
          busyLabel={t("Leaving...")}
          busy={leaving}
          onCancel={() => setToLeave(null)}
          onConfirm={handleLeave}
        />
      )}
    </>
  );
}
