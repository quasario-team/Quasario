import { useState } from "react";
import { FaBold, FaItalic, FaUnderline } from "react-icons/fa6";
import { t } from "../../i18n/i18n";
import {
  DEFAULT_TEXT_STYLE,
  GRADIENT_KINDS,
  REVEAL_EFFECTS,
  REVEAL_KINDS,
  REVEAL_MODES,
  TEXT_ALIGNS,
  TEXT_FONTS,
  fullStyle,
} from "../../lib/textStyle";
import { StyledText } from "./StyledText";

// Phase 27: the look of a text block: a ready-made look to start from, then change
// the colours, the gradient, the font, the size, bold / italic / underline and the side.

function Row({ label, children }) {
  return (
    <div className="field">
      <span className="label">{label}</span>
      {children}
    </div>
  );
}

function Chips({ label, options, value, onChange }) {
  return (
    <Row label={label}>
      <div className="pe-chips" role="group" aria-label={label}>
        {options.map(([key, name]) => (
          <button
            key={key}
            type="button"
            className={value === key ? "pe-chip is-on" : "pe-chip"}
            aria-pressed={value === key}
            onClick={() => onChange(key)}
          >
            {t(name)}
          </button>
        ))}
      </div>
    </Row>
  );
}

export function TextStyleEditor({ initial, sample, layout, saving, onSave }) {
  const [style, setStyle] = useState(() => fullStyle(initial));
  const [dirty, setDirty] = useState(false);

  function change(changes) {
    setStyle((now) => ({ ...now, ...changes, preset: "custom" }));
    setDirty(true);
  }

  function setColor(index, value) {
    change({ colors: style.colors.map((color, i) => (i === index ? value : color)) });
  }

  const tag = layout === "heading" ? "h2" : layout === "quote" ? "blockquote" : "p";
  const base = layout === "heading" ? "pb-heading" : layout === "quote" ? "pb-quote" : "pb-text";

  return (
    <div className="ts">
      <div className="ts-preview">
        <StyledText as={tag} className={base} body={sample || t("Write your text here.")} style={style} />
      </div>

      <Row label={t("Gradient")}>
        <label className="ts-switch">
          <input type="checkbox" checked={style.gradient} onChange={(e) => change({ gradient: e.target.checked })} />
          <span>{style.gradient ? t("On") : t("Off")}</span>
        </label>
      </Row>

      {style.gradient ? (
        <>
          <Row label={t("Gradient colours")}>
            <div className="ts-colors">
              {style.colors.map((color, index) => (
                <input
                  key={index}
                  type="color"
                  value={color}
                  aria-label={`${t("Colour")} ${index + 1}`}
                  onChange={(e) => setColor(index, e.target.value)}
                />
              ))}
              {style.colors.length < 5 && (
                <button
                  type="button"
                  className="ts-small"
                  onClick={() => change({ colors: [...style.colors, style.colors[style.colors.length - 1]] })}
                >
                  +
                </button>
              )}
              {style.colors.length > 2 && (
                <button type="button" className="ts-small" onClick={() => change({ colors: style.colors.slice(0, -1) })}>
                  −
                </button>
              )}
            </div>
          </Row>
          <Chips label={t("Gradient type")} options={GRADIENT_KINDS} value={style.variant} onChange={(variant) => change({ variant })} />
          <Row label={`${t("Speed")}: ${style.speed}`}>
            <input
              className="ts-range"
              type="range"
              min="2"
              max="20"
              step="1"
              value={style.speed}
              onChange={(e) => change({ speed: Number(e.target.value) })}
            />
          </Row>
          <Row label={`${t("Angle")}: ${style.angle}°`}>
            <input
              className="ts-range"
              type="range"
              min="0"
              max="360"
              step="5"
              value={style.angle}
              onChange={(e) => change({ angle: Number(e.target.value) })}
            />
          </Row>
          <Row label={`${t("Glow")}: ${Math.round(style.glow * 100)}%`}>
            <input
              className="ts-range"
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={style.glow}
              onChange={(e) => change({ glow: Number(e.target.value) })}
            />
          </Row>
        </>
      ) : (
        <Row label={t("Text colour")}>
          <div className="ts-colors">
            <input
              type="color"
              value={style.color ?? "#f2f2f2"}
              aria-label={t("Text colour")}
              onChange={(e) => change({ color: e.target.value })}
            />
            {style.color && (
              <button type="button" className="ts-small" onClick={() => change({ color: null })}>
                {t("Default")}
              </button>
            )}
          </div>
        </Row>
      )}

      <Row label={t("Font")}>
        <select className="ts-select" value={style.font} onChange={(e) => change({ font: e.target.value })}>
          {[null, "Latin", "Arabic"].map((group) => (
            <optgroup key={group || "basic"} label={group ? t(group) : t("Basic")}>
              {TEXT_FONTS.filter((f) => (f[3] || null) === group).map(([key, name]) => (
                <option key={key} value={key}>
                  {t(name)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Row>

      <Row label={`${t("Size")}: ${style.size ? `${style.size}px` : t("Default")}`}>
        <div className="ts-colors">
          <input
            className="ts-range"
            type="range"
            min="12"
            max="72"
            step="1"
            value={style.size ?? (layout === "heading" ? 28 : 18)}
            onChange={(e) => change({ size: Number(e.target.value) })}
          />
          {style.size && (
            <button type="button" className="ts-small" onClick={() => change({ size: null })}>
              {t("Default")}
            </button>
          )}
        </div>
      </Row>

      <Row label={t("Emphasis")}>
        <div className="pe-chips" role="group" aria-label={t("Emphasis")}>
          <button type="button" className={style.bold ? "pe-chip is-on" : "pe-chip"} aria-pressed={style.bold} aria-label={t("Bold")} onClick={() => change({ bold: !style.bold })}>
            <FaBold aria-hidden="true" />
          </button>
          <button type="button" className={style.italic ? "pe-chip is-on" : "pe-chip"} aria-pressed={style.italic} aria-label={t("Italic")} onClick={() => change({ italic: !style.italic })}>
            <FaItalic aria-hidden="true" />
          </button>
          <button type="button" className={style.underline ? "pe-chip is-on" : "pe-chip"} aria-pressed={style.underline} aria-label={t("Underline")} onClick={() => change({ underline: !style.underline })}>
            <FaUnderline aria-hidden="true" />
          </button>
        </div>
      </Row>

      <Chips label={t("Appear on scroll")} options={REVEAL_KINDS} value={style.reveal} onChange={(reveal) => change({ reveal })} />
      {style.reveal !== "none" && (
        <>
          <Chips label={t("When")} options={REVEAL_MODES} value={style.reveal_mode} onChange={(reveal_mode) => change({ reveal_mode })} />
          <Chips label={t("Effect")} options={REVEAL_EFFECTS} value={style.reveal_effect} onChange={(reveal_effect) => change({ reveal_effect })} />
        </>
      )}

      <Chips label={t("Side")} options={TEXT_ALIGNS} value={style.align} onChange={(align) => change({ align })} />

      <div className="pe-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || !dirty}
          onClick={async () => {
            await onSave(style.preset === "plain" && !style.gradient && !style.color && style.font === "app" && !style.size && !style.bold && !style.italic && !style.underline && style.align === "start" && style.reveal === "none" ? null : style);
            setDirty(false);
          }}
        >
          {saving ? t("Saving...") : t("Save look")}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={saving}
          onClick={() => {
            setStyle({ ...DEFAULT_TEXT_STYLE });
            setDirty(true);
          }}
        >
          {t("Reset look")}
        </button>
      </div>
    </div>
  );
}
