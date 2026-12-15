import { useEffect, useState } from "react";
import { FaMagnifyingGlass } from "react-icons/fa6";
import { readApiError } from "../../api/client";
import { searchPeople } from "../../api/sections";
import { messageFor } from "../../lib/messages";
import { PersonRow } from "./PersonRow";
import { TextInput } from "../ui/TextInput";
import { t } from "../../i18n/i18n";

// Wait a little after the last key before asking Laravel (not one request per letter).
const TYPING_PAUSE = 350;

// "Invite people" box (phase 4, feature 27): type a name, then press Invite on a person.
// statusFor(person) gives a short text when he cannot be invited ("Member", "Invited"...), or null.
// onInvite(person) does the invitation (it is a promise).
// Phase 5 uses the same box to CHOOSE the endorser, so the texts can change:
// label = the title of the box, actionText / busyText = the button before / while it works.
export function PeoplePicker({
  statusFor,
  onInvite,
  label = t("Invite people"),
  actionText = t("Invite"),
  busyText = t("Inviting..."),
}) {
  const [name, setName] = useState("");
  const [result, setResult] = useState({ query: null, people: [], error: "" });
  const [busyId, setBusyId] = useState(null);

  const query = name.trim();

  useEffect(() => {
    if (query.length < 2) return; // one letter is not enough (same rule as Laravel)
    const timer = setTimeout(() => {
      searchPeople(query)
        .then((people) => setResult({ query, people, error: "" }))
        .catch((error) =>
          setResult({
            query,
            people: [],
            error: messageFor(readApiError(error).code),
          }),
        );
    }, TYPING_PAUSE);
    return () => clearTimeout(timer); // a new letter came: forget the old wait
  }, [query]);

  const short = query.length < 2;
  const loading = !short && result.query !== query;

  async function invite(person) {
    setBusyId(person.id);
    await onInvite(person); // the editor shows any error itself
    setBusyId(null);
  }

  return (
    <div className="people-picker">
      <TextInput
        id="people_name"
        label={label}
        placeholder={t("Type at least 2 letters of a name")}
        maxLength={100}
        value={name}
        onChange={setName}
      />

      {short ? null : loading ? (
        <p className="muted-text people-note">{t("Searching...")}</p>
      ) : result.error ? (
        <p className="alert alert-error">{result.error}</p>
      ) : result.people.length === 0 ? (
        <p className="muted-text people-note">
          <FaMagnifyingGlass /> {t("Nobody has this name.")}
        </p>
      ) : (
        <div className="people-list">
          {result.people.map((person) => {
            const status = statusFor(person);
            return (
              <PersonRow key={person.id} person={person}>
                {status ? (
                  <span className="chip">{status}</span>
                ) : (
                  <button
                    className="btn btn-primary btn-small"
                    type="button"
                    onClick={() => invite(person)}
                    disabled={busyId !== null}
                  >
                    {busyId === person.id ? busyText : actionText}
                  </button>
                )}
              </PersonRow>
            );
          })}
        </div>
      )}
    </div>
  );
}
