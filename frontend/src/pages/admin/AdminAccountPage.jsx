import { useEffect, useState } from "react";
import { FaBan, FaCircleCheck, FaUserCheck } from "react-icons/fa6";
import { useNavigate, useParams } from "react-router-dom";
import {
  banAccount,
  getAdminAccount,
  revokeTrustMark,
  unbanAccount,
} from "../../api/adminAccounts";
import { readApiError } from "../../api/client";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { LoadingScreen } from "../../components/layout/LoadingScreen";
import { ProfileCard } from "../../components/profile/ProfileCard";
import { messageFor } from "../../lib/messages";
import { LOCALE, t } from "../../i18n/i18n";

// The state of an account as a small colored label (the same as the list).
const ACCOUNT_STATES = {
  active: { word: t("Active"), className: "status-chip status-accepted" },
  banned: { word: t("Banned"), className: "status-chip status-rejected" },
};

// The codes that mean "the page shows an old state" (another admin was faster):
// we load the account again so the admin sees the real state.
const OLD_STATE_CODES = ["alreadyBanned", "alreadyActive", "noTrustMark"];

// One account, as the ADMIN sees it (phase 8): the login data, every profile,
// the button Ban / Unban (the whole account), and "Withdraw Trust Mark" (one profile).
export function AdminAccountPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState({ loaded: false, account: null, error: "" });
  // Which "Are you sure?" window is open: "ban", "unban", { profile } or null.
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let stillHere = true; // the page may close before the answer comes
    getAdminAccount(id)
      .then((account) => {
        if (stillHere) setPage({ loaded: true, account, error: "" });
      })
      .catch((error) => {
        if (stillHere) {
          setPage({
            loaded: true,
            account: null,
            error: messageFor(readApiError(error).code),
          });
        }
      });
    return () => {
      stillHere = false;
    };
  }, [id]);

  // Runs one action. work() talks to Laravel and returns the new account.
  async function run(work, doneText) {
    setActionError("");
    setDone("");
    setBusy(true);
    try {
      const account = await work();
      setPage({ loaded: true, account, error: "" });
      setDone(doneText);
    } catch (error) {
      const { code } = readApiError(error);
      setActionError(messageFor(code));
      if (OLD_STATE_CODES.includes(code)) {
        const account = await getAdminAccount(id).catch(() => null);
        if (account) setPage({ loaded: true, account, error: "" });
      }
    }
    setBusy(false);
    setAsk(null);
  }

  function handleBan() {
    run(
      () => banAccount(id),
      t("Banned. The account was signed out everywhere."),
    );
  }

  function handleUnban() {
    run(() => unbanAccount(id), t("Unbanned. The account can sign in again."));
  }

  // Revoke returns ONE profile card: we put it in the place of the old card.
  function handleRevoke(profile) {
    run(
      async () => {
        const card = await revokeTrustMark(profile.id);
        return {
          ...page.account,
          profiles: page.account.profiles.map((old) =>
            old.id === card.id ? card : old,
          ),
        };
      },
      t(
        'The Trust Mark of "{0}" was withdrawn. The owner gets a notification.',
        [profile.display_name],
      ),
    );
  }

  if (!page.loaded) return <LoadingScreen />;

  const account = page.account;
  const state = account ? ACCOUNT_STATES[account.status] : null;
  const banned = account?.status === "banned";

  return (
    <div className="app-page admin-page">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t("Back")}
        >
          ←
        </button>
        <h1>{t("Account")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {page.error && <p className="alert alert-error">{page.error}</p>}
      {done && <p className="alert alert-success">{done}</p>}
      {actionError && <p className="alert alert-error">{actionError}</p>}

      {account && (
        <>
          <section className="panel">
            <p>
              <span className={state.className}>{state.word}</span>
            </p>
            <h2>{account.username}</h2>
            <dl className="account-facts">
              <dt>{t("Email")}</dt>
              <dd>{account.email}</dd>
              <dt>{t("Phone")}</dt>
              <dd>{account.phone || "—"}</dd>
              <dt>{t("Joined")}</dt>
              <dd>{new Date(account.created_at).toLocaleDateString(LOCALE)}</dd>
            </dl>
          </section>

          <section className="public-section">
            <h3>
              {t("Profiles (")}
              {account.profiles.length})
            </h3>
            {account.profiles.length === 0 ? (
              <p className="muted-text">
                {t("This account has no profiles yet.")}
              </p>
            ) : (
              <div className="account-list">
                {account.profiles.map((profile) => (
                  <div className="account-profile" key={profile.id}>
                    <ProfileCard card={profile} />
                    {/* Only a verified profile has a Trust Mark to withdraw. */}
                    {profile.is_verified && (
                      <button
                        className="btn btn-danger-outline btn-block"
                        type="button"
                        onClick={() => setAsk({ profile })}
                        disabled={busy}
                      >
                        <FaCircleCheck aria-hidden="true" />{" "}
                        {t("Withdraw Trust Mark")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Ban / Unban: the whole account (all its profiles). */}
          <div className="my-event-danger">
            {banned ? (
              <button
                className="btn btn-primary btn-block"
                type="button"
                onClick={() => setAsk("unban")}
                disabled={busy}
              >
                <FaUserCheck aria-hidden="true" /> {t("Unban this account")}
              </button>
            ) : (
              <button
                className="btn btn-danger-outline btn-block"
                type="button"
                onClick={() => setAsk("ban")}
                disabled={busy}
              >
                <FaBan aria-hidden="true" /> {t("Ban this account")}
              </button>
            )}
          </div>
        </>
      )}

      {ask === "ban" && (
        <ConfirmDialog
          title={t("Ban this account?")}
          text={t(
            "The owner is signed out on every device and cannot sign in. Their profiles and events are hidden from visitors.",
          )}
          confirmLabel={t("Ban")}
          busyLabel={t("Saving...")}
          busy={busy}
          onCancel={() => setAsk(null)}
          onConfirm={handleBan}
        />
      )}

      {ask === "unban" && (
        <ConfirmDialog
          title={t("Unban this account?")}
          text={t(
            "The owner can sign in again, and people can see the profiles again.",
          )}
          confirmLabel={t("Unban")}
          busyLabel={t("Saving...")}
          busy={busy}
          onCancel={() => setAsk(null)}
          onConfirm={handleUnban}
        />
      )}

      {ask?.profile && (
        <ConfirmDialog
          title={t("Withdraw the Trust Mark?")}
          text={t(
            '"{0}" loses the Trust Mark. The owner can send a new ID photo later.',
            [ask.profile.display_name],
          )}
          confirmLabel={t("Withdraw")}
          busyLabel={t("Saving...")}
          busy={busy}
          onCancel={() => setAsk(null)}
          onConfirm={() => handleRevoke(ask.profile)}
        />
      )}
    </div>
  );
}
