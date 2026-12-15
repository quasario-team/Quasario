import { useState } from "react";
import { readApiError } from "../../api/client";
import { clearBlockBackground, setBlockBackground, updateBlock } from "../../api/pages";
import { ImagePickerButton } from "../ui/ImagePickerButton";
import { t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";

const WIDTHS = [["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"], ["full", "Full width"]];
const BACKGROUNDS = [["none", "None"], ["surface", "Card"], ["accent", "Main colour"], ["custom", "Colour"], ["gradient", "Gradient"], ["image", "Picture"]];
const ANIMS = [["none", "None"], ["fade", "Fade"], ["rise", "Rise"], ["zoom", "Zoom"], ["slide", "Slide"]];
const PADDINGS = [["none", "None"], ["s", "Small"], ["m", "Medium"], ["l", "Large"]];
const ALIGNS = [["start", "Start"], ["center", "Center"], ["end", "End"]];

function Row({ label, options, value, onChange, disabled }) {
  return (
    <div className="bl-row">
      <span className="bl-row-label">{label}</span>
      <div className="te-chips">
        {options.map(([key, name]) => (
          <button
            key={key}
            type="button"
            className={key === value ? "te-chip is-on" : "te-chip"}
            aria-pressed={key === value}
            disabled={disabled}
            onClick={() => onChange(key)}
          >
            {t(name)}
          </button>
        ))}
      </div>
    </div>
  );
}

// "Section settings" of one block: each change is saved at once.
export function BlockLookEditor({ pageId, block, onSaved, onError }) {
  const look = block.look ?? {};
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setBusy(true);
    try {
      onSaved(await action());
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
  }

  async function save(values) {
    setBusy(true);
    try {
      onSaved(await updateBlock(pageId, block.id, { look: { ...look, ...values } }));
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
  }

  return (
    <div className="bl-editor">
      <Row label={t("Width")} options={WIDTHS} value={look.width ?? "normal"} onChange={(width) => save({ width })} disabled={busy} />
      <Row label={t("Background")} options={BACKGROUNDS} value={look.bg ?? "none"} onChange={(bg) => save({ bg })} disabled={busy} />
      {look.bg === "custom" && (
        <label className="te-color bl-color">
          <input
            type="color"
            defaultValue={look.color ?? "#1D2F6F"}
            onBlur={(event) => save({ color: event.target.value.toUpperCase() })}
          />
          <span>{t("Section colour")}</span>
        </label>
      )}
      {look.bg === "gradient" && (
        <div className="bl-grad">
          {(look.colors?.length >= 2 ? look.colors : ["#1D2F6F", "#8390FA"]).map((color, index, list) => (
            <input
              key={index}
              type="color"
              className="fc-color"
              defaultValue={color}
              aria-label={t("Colour")}
              onBlur={(event) =>
                save({ colors: list.map((one, at) => (at === index ? event.target.value.toUpperCase() : one)) })
              }
            />
          ))}
          <label className="fc-range">
            <span>{t("Angle")}</span>
            <input type="range" min="0" max="360" defaultValue={look.angle ?? 135} onPointerUp={(event) => save({ angle: Number(event.target.value) })} onKeyUp={(event) => save({ angle: Number(event.target.value) })} />
          </label>
        </div>
      )}
      {look.bg === "image" && (
        <div className="bl-grad">
          <ImagePickerButton
            label={busy ? t("Uploading...") : block.bg_image ? t("Change picture") : t("Choose from my device")}
            disabled={busy}
            onPick={(file) => run(() => setBlockBackground(pageId, block.id, file))}
          />
          {block.bg_image && (
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => run(() => clearBlockBackground(pageId, block.id))}>
              {t("Remove picture")}
            </button>
          )}
          <label className="fc-range">
            <span>{t("Darken")}</span>
            <input type="range" min="0" max="80" defaultValue={look.dim ?? 30} onPointerUp={(event) => save({ dim: Number(event.target.value) })} onKeyUp={(event) => save({ dim: Number(event.target.value) })} />
          </label>
        </div>
      )}
      <Row label={t("Inner space")} options={PADDINGS} value={look.pad ?? "none"} onChange={(pad) => save({ pad })} disabled={busy} />
      <Row label={t("Alignment")} options={ALIGNS} value={look.align ?? "start"} onChange={(align) => save({ align })} disabled={busy} />
      <Row label={t("When it appears")} options={ANIMS} value={look.anim ?? "none"} onChange={(anim) => save({ anim })} disabled={busy} />
      <div className="bl-toggles">
        <label className="bl-toggle">
          <input type="checkbox" checked={Boolean(look.join)} disabled={busy} onChange={(event) => save({ join: event.target.checked })} />
          {t("Stick to the section above")}
        </label>
        <label className="bl-toggle">
          <input type="checkbox" checked={Boolean(look.hidden)} disabled={busy} onChange={(event) => save({ hidden: event.target.checked })} />
          {t("Hide from visitors for now")}
        </label>
        <label className="bl-toggle">
          <input
            type="checkbox"
            checked={Boolean(look.mobile_hidden)}
            disabled={busy}
            onChange={(event) => save({ mobile_hidden: event.target.checked })}
          />
          {t("Hide on phones")}
        </label>
      </div>
    </div>
  );
}
