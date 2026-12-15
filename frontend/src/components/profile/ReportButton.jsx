import { useState } from "react";
import { FaFlag } from "react-icons/fa6";
import { useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import { sendReport } from "../../api/reports";
import { useAuth } from "../../auth/useAuth";
import { messageFor } from "../../lib/messages";
import { TextArea } from "../ui/TextArea";
import { t } from "../../i18n/i18n";

const REASON_MIN = 5;
const REASON_MAX = 500;

// A small "Report" button (phase 9). Used on the page of a provider, of an event, and on each post.
// - A visitor: it sends him to Sign in first.
// - An admin, or the owner (his ACTIVE profile owns it): no button.
// ownerProfileId = the profile that owns the content (to hide the button on my own content).
export function ReportButton({ targetType, targetId, ownerProfileId, label, round = false }) {
  const { status, user, activeProfile } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  if (status === "loading" || user?.role === "admin") return null;
  if (activeProfile && activeProfile.id === ownerProfileId) return null;

  function handleClick() {
    if (status === "guest") {
      navigate("/sign-in", {
        state: {
          notice: t("Sign in to report something that breaks the rules."),
        },
      });
      return;
    }
    setOpen(true);
  }

  return (
    <>
      {round ? (
        <button
          className="cover-back cover-report"
          type="button"
          onClick={handleClick}
          aria-label={label ?? t("Report this {0}", [t(targetType)])}
          title={label ?? t("Report this {0}", [t(targetType)])}
        >
          <FaFlag aria-hidden="true" />
        </button>
      ) : (
        <button className="report-button" type="button" onClick={handleClick}>
          <FaFlag aria-hidden="true" />{" "}
          {label ?? t("Report this {0}", [t(targetType)])}
        </button>
      )}
      {open && (
        <ReportDialog
          targetType={targetType}
          targetId={targetId}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

// The window: write why, then Send. After sending it says "Thank you".
function ReportDialog({ targetType, targetId, onClose }) {
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    // The same check as Laravel, so the user sees the problem at once.
    const text = reason.trim();
    if (text === "") {
      setFieldError("requiredField");
      return;
    }
    if (text.length < REASON_MIN) {
      setFieldError("reasonTooShort");
      return;
    }

    setSending(true);
    try {
      await sendReport(targetType, targetId, text);
      setSent(true);
    } catch (error) {
      // alreadyReported, ownContent, notFound, tooManyRequests, server off ...
      const { code, fields } = readApiError(error);
      setFieldError(fields.reason ?? "");
      setFormError(messageFor(code));
    }
    setSending(false);
  }

  if (sent) {
    return (
      <div className="dialog-backdrop" role="presentation">
        <div
          className="dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-title"
        >
          <h2 id="report-title">{t("Thank you")}</h2>
          <p>
            {t("An admin will check this")} {t(targetType)}
            {t(". If it breaks the rules, it will be removed.")}
          </p>
          <button
            className="btn btn-primary btn-block"
            type="button"
            onClick={onClose}
            autoFocus
          >
            {t("Close")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onSubmit={handleSubmit}
        noValidate
      >
        <h2 id="report-title">
          {t("Report this")} {t(targetType)}
        </h2>
        <p>
          {t(
            "Tell the admins what is wrong. They will not tell the owner who sent it.",
          )}
        </p>
        {formError && <p className="alert alert-error">{formError}</p>}

        <TextArea
          id="report_reason"
          label={t("Reason")}
          rows={4}
          maxLength={REASON_MAX}
          autoFocus
          value={reason}
          onChange={(value) => {
            setReason(value);
            setFieldError("");
          }}
          error={fieldError}
          hint={`${reason.length} / ${REASON_MAX}`}
        />

        <div className="dialog-actions">
          <button
            className="btn btn-outline"
            type="button"
            onClick={onClose}
            disabled={sending}
          >
            {t("Cancel")}
          </button>
          <button className="btn btn-primary" type="submit" disabled={sending}>
            {sending ? t("Sending...") : t("Send")}
          </button>
        </div>
      </form>
    </div>
  );
}
