import { useState } from "react";
import { readApiError } from "../../../api/client";
import { updateBlock } from "../../../api/pages";
import { t } from "../../../i18n/i18n";
import { messageFor } from "../../../lib/messages";

function useSave(pageId, block, onSaved, onError) {
  const [saving, setSaving] = useState(false);
  async function save(changes) {
    setSaving(true);
    try {
      onSaved(await updateBlock(pageId, block.id, changes));
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setSaving(false);
  }
  return [saving, save];
}

function LayoutChips({ options, value, onChange, disabled }) {
  return (
    <div className="te-chips">
      {options.map(([key, name]) => (
        <button
          key={key}
          type="button"
          className={key === value ? "te-chip is-on" : "te-chip"}
          aria-pressed={key === value}
          disabled={disabled}
          onClick={() => key !== value && onChange(key)}
        >
          {t(name)}
        </button>
      ))}
    </div>
  );
}

export function ButtonForm({ pageId, block, onSaved, onError }) {
  const [label, setLabel] = useState(block.body ?? "");
  const [url, setUrl] = useState(block.prices?.url ?? "");
  const [saving, save] = useSave(pageId, block, onSaved, onError);
  const goodUrl = /^(https?:\/\/|mailto:|tel:|\/)/i.test(url);
  const [btn, setBtn] = useState(block.prices?.btn ?? {});
  const hoverOn = btn.hover !== false && Boolean(btn.bg_hover || btn.text_hover || btn.hover);
  const colour = (key, fallback) => /^#[0-9a-f]{6}$/i.test(btn[key] ?? "") ? btn[key] : fallback;
  const same = (a, b) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});

  function setColour(key, value) {
    setBtn((old) => ({ ...old, [key]: value }));
  }
  function clearColours() {
    setBtn({});
  }

  return (
    <div className="ef">
      <LayoutChips
        options={[["primary", "Filled"], ["outline", "Outline"], ["link", "Link"]]}
        value={block.layout || "primary"}
        onChange={(layout) => save({ layout })}
        disabled={saving}
      />
      <label className="ef-field">
        <span className="label">{t("Button text")}</span>
        <input className="input" maxLength={80} value={label} onChange={(event) => setLabel(event.target.value)} dir="auto" />
      </label>
      <label className="ef-field">
        <span className="label">{t("Link")}</span>
        <input
          className={url && !goodUrl ? "input has-error" : "input"}
          maxLength={500}
          value={url}
          placeholder="https://...  /  tel:+963...  /  mailto:..."
          onChange={(event) => setUrl(event.target.value)}
          dir="ltr"
        />
        <span className="field-hint">{t("A website, tel: for a phone number, mailto: for an email.")}</span>
      </label>
      <div className="ef-colours">
        <span className="label">{t("Button colours")}</span>
        <div className="ef-colour-grid">
          <label className="ef-colour">
            <input type="color" value={colour("bg", "#fac748")} onChange={(event) => setColour("bg", event.target.value)} />
            <span>{t("Button colour")}</span>
          </label>
          <label className="ef-colour">
            <input type="color" value={colour("text", "#1d2f6f")} onChange={(event) => setColour("text", event.target.value)} />
            <span>{t("Text colour")}</span>
          </label>
        </div>
        <label className="ef-switch">
          <input type="checkbox" checked={Boolean(btn.grad)} onChange={(event) => setBtn((old) => ({ ...old, grad: event.target.checked, bg: old.bg ?? "#fac748", bg2: old.bg2 ?? "#7a4fe8", angle: old.angle ?? 135 }))} />
          <span>{t("Gradient button")}</span>
        </label>
        {btn.grad && (
          <>
            <div className="ef-colour-grid">
              <label className="ef-colour">
                <input type="color" value={colour("bg2", "#7a4fe8")} onChange={(event) => setColour("bg2", event.target.value)} />
                <span>{t("Second colour")}</span>
              </label>
              <label className="ef-colour ef-angle">
                <input type="range" min="0" max="360" step="15" value={btn.angle ?? 135} onChange={(event) => setBtn((old) => ({ ...old, angle: Number(event.target.value) }))} />
                <span>{btn.angle ?? 135}°</span>
              </label>
            </div>
            <span className="ef-grad-preview" style={{ backgroundImage: `linear-gradient(${btn.angle ?? 135}deg, ${colour("bg", "#fac748")}, ${colour("bg2", "#7a4fe8")})` }} aria-hidden="true" />
          </>
        )}
        <label className="ef-switch">
          <input
            type="checkbox"
            checked={hoverOn}
            onChange={(event) => setBtn((old) => (event.target.checked ? { ...old, hover: true, bg_hover: old.bg_hover ?? colour("bg", "#fac748"), text_hover: old.text_hover ?? colour("text", "#1d2f6f") } : { ...old, hover: false }))}
          />
          <span>{t("Change colours on hover")}</span>
        </label>
        {hoverOn && (
          <div className="ef-colour-grid">
            <label className="ef-colour">
              <input type="color" value={colour("bg_hover", colour("bg", "#fac748"))} onChange={(event) => setColour("bg_hover", event.target.value)} />
              <span>{t("Button colour on hover")}</span>
            </label>
            <label className="ef-colour">
              <input type="color" value={colour("text_hover", colour("text", "#1d2f6f"))} onChange={(event) => setColour("text_hover", event.target.value)} />
              <span>{t("Text colour on hover")}</span>
            </label>
            {btn.grad && (
              <label className="ef-colour">
                <input type="color" value={colour("bg2_hover", colour("bg2", "#7a4fe8"))} onChange={(event) => setColour("bg2_hover", event.target.value)} />
                <span>{t("Second colour on hover")}</span>
              </label>
            )}
          </div>
        )}
        {Object.keys(btn).length > 0 && (
          <button type="button" className="btn btn-small ef-reset" onClick={clearColours}>
            {t("Back to the page colours")}
          </button>
        )}
      </div>
      <div className="pe-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || !label.trim() || !goodUrl || (label === block.body && url === block.prices?.url && same(btn, block.prices?.btn))}
          onClick={() => save({ body: label.trim(), data: { url, btn } })}
        >
          {saving ? t("Saving...") : t("Save")}
        </button>
      </div>
    </div>
  );
}

