import { useRef } from "react";
import { messageFor } from "../../lib/messages";

// Is the list of this select open right now? (:open exists in new browsers only.)
function isOpen(select) {
  try {
    return select.matches(":open");
  } catch {
    return false;
  }
}

// A drop-down list with its label and its error message.
// options = [{ id, name }], placeholder = the first, empty choice.
export function SelectInput({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  disabled,
}) {
  // A second press on the select closes its list (the browser would close it and open it again).
  const wasOpen = useRef(false);

  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className={error ? "select has-error" : "select"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        onPointerDown={(event) => {
          wasOpen.current = isOpen(event.currentTarget);
        }}
        onClick={(event) => {
          if (!wasOpen.current) return;
          wasOpen.current = false;
          event.preventDefault();
          event.currentTarget.blur();
        }}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      {error && <span className="field-error">{messageFor(error)}</span>}
    </div>
  );
}
