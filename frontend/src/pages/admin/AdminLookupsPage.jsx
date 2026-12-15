import { createElement, useEffect, useState } from "react";
import {
  FaBriefcase,
  FaCheck,
  FaCity,
  FaMapLocationDot,
  FaPen,
  FaPlus,
  FaTrash,
  FaXmark,
} from "react-icons/fa6";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  addArea,
  addCity,
  deleteArea,
  renameArea,
  addJobCategory,
  addJobTitle,
  deleteCity,
  deleteJobCategory,
  deleteJobTitle,
  getAdminLookups,
  renameCity,
  renameJobCategory,
  renameJobTitle,
  resetJobCategoryImage,
  uploadJobCategoryImage,
} from "../../api/adminLookups";
import { readApiError } from "../../api/client";
import { loadEnglishNames } from "../../api/englishNames";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { ImagePickerButton } from "../../components/ui/ImagePickerButton";
import { LoadingScreen } from "../../components/layout/LoadingScreen";
import { SelectInput } from "../../components/ui/SelectInput";
import { TextInput } from "../../components/ui/TextInput";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt });
}

// Phase 17: the default card picture of a job field.
// A profile with no picture of its own shows this one on its card.
function CategoryPicture({ category, onUpload, onReset }) {
  const [sending, setSending] = useState(false);

  async function run(send) {
    setSending(true);
    await send();
    setSending(false);
  }

  return (
    <div className="lookup-picture">
      <div className="result-avatar">
        {category.default_image ? (
          <Photo url={category.default_image} alt="" />
        ) : (
          category.name.charAt(0)
        )}
      </div>
      <div className="lookup-picture-text">
        <p className="lookup-name">{t("Default card picture")}</p>
        <p className="muted-text">
          {category.has_own_image
            ? t("Uploaded by an admin")
            : t("Made by Quasario")}
        </p>
      </div>
      <div className="lookup-actions">
        <ImagePickerButton
          label={sending ? t("Sending...") : t("Change")}
          disabled={sending}
          onPick={(file) => run(() => onUpload(file))}
        />
        {category.has_own_image && (
          <button
            className="btn btn-outline"
            type="button"
            disabled={sending}
            onClick={() => run(onReset)}
          >
            {t("Use the made one")}
          </button>
        )}
      </div>
    </div>
  );
}

// "1 profile" / "3 profiles"
function count(number, word) {
  // word = "profile", "event" or "job title"; Arabic has its own word for one and for many.
  return number === 1 ? t("1 " + word) : t("{0} " + word + "s", [number]);
}

// Phase 27: a name in one form for the search (no Arabic marks, أ إ آ = ا, small letters).
function plainName(text) {
  return text
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
}

// Phase 27: about 40 fields and 400 titles: the fields tab shows only what matches the search.
// A field whose name matches keeps all its titles; else only its matching titles are shown.
function filterFields(categories, words) {
  const wanted = plainName(words);
  // The shown name, the Arabic one or the English one.
  const matches = (item) =>
    [item.name, item.name_ar, item.name_en].some(
      (text) => typeof text === "string" && plainName(text).includes(wanted),
    );
  // title_count = all the titles of the field (the note and the delete rule use it, not the shown ones).
  return categories
    .map((category) => ({
      ...category,
      title_count: category.job_titles.length,
      job_titles:
        wanted === "" || matches(category)
          ? category.job_titles
          : category.job_titles.filter(matches),
    }))
    .filter(
      (category) =>
        wanted === "" || matches(category) || category.job_titles.length > 0,
    );
}

// The error codes to show under the two text boxes: the code of the field (alreadyUsed ...)
// or, for the Arabic box, the code of the request.
function errorCodesOf(error) {
  const { code, fields } = readApiError(error);
  const english = fields.name_en ?? "";
  return { name: fields.name ?? (english ? "" : code), nameEn: english };
}

