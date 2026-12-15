import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getRegistrationLookups } from "../../api/auth";
import { readApiError } from "../../api/client";
import { createProfile, getMyProfiles, updateProfile } from "../../api/profiles";
import { useAuth } from "../../auth/useAuth";
import { GalleryEditor } from "../../components/profile/GalleryEditor";
import { LocationEditor } from "../../components/profile/LocationEditor";
import { ProfileImagesEditor } from "../../components/profile/ProfileImagesEditor";
import { PagesEditor } from "../../components/page-builder/PagesEditor";
import { SectionsEditor } from "../../components/profile/SectionsEditor";
import { SelectInput } from "../../components/ui/SelectInput";
import { useCityAreas } from "../../components/profile/useCityAreas";
import { SocialLinksEditor } from "../../components/profile/SocialLinksEditor";
import { TextArea } from "../../components/ui/TextArea";
import { TextInput } from "../../components/ui/TextInput";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

const EMPTY_FORM = {
  display_name: "",
  job_category_id: "",
  job_title_id: "",
  city_id: "",
  area_id: "",
  bio: "",
  study: "",
  experience: "",
};
const REQUIRED = ["display_name", "job_category_id", "job_title_id", "city_id"];
const TEXTS = ["bio", "study", "experience"];

// Turn a profile from Laravel into the values of the form (all strings).
function formFromProfile(profile) {
  return {
    display_name: profile.display_name,
    job_category_id: String(profile.job_title.job_category.id),
    job_title_id: String(profile.job_title.id),
    city_id: String(profile.city.id),
    area_id: profile.area ? String(profile.area.id) : "",
    bio: profile.bio ?? "",
    study: profile.study ?? "",
    experience: profile.experience ?? "",
  };
}

// Turn the form into what Laravel wants: numbers for the lists,
// trimmed text, and null for an empty optional text.
function dataFromForm(form) {
  const data = {
    display_name: form.display_name.trim(),
    job_category_id: Number(form.job_category_id),
    job_title_id: Number(form.job_title_id),
    city_id: Number(form.city_id),
    // The area is optional: null = no area.
    area_id: form.area_id === "" ? null : Number(form.area_id),
  };
  for (const name of TEXTS) {
    const text = form[name].trim();
    data[name] = text === "" ? null : text;
  }
  return data;
}

