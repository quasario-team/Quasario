import { useEffect, useState } from "react";
import { FaPen, FaRegFileLines, FaTrashCan } from "react-icons/fa6";
import { NavLink, useNavigate } from "react-router-dom";
import { readApiError } from "../../api/client";
import { createPage, deletePage, getMyPages } from "../../api/pages";
import { t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { TextInput } from "../ui/TextInput";

// Phase 27: "Pages" box of the Edit profile page: the list, a new page, delete.
// 30 pages for a verified profile, 10 for the others (the limit comes from Laravel).
export function PagesEditor({ profileId }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null); // { pages, limit } or null while loading
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    let current = true;
    getMyPages(profileId)
      .then((answer) => current && setData(answer))
      .catch((apiError) => {
        if (!current) return;
        setError(messageFor(readApiError(apiError).code));
        setData({ pages: [], limit: 10 });
      });
    return () => {
      current = false;
    };
  }, [profileId]);

  async function handleCreate(event) {
    event.preventDefault();
    if (!title.trim()) {
      setError(messageFor("requiredField"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const page = await createPage(profileId, title.trim());
      // Straight to the edit screen of the new page.
      navigate(`/my-pages/${page.id}`);
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await deletePage(toDelete.id);
      setData((current) => ({
        ...current,
        pages: current.pages.filter((page) => page.id !== toDelete.id),
      }));
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
    setToDelete(null);
  }

  const full = data && data.pages.length >= data.limit;

  return (
    <section className="panel">
      <h2>{t("Pages")}</h2>
      <p className="field-hint">
        {t(
          "A page can hold texts, pictures (products, services, gallery), full-width videos and a file box.",
        )}
      </p>
      {error && <p className="alert alert-error">{error}</p>}

      {data === null && <p className="muted-text">{t("Loading...")}</p>}

      {data && data.pages.length > 0 && (
        <ul className="pe-list">
          {data.pages.map((page) => (
            <li className="pe-row" key={page.id}>
              <FaRegFileLines className="pe-icon" aria-hidden="true" />
              <NavLink className="pe-title" to={`/pages/${page.id}`} dir="auto">
                {page.title}
              </NavLink>
              <NavLink
                className="btn btn-outline btn-small"
                to={`/my-pages/${page.id}`}
                aria-label={t("Edit page")}
              >
                <FaPen aria-hidden="true" /> {t("Edit")}
              </NavLink>
              <button
                type="button"
                className="icon-button pe-delete"
                onClick={() => setToDelete(page)}
                aria-label={t("Delete page")}
                title={t("Delete page")}
              >
                <FaTrashCan aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {data && (
        <form className="pe-new" onSubmit={handleCreate} noValidate>
          <TextInput
            id="new_page_title"
            label={t("New page")}
            placeholder={t("e.g. Our products")}
            maxLength={100}
            value={title}
            onChange={setTitle}
            disabled={full || busy}
          />
          <button className="btn btn-primary" type="submit" disabled={full || busy}>
            {t("Add page")}
          </button>
        </form>
      )}
      {data && (
        <p className="field-hint text-end">
          {t("{0} of {1} pages", [data.pages.length, data.limit])}
        </p>
      )}

      {toDelete && (
        <ConfirmDialog
          title={t("Delete this page?")}
          text={t("Its texts, pictures, videos and files will be deleted too.")}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={busy}
          onCancel={() => setToDelete(null)}
          onConfirm={handleDelete}
        />
      )}
    </section>
  );
}
