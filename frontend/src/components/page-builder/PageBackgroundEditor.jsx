import { createElement, useState } from "react";
import { readApiError } from "../../api/client";
import { setPageBackground, updatePage } from "../../api/pages";
import { t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";
import { PageBackdrop } from "./PageBackdrop";

// "Design > Background": the background of the whole page: nothing, a colour, a gradient,
// or a picture / moving file from the owner's device. Each change shows at once behind the page.

const MAX_BYTES = 5 * 1024 * 1024;
const FILE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"];
const KINDS = [
  ["none", "None"],
  ["color", "Colour"],
  ["gradient", "Gradient"],
  ["file", "Picture"],
];
const SWATCHES = ["#0E1838", "#1D2F6F", "#F3F4FE", "#FFFFFF", "#111111", "#FAC748", "#8390FA", "#BE185D", "#0369A1", "#15803D"];
const GRADIENTS = [
  ["#1D2F6F", "#8390FA"],
  ["#0B1330", "#5458E8"],
  ["#FAC748", "#F97316"],
  ["#0369A1", "#22D3EE"],
  ["#BE185D", "#FB923C"],
  ["#111111", "#4B5563"],
];

function kindOf(page) {
  const kind = page.background?.kind ?? "none";
  return kind === "image" || kind === "media" ? "file" : kind;
}

export function PageBackgroundEditor({ page, onPage, onError }) {
  const style = page.background?.style ?? {};
  const [kind, setKind] = useState(() => kindOf(page));
  const [color, setColor] = useState(style.color ?? "#1D2F6F");
  const [colors, setColors] = useState(style.colors ?? ["#1D2F6F", "#8390FA"]);
  const [angle, setAngle] = useState(style.angle ?? 135);
  const [dim, setDim] = useState(style.dim ?? 30);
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

  function apply(values) {
    const next = { kind, color, colors, angle, dim, ...values };
    if (next.kind === "none") return run(() => updatePage(page.id, { bg_kind: "none", bg_style: null }));
    if (next.kind === "color") return run(() => updatePage(page.id, { bg_kind: "color", bg_style: { color: next.color, dim: 0 } }));
    if (next.kind === "gradient") {
      return run(() => updatePage(page.id, { bg_kind: "gradient", bg_style: { colors: next.colors, angle: next.angle, dim: 0 } }));
    }
    return run(() => updatePage(page.id, { bg_style: { dim: next.dim } }));
  }

  function choose(next) {
    setKind(next);
    if (next !== "file") apply({ kind: next });
  }

  function pickFile(file) {
    if (!FILE_TYPES.includes(file.type)) return onError(messageFor("notABackground"));
    if (file.size > MAX_BYTES) return onError(messageFor("fileTooBig5"));
    run(() => setPageBackground(page.id, file, dim));
  }

  const preview = {
    kind: kind === "file" ? page.background?.kind : kind,
    url: kind === "file" ? page.background?.url : null,
    style: { color, colors, angle, dim: kind === "file" ? dim : 0 },
  };

  return (
    <section className="panel te-panel pbg">
      <h2>{t("Page background")}</h2>
      <p className="field-hint">{t("The background behind the whole page.")}</p>

      <div className="te-chips" role="group" aria-label={t("Page background")}>
        {KINDS.map(([key, name]) => (
          <button
            key={key}
            type="button"
            className={kind === key ? "te-chip is-on" : "te-chip"}
            aria-pressed={kind === key}
            disabled={busy}
            onClick={() => kind !== key && choose(key)}
          >
            {t(name)}
          </button>
        ))}
      </div>

      {kind === "color" && (
        <div className="pbg-box">
          <div className="pbg-swatches">
            {SWATCHES.map((value) => (
              <button
                key={value}
                type="button"
                className={value === color ? "pbg-swatch is-on" : "pbg-swatch"}
                style={{ background: value }}
                aria-label={value}
                disabled={busy}
                onClick={() => {
                  setColor(value);
                  apply({ color: value });
                }}
              />
            ))}
          </div>
          <label className="te-color">
            <input
              type="color"
              value={color}
              disabled={busy}
              onChange={(event) => setColor(event.target.value.toUpperCase())}
              onBlur={(event) => apply({ color: event.target.value.toUpperCase() })}
            />
            <span>{t("Any colour")}</span>
          </label>
        </div>
      )}

      {kind === "gradient" && (
        <div className="pbg-box">
          <div className="pbg-swatches">
            {GRADIENTS.map((pair) => (
              <button
                key={pair.join()}
                type="button"
                className="pbg-swatch pbg-swatch-wide"
                style={{ background: `linear-gradient(135deg, ${pair.join(", ")})` }}
                aria-label={pair.join(" → ")}
                disabled={busy}
                onClick={() => {
                  setColors(pair);
                  apply({ colors: pair });
                }}
              />
            ))}
          </div>
          <div className="te-colors">
            {colors.map((value, index) => (
              <input
                key={index}
                type="color"
                className="fc-color"
                value={value}
                disabled={busy}
                aria-label={`${t("Colour")} ${index + 1}`}
                onChange={(event) => setColors((now) => now.map((one, at) => (at === index ? event.target.value.toUpperCase() : one)))}
                onBlur={() => apply({})}
              />
            ))}
            {colors.length < 4 && (
              <button type="button" className="te-chip" onClick={() => setColors((now) => [...now, now[now.length - 1]])}>
                +
              </button>
            )}
            {colors.length > 2 && (
              <button type="button" className="te-chip" onClick={() => setColors((now) => now.slice(0, -1))}>
                −
              </button>
            )}
          </div>
          <label className="te-range">
            <span className="label">
              {t("Angle")} <b>{angle}°</b>
            </span>
            <input
              type="range"
              min="0"
              max="360"
              step="5"
              value={angle}
              disabled={busy}
              onChange={(event) => setAngle(Number(event.target.value))}
              onPointerUp={() => apply({})}
              onKeyUp={() => apply({})}
            />
          </label>
        </div>
      )}

      {kind === "file" && (
        <div className="pbg-box">
          <label className={busy ? "btn btn-outline is-disabled" : "btn btn-outline"}>
            {busy ? t("Uploading...") : page.background?.url ? t("Change the picture") : t("Choose from my device")}
            {createElement("input", {
              type: "file",
              accept: FILE_TYPES.join(","),
              hidden: true,
              disabled: busy,
              onChange: (event) => {
                const file = event.target.files[0];
                event.target.value = "";
                if (file) pickFile(file);
              },
            })}
          </label>
          <p className="field-hint">{t("JPG, PNG, WebP, GIF, MP4 or WebM, up to 5 MB. A short MP4 loop is the lightest moving background.")}</p>
          {page.background?.url && (
            <label className="te-range">
              <span className="label">
                {t("Darken the background")} <b>{dim}%</b>
              </span>
              <input
                type="range"
                min="0"
                max="80"
                step="5"
                value={dim}
                disabled={busy}
                onChange={(event) => setDim(Number(event.target.value))}
                onPointerUp={() => apply({})}
                onKeyUp={() => apply({})}
              />
            </label>
          )}
        </div>
      )}

      {kind !== "none" && (kind !== "file" || page.background?.url) && (
        <div className="pl-preview pbg-preview">
          <PageBackdrop background={preview} inline />
        </div>
      )}
    </section>
  );
}
