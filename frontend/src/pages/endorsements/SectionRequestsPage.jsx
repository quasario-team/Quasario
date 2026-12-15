import { useEffect, useState } from "react";
import { FaEnvelopeOpenText } from "react-icons/fa6";
import { NavLink, useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import {
  acceptInvitation,
  getMyInvitations,
  rejectInvitation,
} from "../../api/sections";
import { useAuth } from "../../auth/useAuth";
import { PersonRow } from "../../components/profile/PersonRow";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// Grey boxes with the shape of an invitation, shown while the list loads.
function InvitationSkeleton() {
  return (
    <div className="invite-card" aria-hidden="true">
      <div className="person-row">
        <div className="result-avatar person-avatar skeleton-avatar" />
        <div className="result-text">
          <div className="skeleton skeleton-line skeleton-short" />
          <div className="skeleton skeleton-line skeleton-tiny" />
        </div>
      </div>
      <div className="skeleton skeleton-line" />
    </div>
  );
}

// "Section requests" page (phase 4, feature 28): the invitations that wait
// for the answer of my ACTIVE profile. Accept = I join the section; Reject = no.
export function SectionRequestsPage() {
  const navigate = useNavigate();
  const { activeProfile } = useAuth();
  const [result, setResult] = useState({
    loaded: false,
    invitations: [],
    error: "",
  });
  const [busyId, setBusyId] = useState(null);
  const [done, setDone] = useState(""); // "You joined ..." after an answer
  const [actionError, setActionError] = useState("");

  // Load again when the active profile changes (the invitations belong to it).
  const activeId = activeProfile?.id ?? null;
  useEffect(() => {
    getMyInvitations()
      .then((invitations) =>
        setResult({ loaded: true, invitations, error: "" }),
      )
      .catch((error) =>
        setResult({
          loaded: true,
          invitations: [],
          error: messageFor(readApiError(error).code),
        }),
      );
  }, [activeId]);

  async function answer(invitation, accept) {
    setActionError("");
    setDone("");
    setBusyId(invitation.id);
    try {
      if (accept) await acceptInvitation(invitation.id);
      else await rejectInvitation(invitation.id);
      // The answered invitation leaves the list.
      setResult((current) => ({
        ...current,
        invitations: current.invitations.filter(
          (item) => item.id !== invitation.id,
        ),
      }));
      setDone(
        accept
          ? t('You joined "{0}".', [invitation.section.name])
          : t('You said no to "{0}".', [invitation.section.name]),
      );
    } catch (error) {
      // invitationAnswered, notFound ...
      setActionError(messageFor(readApiError(error).code));
    }
    setBusyId(null);
  }

  return (
    <div className="app-page">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/notifications")}
          aria-label={t("Back to notifications")}
        >
          ←
        </button>
        <h1>{t("Section requests")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {activeProfile && (
        <p className="home-hello">
          {t("Invitations for")} <strong>{activeProfile.display_name}</strong>
        </p>
      )}

      {done && <p className="alert alert-success">{done}</p>}
      {actionError && <p className="alert alert-error">{actionError}</p>}
      {result.error && <p className="alert alert-error">{result.error}</p>}

      {!result.loaded ? (
        <div className="invite-list">
          {[1, 2, 3].map((number) => (
            <InvitationSkeleton key={number} />
          ))}
        </div>
      ) : result.invitations.length === 0 ? (
        <div className="empty-box">
          <FaEnvelopeOpenText className="empty-box-icon" />
          <p className="public-empty">{t("No invitations waiting.")}</p>
          <p className="muted-text">
            {t("When someone invites you to a section, it shows here.")}
          </p>
        </div>
      ) : (
        <div className="invite-list">
          {result.invitations.map((invitation) => (
            <div className="invite-card" key={invitation.id}>
              <NavLink className="invite-from" to={`/p/${invitation.from.id}`}>
                <PersonRow person={invitation.from} />
              </NavLink>
              <p className="invite-text">
                {t("invites you to the section")}{" "}
                <strong dir="auto">{invitation.section.name}</strong>
              </p>
              <div className="dialog-actions">
                <button
                  className="btn btn-outline"
                  type="button"
                  onClick={() => answer(invitation, false)}
                  disabled={busyId !== null}
                >
                  {t("Reject")}
                </button>
                <button
                  className="btn btn-primary"
                  type="button"
                  onClick={() => answer(invitation, true)}
                  disabled={busyId !== null}
                >
                  {busyId === invitation.id ? t("Saving...") : t("Accept")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