// A small form: the Arabic name, the English name (may be empty) + "Add".
// onAdd(name, nameEn) talks to Laravel (it may fail).
function AddForm({ id, label, placeholder, maxLength, onAdd }) {
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [errors, setErrors] = useState({ name: "", nameEn: "" });
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (name.trim() === "") {
      setErrors({ name: "requiredField", nameEn: "" });
      return;
    }
    setBusy(true);
    try {
      await onAdd(name.trim(), nameEn.trim());
      setName(""); // ready for the next one
      setNameEn("");
    } catch (apiError) {
      setErrors(errorCodesOf(apiError));
    }
    setBusy(false);
  }

  return (
    <form className="lookup-add" onSubmit={handleSubmit} noValidate>
      <TextInput
        id={id}
        label={label}
        placeholder={placeholder}
        maxLength={maxLength}
        dir="rtl"
        value={name}
        onChange={(value) => {
          setName(value);
          setErrors({ name: "", nameEn: errors.nameEn });
        }}
        error={errors.name}
      />
      <TextInput
        id={`${id}_en`}
        label={t("English name")}
        placeholder={t("e.g. Electrician")}
        maxLength={maxLength}
        dir="ltr"
        value={nameEn}
        onChange={(value) => {
          setNameEn(value);
          setErrors({ name: errors.name, nameEn: "" });
        }}
        error={errors.nameEn}
      />
      <button
        className="btn btn-primary btn-small"
        type="submit"
        disabled={busy}
      >
        <FaPlus aria-hidden="true" /> {busy ? t("Adding...") : t("Add")}
      </button>
    </form>
  );
}

