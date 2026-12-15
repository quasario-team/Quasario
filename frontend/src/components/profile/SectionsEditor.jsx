import { useEffect, useState } from "react";
import { FaEnvelope, FaPhone, FaUserPlus, FaUsers } from "react-icons/fa6";
import { readApiError } from "../../api/client";
import {
  cancelInvitation,
  createSection,
  deleteSection,
  getSections,
  inviteToSection,
  removeMember,
  updateSection,
} from "../../api/sections";
import { messageFor } from "../../lib/messages";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { PeoplePicker } from "./PeoplePicker";
import { PersonRow } from "./PersonRow";
import { TextInput } from "../ui/TextInput";
import { t } from "../../i18n/i18n";

// The same limit as the backend (Section::MAX_PER_PROFILE).
const MAX_SECTIONS = 10;

// A section has a name and an optional phone and email (no "kind" any more).
const EMPTY_FORM = { name: "", phone: "", email: "" };

// The form of one section, for adding and for editing.
function SectionForm({ initial, saving, fieldErrors, onCancel, onSave }) {
  const [form, setForm] = useState(initial);
  const [localErrors, setLocalErrors] = useState({});
  const errors = { ...fieldErrors, ...localErrors };

  function setField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
    setLocalErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const missing = {};
    if (form.name.trim() === "") missing.name = "requiredField";
    setLocalErrors(missing);
    if (Object.keys(missing).length > 0) return;

    // An empty phone or email is sent as null (= "no phone").
    onSave({
      name: form.name.trim(),
      phone: form.phone.trim() === "" ? null : form.phone.trim(),
      email: form.email.trim() === "" ? null : form.email.trim(),
    });
  }

  return (
    <form className="form section-form" onSubmit={handleSubmit} noValidate>
      <TextInput
        id="section_name"
        label={t("Section name")}
        placeholder={t("Our team, Sales, Workshop...")}
        maxLength={100}
        value={form.name}
        onChange={(value) => setField("name", value)}
        error={errors.name}
      />
      <div className="field-row">
        <TextInput
          id="section_phone"
          label={t("Phone (optional)")}
          type="tel"
          maxLength={16}
          value={form.phone}
          onChange={(value) => setField("phone", value)}
          error={errors.phone}
        />
        <TextInput
          id="section_email"
          label={t("Email (optional)")}
          type="email"
          maxLength={255}
          value={form.email}
          onChange={(value) => setField("email", value)}
          error={errors.email}
        />
      </div>
      <div className="dialog-actions">
        <button
          className="btn btn-outline"
          type="button"
          onClick={onCancel}
          disabled={saving}
        >
          {t("Cancel")}
        </button>
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? t("Saving...") : t("Save section")}
        </button>
      </div>
    </form>
  );
}

// A grey box with the shape of a section, shown while the sections load.
function SectionSkeleton() {
  return (
    <div className="section-box" aria-hidden="true">
      <div className="skeleton skeleton-line skeleton-short" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line skeleton-tiny" />
    </div>
  );
}