export function DividerForm({ pageId, block, onSaved, onError }) {
  const [saving, save] = useSave(pageId, block, onSaved, onError);
  return (
    <div className="ef">
      <LayoutChips
        options={[["line", "Line"], ["dots", "Dots"], ["wave", "Wave"], ["space", "Empty space"]]}
        value={block.layout || "line"}
        onChange={(layout) => save({ layout })}
        disabled={saving}
      />
    </div>
  );
}

// Questions and answers (label = question, note = answer) or numbers (price = number, label, note).
export function RowsForm({ pageId, block, onSaved, onError }) {
  const isFaq = block.type === "faq";
  const [rows, setRows] = useState(() => block.prices?.rows ?? []);
  const [saving, save] = useSave(pageId, block, onSaved, onError);

  function change(index, values) {
    setRows((list) => list.map((row, at) => (at === index ? { ...row, ...values } : row)));
  }

  return (
    <div className="ef">
      <LayoutChips
        options={isFaq ? [["list", "List"], ["cards", "Cards"]] : [["row", "Row"], ["cards", "Cards"]]}
        value={block.layout || (isFaq ? "list" : "row")}
        onChange={(layout) => save({ layout })}
        disabled={saving}
      />
      {rows.map((row, index) => (
        <div key={index} className="ef-row">
          {!isFaq && (
            <input
              className="input ef-number"
              maxLength={50}
              placeholder="+100"
              value={row.price ?? ""}
              onChange={(event) => change(index, { price: event.target.value })}
              dir="auto"
            />
          )}
          <input
            className="input"
            maxLength={100}
            placeholder={isFaq ? t("Question") : t("Label")}
            value={row.label ?? ""}
            onChange={(event) => change(index, { label: event.target.value })}
            dir="auto"
          />
          <textarea
            className="textarea"
            maxLength={300}
            rows={isFaq ? 3 : 1}
            placeholder={isFaq ? t("Answer") : t("Small note (optional)")}
            value={row.note ?? ""}
            onChange={(event) => change(index, { note: event.target.value })}
            dir="auto"
          />
          <button
            type="button"
            className="btn btn-outline ef-remove"
            onClick={() => setRows((list) => list.filter((_, at) => at !== index))}
          >
            {t("Remove")}
          </button>
        </div>
      ))}
      <div className="pe-actions">
        <button
          type="button"
          className="btn btn-outline"
          disabled={rows.length >= 40}
          onClick={() => setRows((list) => [...list, { label: "", note: null, price: isFaq ? null : "", featured: false }])}
        >
          {isFaq ? t("Add a question") : t("Add a number")}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving}
          onClick={() =>
            save({
              data: {
                rows: rows
                  .filter((row) => row.label?.trim())
                  .map((row) => ({ label: row.label.trim(), note: row.note || null, price: row.price || null, featured: false })),
              },
            })
          }
        >
          {saving ? t("Saving...") : t("Save")}
        </button>
      </div>
    </div>
  );
}
