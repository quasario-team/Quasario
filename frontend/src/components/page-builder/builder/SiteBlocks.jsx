import { useState } from "react";
import { t } from "../../../i18n/i18n";

// The builder elements as visitors see them: a link button, a divider, questions and answers, numbers.

function safeUrl(url) {
  return /^(https?:\/\/|mailto:|tel:|\/)/i.test(url ?? "") ? url : null;
}

export function ButtonBlock({ block }) {
  const url = safeUrl(block.prices?.url);
  const layout = block.layout || "primary";
  const outside = url && /^https?:\/\//i.test(url) && !url.startsWith(window.location.origin);
  const btn = block.prices?.btn ?? {};
  const look = {};
  if (btn.bg) look["--sb-bg"] = btn.bg;
  if (btn.text) look["--sb-text"] = btn.text;
  if (btn.hover !== false) {
    if (btn.bg_hover) look["--sb-bg-hover"] = btn.bg_hover;
    if (btn.text_hover) look["--sb-text-hover"] = btn.text_hover;
  }
  if (btn.grad) {
    const angle = Number.isFinite(btn.angle) ? btn.angle : 135;
    const first = btn.bg || "#fac748";
    const second = btn.bg2 || "#7a4fe8";
    look["--sb-bg"] = first;
    look["--sb-img"] = `linear-gradient(${angle}deg, ${first}, ${second})`;
    if (btn.hover !== false && (btn.bg_hover || btn.bg2_hover)) {
      look["--sb-img-hover"] = `linear-gradient(${angle}deg, ${btn.bg_hover || first}, ${btn.bg2_hover || second})`;
    }
  }
  const custom = Object.keys(look).length > 0;
  return (
    <div className="sb-button-row">
      <a
        className={`sb-button sb-button-${layout}${custom ? " sb-custom" : ""}`}
        style={custom ? look : undefined}
        href={url ?? undefined}
        aria-disabled={!url}
        target={outside ? "_blank" : undefined}
        rel={outside ? "noopener noreferrer" : undefined}
        dir="auto"
      >
        {block.body}
      </a>
    </div>
  );
}

export function DividerBlock({ block }) {
  const layout = block.layout || "line";
  if (layout === "wave") {
    return (
      <svg className="sb-divider sb-divider-wave" viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 20 C150 0 300 40 450 20 S750 0 900 20 1050 40 1200 20" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  return <hr className={`sb-divider sb-divider-${layout}`} aria-hidden="true" />;
}

function FaqRow({ row, index }) {
  const [open, setOpen] = useState(index === 0);
  return (
    <div className={open ? "sb-faq-item is-open" : "sb-faq-item"}>
      <button type="button" className="sb-faq-q" aria-expanded={open} onClick={() => setOpen((value) => !value)} dir="auto">
        <span>{row.label}</span>
        <span className="sb-faq-icon" aria-hidden="true">
          +
        </span>
      </button>
      {open && row.note && (
        <p className="sb-faq-a" dir="auto">
          {row.note}
        </p>
      )}
    </div>
  );
}

export function FaqBlock({ block }) {
  const rows = (block.prices?.rows ?? []).filter((row) => row.label);
  if (rows.length === 0) return null;
  return (
    <section className={`sb-faq sb-faq-${block.layout || "list"}`} aria-label={t("Questions and answers")}>
      {rows.map((row, index) => (
        <FaqRow key={index} row={row} index={index} />
      ))}
    </section>
  );
}

export function StatsBlock({ block }) {
  const rows = (block.prices?.rows ?? []).filter((row) => row.label || row.price);
  if (rows.length === 0) return null;
  return (
    <section className={`sb-stats sb-stats-${block.layout || "row"}`}>
      {rows.map((row, index) => (
        <div key={index} className="sb-stat">
          <strong className="sb-stat-number" dir="auto">
            {row.price}
          </strong>
          <span className="sb-stat-label" dir="auto">
            {row.label}
          </span>
          {row.note && (
            <span className="sb-stat-note" dir="auto">
              {row.note}
            </span>
          )}
        </div>
      ))}
    </section>
  );
}