// One page for two jobs (phase 2, features 4 to 8; phase 4 adds the sections):
//   /profiles/new       -> add a profile   (POST  /me/profiles)
//   /profiles/:id/edit  -> edit a profile  (PATCH /me/profiles/{id})
export function ProfileFormPage() {
  const { id } = useParams(); // undefined on /profiles/new
  const isEdit = id !== undefined;
  // Back, Cancel and Save return to the profile being edited; a new profile goes to the list.
  const leaveTo = isEdit ? `/p/${id}` : "/profiles";
  const navigate = useNavigate();
  const { refreshMe } = useAuth();

  const [lookups, setLookups] = useState(null); // { cities, job_categories }
  const [form, setForm] = useState(EMPTY_FORM);
  const [original, setOriginal] = useState(null); // the saved values (edit only)
  const [profile, setProfile] = useState(null); // the profile from Laravel (edit only)
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);

  // Load the lists; on edit also load the profile we are editing.
  useEffect(() => {
    async function load() {
      try {
        setLookups(await getRegistrationLookups());
        if (isEdit) {
          const profiles = await getMyProfiles();
          const found = profiles.find((item) => String(item.id) === id);
          if (!found) {
            setFormError(messageFor("notFound"));
            return;
          }
          const values = formFromProfile(found);
          setProfile(found);
          setForm(values);
          setOriginal(values);
        }
      } catch (error) {
        setFormError(messageFor(readApiError(error).code));
      }
    }
    load();
  }, [id, isEdit]);

  // The titles of the chosen job field only.
  const chosenCategory = lookups?.job_categories.find(
    (category) => String(category.id) === form.job_category_id,
  );
  const titles = chosenCategory ? chosenCategory.job_titles : [];
  const areas = useCityAreas(form.city_id);

  function setField(name, value) {
    const changes = { [name]: value };
    // A new job field means the old job title does not fit any more.
    if (name === "job_category_id") changes.job_title_id = "";
    // A new city means the old area does not fit any more.
    if (name === "city_id") changes.area_id = "";
    setForm((current) => ({ ...current, ...changes }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  // A new picture was uploaded: show it, and update the home page too.
  async function handleImagesUploaded(updated) {
    setProfile(updated);
    await refreshMe();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    // The required fields must be filled.
    const errors = {};
    for (const name of REQUIRED) {
      if (form[name].trim() === "") errors[name] = "requiredField";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const data = dataFromForm(form);

    setSending(true);
    try {
      if (isEdit) {
        // Send only what changed. The job field and the job title go together,
        // because Laravel checks that the title belongs to the field.
        const changes = {};
        for (const name of Object.keys(EMPTY_FORM)) {
          if (form[name] !== original[name]) changes[name] = data[name];
        }
        // A new city goes with its area (or null), so the server never keeps an area of the old city.
        if ("city_id" in changes) changes.area_id = data.area_id;
        if ("job_category_id" in changes || "job_title_id" in changes) {
          changes.job_category_id = data.job_category_id;
          changes.job_title_id = data.job_title_id;
        }
        if (Object.keys(changes).length > 0) {
          await updateProfile(id, changes);
        }
      } else {
        await createProfile(data);
      }
      // The home page shows the active profile: keep it up to date.
      await refreshMe();
      navigate(leaveTo);
    } catch (error) {
      // requiredField, invalidField, profileLimitReached, notFound ...
      const { code, fields } = readApiError(error);
      setFieldErrors(fields);
      setFormError(messageFor(code));
      setSending(false);
    }
  }

  const dirty =
    original !== null && Object.keys(EMPTY_FORM).some((name) => form[name] !== original[name]);

  function goTo(sectionId) {
    document
      .getElementById(sectionId)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const sections = [
    { id: "pfx-info", label: t("Basic info") },
    { id: "pfx-about", label: t("About you") },
    ...(profile
      ? [
          { id: "pfx-links", label: t("Contact links") },
          { id: "pfx-gallery", label: t("Gallery") },
          { id: "pfx-location", label: t("Location") },
          { id: "pfx-team", label: t("Our team") },
          { id: "pfx-pages", label: t("Pages") },
        ]
      : []),
  ];

  return (
    <div className="app-page page-ps page-ps-edit page-pfx">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate(leaveTo)}
          aria-label={t("Back")}
        >
          ←
        </button>
        <h1>{isEdit ? t("Edit profile") : t("New profile")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      {/* Pictures can be added only to a saved profile (edit), not on "New profile". */}
      {profile && (
        <ProfileImagesEditor
          profile={profile}
          onUploaded={handleImagesUploaded}
        />
      )}

      {/* Section chips: jump to a part of the page. */}
      <nav className="pfx-nav" aria-label={t("Edit profile")}>
        {sections.map((item) => (
          <button
            key={item.id}
            type="button"
            className="pfx-chip"
            onClick={() => goTo(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <form className="form pfx-form" onSubmit={handleSubmit} noValidate>
        {formError && <p className="alert alert-error">{formError}</p>}

        <section className="pfx-card" id="pfx-info">
          <h2 className="pfx-title">{t("Basic info")}</h2>
          <div className="pfx-grid">
            <div className="pfx-wide">
              <TextInput
                id="display_name"
                label={t("Display name")}
                maxLength={100}
                value={form.display_name}
                onChange={(value) => setField("display_name", value)}
                error={fieldErrors.display_name}
              />
            </div>

            <SelectInput
              id="job_category_id"
              label={t("Job field")}
              placeholder={lookups ? t("Choose a field") : t("Loading...")}
              options={lookups?.job_categories ?? []}
              value={form.job_category_id}
              onChange={(value) => setField("job_category_id", value)}
              error={fieldErrors.job_category_id}
            />

            {chosenCategory && (
              <SelectInput
                id="job_title_id"
                label={t("Job title")}
                placeholder={
                  chosenCategory ? t("Choose a title") : t("Choose a field first")
                }
                options={titles}
                value={form.job_title_id}
                onChange={(value) => setField("job_title_id", value)}
                error={fieldErrors.job_title_id}
                disabled={!chosenCategory}
              />
            )}

            <SelectInput
              id="city_id"
              label={t("City")}
              placeholder={lookups ? t("Choose a city") : t("Loading...")}
              options={lookups?.cities ?? []}
              value={form.city_id}
              onChange={(value) => setField("city_id", value)}
              error={fieldErrors.city_id}
            />

            <SelectInput
              id="area_id"
              label={t("Area (optional)")}
              placeholder={form.city_id ? t("Choose an area") : t("Choose a city first")}
              options={areas}
              value={form.area_id}
              onChange={(value) => setField("area_id", value)}
              error={fieldErrors.area_id}
              disabled={!form.city_id || areas.length === 0}
            />
          </div>
        </section>

        <section className="pfx-card" id="pfx-about">
          <h2 className="pfx-title">{t("About you")}</h2>
          <TextArea
            id="bio"
            label={t("Bio (optional)")}
            maxLength={2000}
            value={form.bio}
            onChange={(value) => setField("bio", value)}
            error={fieldErrors.bio}
          />
          <TextArea
            id="study"
            label={t("Study (optional)")}
            maxLength={2000}
            value={form.study}
            onChange={(value) => setField("study", value)}
            error={fieldErrors.study}
          />
          <TextArea
            id="experience"
            label={t("Experience (optional)")}
            maxLength={2000}
            value={form.experience}
            onChange={(value) => setField("experience", value)}
            error={fieldErrors.experience}
          />
        </section>

        <div className="pfx-savebar">
          <div className="pfx-live">
            <strong>{form.display_name.trim() || t("Display name")}</strong>
            <span>
              {[
                titles.find((item) => String(item.id) === form.job_title_id)?.name,
                lookups?.cities.find((item) => String(item.id) === form.city_id)?.name,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {isEdit && dirty && <em className="pfx-dirty">{t("Unsaved changes")}</em>}
          </div>
          <button
            className="btn btn-outline"
            type="button"
            onClick={() => navigate(leaveTo)}
            disabled={sending}
          >
            {t("Cancel")}
          </button>
          <button
            className="btn btn-primary"
            type="submit"
            disabled={sending || !lookups || (isEdit && !original)}
          >
            {sending ? t("Saving...") : t("Save")}
          </button>
        </div>
      </form>

      {profile && (
        <>
          {/* Contact links have their own Save button (PUT /me/profiles/{id}/links). */}
          <div className="pfx-sec" id="pfx-links">
            <SocialLinksEditor profileId={profile.id} />
          </div>

          {/* The work gallery: each picture is added or deleted at once. */}
          <div className="pfx-sec" id="pfx-gallery">
            <GalleryEditor profileId={profile.id} />
          </div>

          {/* The place of work: its own Save and Delete buttons. */}
          <div className="pfx-sec" id="pfx-location">
            <LocationEditor
              profileId={profile.id}
              onCityChange={(city) => {
                if (String(city.id) !== form.city_id) setField("city_id", String(city.id));
              }}
            />
          </div>

          {/* Phase 4: "Our team" / "Contacts" sections, with invitations. */}
          <div className="pfx-sec" id="pfx-team">
            <SectionsEditor profileId={profile.id} />
          </div>

          {/* Phase 27: the pages of this profile (texts, pictures, videos, file box). */}
          <div className="pfx-sec" id="pfx-pages">
            <PagesEditor profileId={profile.id} />
          </div>
        </>
      )}
    </div>
  );
}
