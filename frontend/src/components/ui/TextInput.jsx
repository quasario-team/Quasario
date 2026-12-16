import { createElement, useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// One text box with its label and its error message.
// Every form in the site uses it, so all fields look and behave the same.
// error = an error code from the backend, e.g. 'requiredField' (or empty).
// A password box gets an eye button that shows or hides the password.
export function TextInput({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  type = "text",
  labelAction,
  ...rest
}) {
  const isPassword = type === "password";
  const [shown, setShown] = useState(false);

  const box = createElement("input", {
    id,
    type: isPassword && shown ? "text" : type,
    value,
    className: error ? "input has-error" : "input",
    onChange: (event) => onChange(event.target.value),
    ...rest,
  });

  return (
    <div className="field">
      {labelAction ? (
        <div className="field-head">
          <label className="label" htmlFor={id}>
            {label}
          </label>
          {labelAction}
        </div>
      ) : (
        <label className="label" htmlFor={id}>
          {label}
        </label>
      )}
      {isPassword ? (
        <div className="password-box">
          {box}
          <button
            type="button"
            className="password-toggle"
            aria-label={shown ? t("Hide password") : t("Show password")}
            aria-pressed={shown}
            aria-controls={id}
            title={shown ? t("Hide password") : t("Show password")}
            onClick={() => setShown((now) => !now)}
          >
            {shown ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
          </button>
        </div>
      ) : (
        box
      )}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{messageFor(error)}</span>}
    </div>
  );
}
