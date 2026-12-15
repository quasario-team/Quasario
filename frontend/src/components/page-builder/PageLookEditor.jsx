import { createElement, useState } from "react";
import { readApiError } from "../../api/client";
import { clearPageCover, clearPageThumb, setPageCover, setPageThumb } from "../../api/pages";
import { t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";

// Phase 27: the cover and the list picture of a page (the background is in Design: PageBackgroundEditor).

const MAX_BYTES = 5 * 1024 * 1024;
const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];
function Picker({ label, accept, disabled, onPick }) {
  return (
    <label className={disabled ? "btn btn-outline is-disabled" : "btn btn-outline"}>
      {label}
      {createElement("input", {
        type: "file",
        accept,
        hidden: true,
        disabled,
        onChange: (event) => {
          const file = event.target.files[0];
          event.target.value = "";
          if (file) onPick(file);
        },
      })}
    </label>
  );
}

export function PageLookEditor({ page, onPage, onError }) {
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setBusy(true);
    try {
      onPage(await action());
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
  }

  function pickCover(file) {
    if (!PICTURE_TYPES.includes(file.type)) return onError(messageFor("notAPicture"));
    if (file.size > MAX_BYTES) return onError(messageFor("fileTooBig5"));
    run(() => setPageCover(page.id, file));
  }

  function pickThumb(file) {
    if (!PICTURE_TYPES.includes(file.type)) return onError(messageFor("notAPicture"));
    if (file.size > MAX_BYTES) return onError(messageFor("fileTooBig5"));
    run(() => setPageThumb(page.id, file));
  }

  return (
    <section className="panel pl">
      <h2 className="pl-title">{t("Cover")}</h2>

      <div className="field">
        <span className="label">{t("Cover picture")}</span>
        {page.header ? (
          <div className="pl-cover">
            {createElement("img", { src: page.header, alt: "" })}
          </div>
        ) : (
          <p className="pe-hint">{t("No cover yet.")}</p>
        )}
        <div className="pe-actions">
          <Picker label={page.header ? t("Change cover") : t("Add a cover")} accept="image/jpeg,image/png,image/webp" disabled={busy} onPick={pickCover} />
          {page.header && (
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => run(() => clearPageCover(page.id))}>
              {t("Remove cover")}
            </button>
          )}
        </div>
      </div>

      <div className="field">
        <span className="label">{t("Picture of the page in the list")}</span>
        {page.thumb ? (
          <div className="pl-cover">{createElement("img", { src: page.thumb, alt: "" })}</div>
        ) : (
          <p className="pe-hint">{t("The first picture of the page is used.")}</p>
        )}
        <div className="pe-actions">
          <Picker label={page.thumb ? t("Change picture") : t("Choose a picture")} accept="image/jpeg,image/png,image/webp" disabled={busy} onPick={pickThumb} />
          {page.thumb && (
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => run(() => clearPageThumb(page.id))}>
              {t("Remove picture")}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
