import { useState } from "react";
import { readApiError } from "../../api/client";
import { updatePage } from "../../api/pages";
import { t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";
import { contrast, DEFAULT_THEME, fontFamilyOf, THEME_PRESETS } from "../../lib/pageTheme";
import { TEXT_FONTS } from "../../lib/textStyle";

const WIDTH_CHOICES = [["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"], ["full", "Full width"]];
const GAP_CHOICES = [["compact", "Compact"], ["normal", "Normal"], ["airy", "Airy"]];
const COLORS = [
  ["accent", "Main colour"],
  ["text", "Text"],
  ["muted", "Soft text"],
  ["surface", "Sections"],
];

function Choices({ label, options, value, onChange }) {
  return (
    <div className="te-field">
      <span className="label">{label}</span>
      <div className="te-chips" role="group" aria-label={label}>
        {options.map(([key, name]) => (
          <button
            key={key}
            type="button"
            className={key === value ? "te-chip is-on" : "te-chip"}
            aria-pressed={key === value}
            onClick={() => onChange(key)}
          >
            {t(name)}
          </button>
        ))}
      </div>
    </div>
  );
}

function FontSelect({ id, label, value, onChange }) {
  const groups = [null, "Latin", "Arabic"];
  return (
    <div className="te-field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="select" value={value ?? "app"} onChange={(event) => onChange(event.target.value)}>
        {groups.map((group) => (
          <optgroup key={group ?? "basic"} label={group ? t(group) : t("Basic")}>
            {TEXT_FONTS.filter((font) => (font[3] || null) === group).map(([key, name]) => (
              <option key={key} value={key}>
                {t(name)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

// "Page design": a ready theme, then every detail. Changes show at once in the live preview (onDraft);
// Save sends them to Laravel.
export function ThemeEditor({ page, onPage, onDraft, onError }) {
  const [theme, setTheme] = useState(() => ({ ...DEFAULT_THEME, ...(page.theme ?? {}) }));
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(Boolean(page.theme));
  const saved = JSON.stringify({ ...DEFAULT_THEME, ...(page.theme ?? {}) });
  const changed = JSON.stringify(theme) !== saved;

  function change(values) {
    const next = { ...theme, ...values };
    setTheme(next);
    onDraft(next);
  }

  function choosePreset(preset) {
    const values = { ...preset };
    delete values.name;
    change(values);
  }

  async function save(value) {
    setSaving(true);
    try {
      const answer = await updatePage(page.id, { theme: value });
      onPage(answer);
      onDraft(answer.theme);
      setTheme({ ...DEFAULT_THEME, ...(answer.theme ?? {}) });
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setSaving(false);
  }

  const weak = theme.text && theme.surface && contrast(theme.text, theme.surface) < 4.5;

  return (
    <section className="panel te-panel">
      <div className="te-head">
        <h2>{t("Page design")}</h2>
        <button type="button" className="btn btn-outline" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          {open ? t("Hide") : t("Customize")}
        </button>
      </div>
      <p className="field-hint">{t("Make your page look like a professional website: pick a theme, then change any detail.")}</p>

      {open && (
        <>
          <div className="te-presets" role="group" aria-label={t("Themes")}>
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.preset}
                type="button"
                className={theme.preset === preset.preset ? "te-preset is-on" : "te-preset"}
                aria-pressed={theme.preset === preset.preset}
                onClick={() => choosePreset(preset)}
              >
                <span className="te-swatch" style={{ background: preset.accent }} aria-hidden="true">
                  <b style={{ fontFamily: fontFamilyOf(preset.heading_font), color: contrast(preset.accent, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#0F1A3D" }}>Aa</b>
                </span>
                {t(preset.name)}
              </button>
            ))}
          </div>

          <div className="te-colors">
            {COLORS.map(([key, name]) => (
              <label key={key} className="te-color">
                <input
                  type="color"
                  value={theme[key] ?? "#ffffff"}
                  onChange={(event) => change({ [key]: event.target.value.toUpperCase(), preset: "custom" })}
                />
                <span>{t(name)}</span>
              </label>
            ))}
          </div>
          {weak && <p className="alert alert-error">{t("The text is hard to read on these colours. Choose a darker or lighter text.")}</p>}

          <div className="te-grid">
            <FontSelect id="te-head-font" label={t("Headings font")} value={theme.heading_font} onChange={(value) => change({ heading_font: value })} />
            <FontSelect id="te-body-font" label={t("Text font")} value={theme.body_font} onChange={(value) => change({ body_font: value })} />
          </div>

          <Choices label={t("Page width")} options={WIDTH_CHOICES} value={theme.width} onChange={(value) => change({ width: value })} />
          <Choices label={t("Space between sections")} options={GAP_CHOICES} value={theme.gap} onChange={(value) => change({ gap: value })} />
          <div className="pe-actions">
            <button
              type="button"
              className="btn btn-outline"
              disabled={saving || !page.theme}
              onClick={() => save(null)}
            >
              {t("Back to the default look")}
            </button>
            <button type="button" className="btn btn-primary" disabled={saving || !changed} onClick={() => save(theme)}>
              {saving ? t("Saving...") : t("Save design")}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
