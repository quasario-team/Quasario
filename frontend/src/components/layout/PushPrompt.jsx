import { useEffect, useState } from "react";
import { FaBell } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { t } from "../../i18n/i18n";
import {
  dismissPush,
  enablePush,
  listenToPushWorker,
  pushDismissed,
  pushPermission,
} from "../../lib/push";

// Firebase push notifications: after sign in, a small card asks to turn them on
// (the browser question opens only after a click). If they are already allowed,
// the token of this browser is saved again without asking.
export function PushPrompt() {
  const { status, user } = useAuth();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const signedIn = status === "signedIn" && user && user.role !== "admin";
  const userId = signedIn ? user.id : null;

  // A click on a push notification opens its page inside the app.
  useEffect(() => listenToPushWorker((link) => navigate(link)), [navigate]);

  useEffect(() => {
    if (!userId) {
      setShow(false);
      return;
    }
    const permission = pushPermission();
    if (permission === "granted") {
      enablePush().catch(() => {});
      setShow(false);
    } else {
      setShow(permission === "default" && !pushDismissed());
    }
  }, [userId]);

  async function turnOn() {
    setBusy(true);
    try {
      const done = await enablePush({ ask: true });
      if (done) setShow(false);
      else setBlocked(pushPermission() === "denied");
    } catch {
      setBlocked(true);
    } finally {
      setBusy(false);
    }
  }

  function notNow() {
    dismissPush();
    setShow(false);
  }

  if (!show) return null;

  return (
    <aside className="push-prompt" role="dialog" aria-labelledby="push-prompt-title">
      <span className="push-prompt-icon" aria-hidden="true">
        <FaBell />
      </span>
      <div className="push-prompt-body">
        <h2 id="push-prompt-title" className="push-prompt-title">
          {t("Turn on notifications")}
        </h2>
        <p className="push-prompt-text">
          {blocked
            ? t("Notifications are blocked in this browser. Allow them from the lock icon next to the address.")
            : t("Know at once when someone messages you or answers your requests, even when Quasario is closed.")}
        </p>
        <div className="push-prompt-actions">
          {!blocked && (
            <button type="button" className="btn btn-primary push-prompt-on" onClick={turnOn} disabled={busy}>
              {busy ? t("Turning on...") : t("Turn on")}
            </button>
          )}
          <button type="button" className="btn btn-outline push-prompt-later" onClick={notNow}>
            {blocked ? t("Close") : t("Not now")}
          </button>
        </div>
      </div>
    </aside>
  );
}