// "Sections" box of the Edit profile page (phase 4, features 26-27):
// add / edit / delete sections, invite people, take members out.
export function SectionsEditor({ profileId }) {
  const [sections, setSections] = useState(null); // null = still loading
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // null, "new", or the id of a section
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [inviteOpen, setInviteOpen] = useState(null); // the id of the section with the open picker
  const [toDelete, setToDelete] = useState(null); // a section
  const [toRemove, setToRemove] = useState(null); // { section, person }
  const [busy, setBusy] = useState(false); // a dialog is working

  useEffect(() => {
    getSections(profileId)
      .then(setSections)
      .catch((apiError) => {
        setError(messageFor(readApiError(apiError).code));
        setSections([]);
      });
  }, [profileId]);

  // Put the new version of one section in the list (same place).
  function replaceSection(updated) {
    setSections((current) =>
      current.map((section) => (section.id === updated.id ? updated : section)),
    );
  }

  // Change one section without asking Laravel again (after invite, cancel, remove).
  function changeSection(sectionId, change) {
    setSections((current) =>
      current.map((section) =>
        section.id === sectionId ? change(section) : section,
      ),
    );
  }

  function startEditing(which) {
    setError("");
    setFieldErrors({});
    setEditing(which);
  }

  async function handleSave(data) {
    setError("");
    setSaving(true);
    try {
      if (editing === "new") {
        const added = await createSection(profileId, data);
        setSections((current) => [...current, added]);
      } else {
        replaceSection(await updateSection(profileId, editing, data));
      }
      setEditing(null);
    } catch (apiError) {
      // requiredField, invalidField, sectionLimitReached ...
      const { code, fields } = readApiError(apiError);
      setFieldErrors(fields);
      setError(messageFor(code));
    }
    setSaving(false);
  }

  async function handleDelete() {
    setError("");
    setBusy(true);
    try {
      await deleteSection(profileId, toDelete.id);
      setSections((current) =>
        current.filter((section) => section.id !== toDelete.id),
      );
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
    setToDelete(null);
  }

  async function handleRemove() {
    const { section, person } = toRemove;
    setError("");
    setBusy(true);
    try {
      await removeMember(profileId, section.id, person.id);
      changeSection(section.id, (current) => ({
        ...current,
        members: current.members.filter((member) => member.id !== person.id),
      }));
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
    setToRemove(null);
  }

  async function handleInvite(section, person) {
    setError("");
    try {
      const invitation = await inviteToSection(
        profileId,
        section.id,
        person.id,
      );
      changeSection(section.id, (current) => ({
        ...current,
        pending_invitations: [...current.pending_invitations, invitation],
      }));
    } catch (apiError) {
      // alreadyInvited, alreadyMember, sectionFull, selfSelection ...
      setError(messageFor(readApiError(apiError).code));
    }
  }

  async function handleCancelInvitation(section, invitation) {
    setError("");
    try {
      await cancelInvitation(profileId, section.id, invitation.id);
      changeSection(section.id, (current) => ({
        ...current,
        pending_invitations: current.pending_invitations.filter(
          (item) => item.id !== invitation.id,
        ),
      }));
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
  }

  // Why a person cannot be invited to this section (or null = he can).
  function statusFor(section) {
    return (person) => {
      if (person.id === profileId) return t("This profile");
      if (section.members.some((member) => member.id === person.id))
        return t("Member");
      if (
        section.pending_invitations.some(
          (item) => item.profile.id === person.id,
        )
      )
        return t("Invited");
      return null;
    };
  }

  const isFull = sections !== null && sections.length >= MAX_SECTIONS;

  return (
    <section className="panel">
      <h2>{t("Sections")}</h2>
      <p className="field-hint section-intro">
        {t(
          "Show your team or your contact people on your page. People join a section only when they accept your invitation.",
        )}
      </p>
      {error && <p className="alert alert-error">{error}</p>}

      {sections === null ? (
        <div className="section-list">
          <SectionSkeleton />
        </div>
      ) : (
        <>
          {sections.length === 0 && editing !== "new" && (
            <div className="empty-box">
              <FaUsers className="empty-box-icon" />
              <p className="public-empty">{t("No sections yet.")}</p>
              <p className="muted-text">
                {t(
                  'Add a section like "Our team" or "Sales", then invite people to it.',
                )}
              </p>
            </div>
          )}

          <div className="section-list">
            {sections.map((section) => (
              <div className="section-box" key={section.id}>
                <div className="section-head">
                  <div className="section-title">
                    <h3 dir="auto">{section.name}</h3>
                  </div>
                  {editing === null && (
                    <div className="section-tools">
                      <button
                        className="link-button"
                        type="button"
                        onClick={() => startEditing(section.id)}
                      >
                        {t("Edit")}
                      </button>
                      <button
                        className="link-button link-danger"
                        type="button"
                        onClick={() => setToDelete(section)}
                      >
                        {t("Delete")}
                      </button>
                    </div>
                  )}
                </div>

                {editing === section.id ? (
                  <SectionForm
                    initial={{
                      name: section.name,
                      phone: section.phone ?? "",
                      email: section.email ?? "",
                    }}
                    saving={saving}
                    fieldErrors={fieldErrors}
                    onCancel={() => setEditing(null)}
                    onSave={handleSave}
                  />
                ) : (
                  (section.phone || section.email) && (
                    <div className="section-contacts">
                      {section.phone && (
                        <span>
                          <FaPhone /> {section.phone}
                        </span>
                      )}
                      {section.email && (
                        <span>
                          <FaEnvelope /> {section.email}
                        </span>
                      )}
                    </div>
                  )
                )}

                <p className="section-label">
                  {t("Members (")}
                  {section.members.length})
                </p>
                {section.members.length === 0 ? (
                  <p className="muted-text section-note">
                    {t("No members yet. Invite people below.")}
                  </p>
                ) : (
                  <div className="people-list">
                    {section.members.map((member) => (
                      <PersonRow key={member.id} person={member}>
                        <button
                          className="btn btn-outline btn-small"
                          type="button"
                          onClick={() =>
                            setToRemove({ section, person: member })
                          }
                        >
                          {t("Remove")}
                        </button>
                      </PersonRow>
                    ))}
                  </div>
                )}

                {section.pending_invitations.length > 0 && (
                  <>
                    <p className="section-label">
                      {t("Waiting for an answer")}
                    </p>
                    <div className="people-list">
                      {section.pending_invitations.map((invitation) => (
                        <PersonRow
                          key={invitation.id}
                          person={invitation.profile}
                        >
                          <button
                            className="link-button"
                            type="button"
                            onClick={() =>
                              handleCancelInvitation(section, invitation)
                            }
                          >
                            {t("Cancel")}
                          </button>
                        </PersonRow>
                      ))}
                    </div>
                  </>
                )}

                {inviteOpen === section.id ? (
                  <div className="section-invite">
                    <PeoplePicker
                      statusFor={statusFor(section)}
                      onInvite={(person) => handleInvite(section, person)}
                    />
                    <button
                      className="link-button"
                      type="button"
                      onClick={() => setInviteOpen(null)}
                    >
                      {t("Close")}
                    </button>
                  </div>
                ) : (
                  <button
                    className="btn btn-outline btn-small section-invite-button"
                    type="button"
                    onClick={() => setInviteOpen(section.id)}
                  >
                    <FaUserPlus /> {t("Invite people")}
                  </button>
                )}
              </div>
            ))}
          </div>

          {editing === "new" ? (
            <div className="section-box">
              <h3>{t("New section")}</h3>
              <SectionForm
                initial={EMPTY_FORM}
                saving={saving}
                fieldErrors={fieldErrors}
                onCancel={() => setEditing(null)}
                onSave={handleSave}
              />
            </div>
          ) : (
            editing === null &&
            !isFull && (
              <button
                className="btn btn-primary btn-block section-add"
                type="button"
                onClick={() => startEditing("new")}
              >
                {t("Add section")}
              </button>
            )
          )}
          <p className="field-hint text-end">
            {sections.length} / {MAX_SECTIONS} {t("sections")}
          </p>
        </>
      )}

      {toDelete && (
        <ConfirmDialog
          title={t("Delete this section?")}
          text={t(
            '"{0}" will be removed from your page. Its {1} member(s) will get a notification.',
            [toDelete.name, toDelete.members.length],
          )}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={busy}
          onCancel={() => setToDelete(null)}
          onConfirm={handleDelete}
        />
      )}

      {toRemove && (
        <ConfirmDialog
          title={t("Remove this member?")}
          text={t(
            '{0} will be taken out of "{1}" and will get a notification.',
            [toRemove.person.display_name, toRemove.section.name],
          )}
          confirmLabel={t("Remove")}
          busyLabel={t("Removing...")}
          busy={busy}
          onCancel={() => setToRemove(null)}
          onConfirm={handleRemove}
        />
      )}
    </section>
  );
}
