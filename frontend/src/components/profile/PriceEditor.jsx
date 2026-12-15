import { useState } from "react";
import { FaArrowDown, FaArrowUp, FaPlus, FaTrashCan } from "react-icons/fa6";
import { readApiError } from "../../api/client";
import { updateBlock } from "../../api/pages";
import { t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";
import { PriceTable } from "./PriceTable";
import { TextArea } from "../ui/TextArea";
import { TextInput } from "../ui/TextInput";
import { TEXT_FONTS } from "../../lib/textStyle";

// Phase 27: edit a price list: its look, a heading and the rows (name, details, price, featured).

const MAX_ROWS = 40;
const LAYOUTS = [
  ["list", "List"],
  ["table", "Table"],
  ["plans", "Plans"],
];

let counter = 0;
const withKeys = (rows) => rows.map((row) => ({ ...row, key: `r${(counter += 1)}` }));

export function PriceEditor({ pageId, block, onSaved, onError }) {
  const [heading, setHeading] = useState(block.prices?.heading ?? "");
  const [rows, setRows] = useState(() => withKeys(block.prices?.rows ?? []));
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  function edit(index, changes) {
    setRows((now) => now.map((row, i) => (i === index ? { ...row, ...changes } : row)));
    setDirty(true);
  }

  function swap(index, other) {
    if (other < 0 || other >= rows.length) return;
    setRows((now) => {
      const next = [...now];
      [next[index], next[other]] = [next[other], next[index]];
      return next;
    });
    setDirty(true);
  }

  async function send(changes) {
    setSaving(true);
    try {
      onSaved(await updateBlock(pageId, block.id, changes));
      return true;
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
      return false;
    } finally {
      setSaving(false);
    }
  }

  const clean = rows
    .filter((row) => row.label?.trim())
    .map(({ label, note, price, featured }) => ({
      label: label.trim(),
      note: note?.trim() || null,
      price: price?.trim() || null,
      featured: Boolean(featured),
    }));

  const draft = { ...block, prices: { heading: heading.trim() || null, rows: clean } };

  return (
    <>
      <div className="field">
        <span className="label">{t("How the prices are shown")}</span>
        <div className="pe-chips" role="group" aria-label={t("How the prices are shown")}>
          {LAYOUTS.map(([key, name]) => (
            <button
              key={key}
              type="button"
              className={block.layout === key ? "pe-chip is-on" : "pe-chip"}
              aria-pressed={block.layout === key}
              disabled={saving}
              onClick={() => block.layout !== key && send({ layout: key })}
            >
              {t(name)}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label className="label" htmlFor={`pt-font-${block.id}`}>
          {t("Font")}
        </label>
        <select
          id={`pt-font-${block.id}`}
          className="ts-select"
          value={block.style?.font ?? "app"}
          disabled={saving}
          onChange={(e) => send({ style: { ...block.style, font: e.target.value } })}
        >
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
      </div>

      <div className="field">
        <label className="label" htmlFor={`pt-size-${block.id}`}>
          {`${t("Size")}: ${block.style?.size ?? 16}px`}
        </label>
        <input
          id={`pt-size-${block.id}`}
          type="range"
          min="12"
          max="32"
          step="1"
          value={block.style?.size ?? 16}
          disabled={saving}
          onChange={(e) => send({ style: { ...block.style, size: Number(e.target.value) } })}
        />
      </div>

      <TextInput
        id={`pt-heading-${block.id}`}
        label={t("Heading")}
        maxLength={100}
        value={heading}
        onChange={(value) => {
          setHeading(value);
          setDirty(true);
        }}
      />

      <div className="pe-items">
        {rows.map((row, index) => (
          <div className="pe-item pt-edit-row" key={row.key}>
            <TextInput id={`pt-l-${row.key}`} label={t("Name")} maxLength={100} value={row.label ?? ""} onChange={(label) => edit(index, { label })} />
            <TextArea
              id={`pt-n-${row.key}`}
              label={block.layout === "plans" ? t("Details (one line each)") : t("Details")}
              maxLength={300}
              rows={block.layout === "plans" ? 3 : 2}
              value={row.note ?? ""}
              onChange={(note) => edit(index, { note })}
            />
            <TextInput id={`pt-p-${row.key}`} label={t("Price")} maxLength={50} value={row.price ?? ""} onChange={(price) => edit(index, { price })} />
            <label className="ts-switch">
              <input type="checkbox" checked={Boolean(row.featured)} onChange={(e) => edit(index, { featured: e.target.checked })} />
              <span>{t("Featured")}</span>
            </label>
            <div className="pe-actions">
              <button type="button" className="icon-button" disabled={index === 0} onClick={() => swap(index, index - 1)} aria-label={t("Move up")} title={t("Move up")}>
                <FaArrowUp aria-hidden="true" />
              </button>
              <button type="button" className="icon-button" disabled={index === rows.length - 1} onClick={() => swap(index, index + 1)} aria-label={t("Move down")} title={t("Move down")}>
                <FaArrowDown aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-button pe-delete"
                onClick={() => {
                  setRows((now) => now.filter((_, i) => i !== index));
                  setDirty(true);
                }}
                aria-label={t("Delete row")}
                title={t("Delete row")}
              >
                <FaTrashCan aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="pe-actions">
        <button
          type="button"
          className="btn btn-outline"
          disabled={rows.length >= MAX_ROWS}
          onClick={() => {
            setRows((now) => [...now, ...withKeys([{ label: "", note: "", price: "", featured: false }])]);
            setDirty(true);
          }}
        >
          <FaPlus aria-hidden="true" /> {t("Add a row")}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || !dirty}
          onClick={async () => {
            if (await send({ data: { heading: heading.trim() || null, rows: clean } })) setDirty(false);
          }}
        >
          {saving ? t("Saving...") : t("Save prices")}
        </button>
      </div>

      <div className="pt-preview">
        <PriceTable block={draft} />
      </div>
    </>
  );
}