// One line of a list: the name, "how many use it", and the buttons Rename / Delete.
// Rename turns the line into a text box with Save / Cancel.
// usedBy = "" when nothing uses it (then Delete is allowed).
// Phase 28: name = the name shown (the language of the page); nameAr / nameEn = the two saved names.
function LookupRow({
  id,
  name,
  nameAr,
  nameEn,
  note,
  usedBy,
  maxLength,
  onRename,
  onDelete,
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(nameAr ?? name);
  const [valueEn, setValueEn] = useState(nameEn ?? "");
  const [errors, setErrors] = useState({ name: "", nameEn: "" });
  const [busy, setBusy] = useState(false);

  function startEditing() {
    setValue(nameAr ?? name);
    setValueEn(nameEn ?? "");
    setErrors({ name: "", nameEn: "" });
    setEditing(true);
  }

  async function handleSave(event) {
    event.preventDefault();
    if (value.trim() === "") {
      setErrors({ name: "requiredField", nameEn: "" });
      return;
    }
    setBusy(true);
    try {
      await onRename(value.trim(), valueEn.trim());
      setEditing(false);
    } catch (apiError) {
      setErrors(errorCodesOf(apiError));
    }
    setBusy(false);
  }

  if (editing) {
    return (
      <form
        className="lookup-row lookup-row-editing"
        onSubmit={handleSave}
        noValidate
      >
        <TextInput
          id={id}
          label={t("New name")}
          maxLength={maxLength}
          autoFocus
          dir="rtl"
          value={value}
          onChange={(text) => {
            setValue(text);
            setErrors({ name: "", nameEn: errors.nameEn });
          }}
          error={errors.name}
        />
        <TextInput
          id={`${id}_en`}
          label={t("English name")}
          maxLength={maxLength}
          dir="ltr"
          value={valueEn}
          onChange={(text) => {
            setValueEn(text);
            setErrors({ name: errors.name, nameEn: "" });
          }}
          error={errors.nameEn}
        />
        <div className="lookup-actions">
          <button
            className="icon-button"
            type="submit"
            disabled={busy}
            aria-label={t("Save")}
            title={t("Save")}
          >
            <FaCheck />
          </button>
          <button
            className="icon-button"
            type="button"
            onClick={() => setEditing(false)}
            disabled={busy}
            aria-label={t("Cancel")}
            title={t("Cancel")}
          >
            <FaXmark />
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="lookup-row">
      <div className="lookup-text">
        <p className="lookup-name" dir="auto">
          {name}
        </p>
        <p className="muted-text lookup-note">{note}</p>
      </div>
      <div className="lookup-actions">
        <button
          className="icon-button"
          type="button"
          onClick={startEditing}
          aria-label={t("Rename {0}", [name])}
          title={t("Rename")}
        >
          <FaPen />
        </button>
        {/* Something in use cannot be deleted: the button stays, but it says why. */}
        <button
          className="icon-button icon-button-danger"
          type="button"
          onClick={onDelete}
          disabled={usedBy !== ""}
          aria-label={t("Delete {0}", [name])}
          title={
            usedBy !== "" ? t("Cannot delete: {0}", [usedBy]) : t("Delete")
          }
        >
          <FaTrash />
        </button>
      </div>
    </div>
  );
}

// Browsing the titles of ONE job field: its own search, 30 titles at a time, the picture and
// the add form folded away until they are needed.
const TITLES_PAGE = 30;

function FieldDetail({ category, change, changePicture, setAsk }) {
  const [words, setWords] = useState("");
  const [limit, setLimit] = useState(TITLES_PAGE);
  const wanted = plainName(words);
  const titles = category.job_titles.filter(
    (item) =>
      wanted === "" ||
      [item.name, item.name_ar, item.name_en].some(
        (text) => typeof text === "string" && plainName(text).includes(wanted),
      ),
  );
  const shown = titles.slice(0, limit);

  return (
    <section className="panel lookup-field lk-detail">
      <LookupRow
        id={`field_${category.id}`}
        name={category.name}
        nameAr={category.name_ar}
        nameEn={category.name_en}
        note={count(category.title_count, "job title")}
        usedBy={category.title_count > 0 ? t("delete its job titles first") : ""}
        maxLength={150}
        onRename={(name, nameEn) =>
          change(() => renameJobCategory(category.id, name, nameEn), t("Saved."))
        }
        onDelete={() =>
          setAsk({
            title: t('Delete "{0}"?', [category.name]),
            text: t("This job field has no titles, so nothing else changes."),
            run: () => deleteJobCategory(category.id),
          })
        }
      />

      <details className="lk-fold">
        <summary>{t("Default card picture")}</summary>
        <CategoryPicture
          category={category}
          onUpload={(file) =>
            changePicture(
              () => uploadJobCategoryImage(category.id, file),
              t("The picture was changed."),
            )
          }
          onReset={() =>
            changePicture(
              () => resetJobCategoryImage(category.id),
              t("The made picture is back."),
            )
          }
        />
      </details>

      <details className="lk-fold">
        <summary>
          <FaPlus aria-hidden="true" /> {t("New job title in {0}", [category.name])}
        </summary>
        <AddForm
          id={`new_title_${category.id}`}
          label={t("New job title in {0}", [category.name])}
          placeholder={t("Electrician")}
          maxLength={100}
          onAdd={(name, nameEn) =>
            change(
              () => addJobTitle(category.id, name, nameEn),
              t('"{0}" was added.', [name]),
            )
          }
        />
      </details>

      {category.job_titles.length > 8 && (
        <TextInput
          id={`title_search_${category.id}`}
          type="search"
          label={t("Search the titles of this field")}
          placeholder={t("Electrician")}
          maxLength={100}
          value={words}
          onChange={(value) => {
            setWords(value);
            setLimit(TITLES_PAGE);
          }}
        />
      )}

      <p className="muted-text lk-count">
        {t("Showing {0} of {1}", [shown.length, titles.length])}
      </p>
      {titles.length === 0 && (
        <p className="muted-text">{t("No job title matches this search.")}</p>
      )}
      <div className="lookup-list lookup-titles">
        {shown.map((title) => (
          <LookupRow
            key={title.id}
            id={`title_${title.id}`}
            name={title.name}
            nameAr={title.name_ar}
            nameEn={title.name_en}
            note={count(title.profiles_count, "profile")}
            usedBy={title.profiles_count > 0 ? t("profiles use it") : ""}
            maxLength={100}
            onRename={(name, nameEn) =>
              change(() => renameJobTitle(title.id, name, nameEn), t("Saved."))
            }
            onDelete={() =>
              setAsk({
                title: t('Delete "{0}"?', [title.name]),
                text: t("People will not see this job title in the lists any more."),
                run: () => deleteJobTitle(title.id),
              })
            }
          />
        ))}
      </div>
      {titles.length > shown.length && (
        <button
          type="button"
          className="btn btn-outline lk-more"
          onClick={() => setLimit((now) => now + TITLES_PAGE)}
        >
          {t("Show more")} ({titles.length - shown.length})
        </button>
      )}
    </section>
  );
}

// "Lists" page of the admin (phase 10): the cities, and the job fields with their titles.
// Every change asks Laravel, then loads the lists again (always the real numbers).
export function AdminLookupsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const wantedTab = searchParams.get("tab");
  const tab = ["fields", "areas"].includes(wantedTab) ? wantedTab : "cities";
  // The areas tab: the city whose areas are shown (from the address: ?tab=areas&city=2).
  const areaCityId = searchParams.get("city") ?? "";

  const [lists, setLists] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [ask, setAsk] = useState(null); // { title, text, run } = the open "Are you sure?" window
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [fieldWords, setFieldWords] = useState(""); // the search of the fields tab

  async function reload() {
    try {
      setLists(await getAdminLookups());
      setLoadError("");
    } catch (error) {
      setLoadError(messageFor(readApiError(error).code));
    }
  }

  useEffect(() => {
    getAdminLookups()
      .then(setLists)
      .catch((error) => setLoadError(messageFor(readApiError(error).code)));
  }, []);

  // Add / rename: send, then reload. An error goes back to the text box (it throws).
  async function change(send, doneText) {
    setNotice("");
    setActionError("");
    await send();
    await loadEnglishNames(); // phase 28: the English names of the whole site
    await reload();
    setNotice(doneText);
  }

  // Phase 17: a picture of a job field. An error shows at the top of the page.
  async function changePicture(send, doneText) {
    try {
      await change(send, doneText);
    } catch (error) {
      setActionError(messageFor(readApiError(error).code));
    }
  }

  // Delete: after "Are you sure?".
  async function confirmDelete() {
    setBusy(true);
    setNotice("");
    setActionError("");
    try {
      await ask.run();
      await reload();
      setNotice(t("Deleted."));
    } catch (error) {
      // inUse / hasJobTitles: someone started to use it a second ago.
      setActionError(messageFor(readApiError(error).code));
      await reload();
    }
    setBusy(false);
    setAsk(null);
  }

  // Job fields: a list of the fields on one side (search, counts), the chosen field on the other.
  function renderFields() {
    const fields = filterFields(lists.job_categories, fieldWords);
    const chosenId = searchParams.get("field");
    const chosen =
      fields.find((item) => String(item.id) === chosenId) ??
      (fieldWords.trim() !== "" ? fields[0] : null);
    const total = lists.job_categories.reduce((sum, item) => sum + item.job_titles.length, 0);

    function choose(id) {
      setSearchParams({ tab: "fields", field: String(id) });
    }

    return (
      <div className="lk-browse">
        <aside className="panel lk-list">
          <TextInput
            id="field_search"
            type="search"
            label={t("Search the fields and titles")}
            placeholder={t("Electrician")}
            maxLength={100}
            value={fieldWords}
            onChange={setFieldWords}
          />
          <p className="muted-text lk-count">
            {t("{0} job fields · {1} job titles", [lists.job_categories.length, total])}
          </p>
          {fields.length === 0 && (
            <p className="alert">{t("No job field or title matches this search.")}</p>
          )}
          <ul className="lk-fields">
            {fields.map((item) => {
              const isOn = chosen?.id === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={isOn ? "lk-field is-on" : "lk-field"}
                    aria-current={isOn ? "true" : undefined}
                    onClick={() => choose(item.id)}
                  >
                    <span className="lk-field-name" dir="auto">
                      {item.name}
                    </span>
                    <span className="lk-field-count">
                      {fieldWords.trim() !== "" && item.job_titles.length !== item.title_count
                        ? `${item.job_titles.length}/${item.title_count}`
                        : item.title_count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <details className="lk-fold">
            <summary>
              <FaPlus aria-hidden="true" /> {t("New job field")}
            </summary>
            <AddForm
              id="new_field"
              label={t("New job field")}
              placeholder={t("Health")}
              maxLength={150}
              onAdd={(name, nameEn) =>
                change(() => addJobCategory(name, nameEn), t('"{0}" was added.', [name]))
              }
            />
          </details>
        </aside>

        <div className="lk-pane">
          {chosen ? (
            <FieldDetail
              key={chosen.id}
              category={chosen}
              change={change}
              changePicture={changePicture}
              setAsk={setAsk}
            />
          ) : (
            <p className="muted-text lk-hint">{t("Choose a job field to see and edit its job titles.")}</p>
          )}
        </div>
      </div>
    );
  }

  // The areas of one city: choose the city, then add, rename or delete its areas.
  function renderAreas() {
    const city = lists.cities.find((item) => String(item.id) === areaCityId);
    const areas = city?.areas ?? [];
    return (
      <section className="panel lookup-areas">
        <SelectInput
          id="area_city"
          label={t("City")}
          placeholder={t("Choose a city")}
          options={lists.cities}
          value={city ? areaCityId : ""}
          onChange={(value) =>
            setSearchParams(value ? { tab: "areas", city: value } : { tab: "areas" })
          }
        />
        {!city && (
          <p className="muted-text">{t("Choose a city to see its areas.")}</p>
        )}
        {city && (
          <div className="lookup-list">
            {areas.length === 0 && (
              <p className="muted-text">{t("This city has no areas yet.")}</p>
            )}
            {areas.map((area) => (
              <LookupRow
                key={area.id}
                id={`area_${area.id}`}
                name={area.name}
                nameAr={area.name_ar}
                nameEn={area.name_en}
                note={count(area.profiles_count, "profile")}
                usedBy={area.profiles_count > 0 ? t("profiles use it") : ""}
                maxLength={100}
                onRename={(name, nameEn) =>
                  change(() => renameArea(area.id, name, nameEn), t("Saved."))
                }
                onDelete={() =>
                  setAsk({
                    title: t('Delete "{0}"?', [area.name]),
                    text: t(
                      "People will not see this area in the lists any more.",
                    ),
                    run: () => deleteArea(area.id),
                  })
                }
              />
            ))}
            <AddForm
              key={city.id}
              id={`new_area_${city.id}`}
              label={t("New area in {0}", [city.name])}
              placeholder={t("Mazzeh")}
              maxLength={100}
              onAdd={(name, nameEn) =>
                change(
                  () => addArea(city.id, name, nameEn),
                  t('"{0}" was added.', [name]),
                )
              }
            />
          </div>
        )}
      </section>
    );
  }

  if (!lists && !loadError) return <LoadingScreen />;

  return (
    <div className="app-page admin-page">
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/admin")}
          aria-label={t("Back to the dashboard")}
        >
          ←
        </button>
        <h1>{t("Lists")}</h1>
        <span className="back-button" aria-hidden="true" />
      </header>

      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "cities"}
          className={tab === "cities" ? "tab tab-active" : "tab"}
          onClick={() => setSearchParams({})}
        >
          <FaCity aria-hidden="true" /> {t("Cities")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "fields"}
          className={tab === "fields" ? "tab tab-active" : "tab"}
          onClick={() => setSearchParams({ tab: "fields" })}
        >
          <FaBriefcase aria-hidden="true" /> {t("Job fields")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "areas"}
          className={tab === "areas" ? "tab tab-active" : "tab"}
          onClick={() =>
            setSearchParams(
              areaCityId ? { tab: "areas", city: areaCityId } : { tab: "areas" },
            )
          }
        >
          <FaMapLocationDot aria-hidden="true" /> {t("Areas")}
        </button>
      </div>

      {loadError && <p className="alert alert-error">{loadError}</p>}
      {notice && <p className="alert alert-success">{notice}</p>}
      {actionError && <p className="alert alert-error">{actionError}</p>}

      {lists && tab === "cities" && (
        <section className="panel">
          <AddForm
            id="new_city"
            label={t("New city")}
            placeholder={t("Tartus")}
            maxLength={100}
            onAdd={(name, nameEn) =>
              change(() => addCity(name, nameEn), t('"{0}" was added.', [name]))
            }
          />
          <div className="lookup-list">
            {lists.cities.map((city) => {
              const used = city.profiles_count + city.events_count > 0;
              return (
                <LookupRow
                  key={city.id}
                  id={`city_${city.id}`}
                  name={city.name}
                  nameAr={city.name_ar}
                  nameEn={city.name_en}
                  note={`${count(city.profiles_count, "profile")} · ${count(city.events_count, "event")}`}
                  usedBy={used ? t("profiles or events use it") : ""}
                  maxLength={100}
                  onRename={(name, nameEn) =>
                    change(() => renameCity(city.id, name, nameEn), t("Saved."))
                  }
                  onDelete={() =>
                    setAsk({
                      title: t('Delete "{0}"?', [city.name]),
                      text: t(
                        "People will not see this city in the lists any more.",
                      ),
                      run: () => deleteCity(city.id),
                    })
                  }
                />
              );
            })}
          </div>
        </section>
      )}

      {lists && tab === "areas" && renderAreas()}

      {lists && tab === "fields" && renderFields()}

      {ask && (
        <ConfirmDialog
          title={ask.title}
          text={ask.text}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={busy}
          onCancel={() => setAsk(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
