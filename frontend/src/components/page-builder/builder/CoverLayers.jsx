import { useEffect, useRef, useState } from "react";
import { readApiError } from "../../../api/client";
import { updatePage } from "../../../api/pages";
import { t } from "../../../i18n/i18n";
import { messageFor } from "../../../lib/messages";
import { TEXT_FONTS } from "../../../lib/textStyle";
import { newId } from "./canvasTools";

// Words placed freely on the cover of a page, like a free block: every place and size is in % of the
// cover, and the text size in % of its width (cqw), so it looks the same on a phone and on a big screen.

function fontFamily(key) {
  const font = TEXT_FONTS.find(([id]) => id === key);
  return font && font[0] !== "app" ? font[2] : undefined;
}

function boxCss(layer, index) {
  return {
    left: `${layer.x}%`,
    top: `${layer.y}%`,
    width: `${layer.w}%`,
    height: `${layer.h}%`,
    transform: layer.r ? `rotate(${layer.r}deg)` : undefined,
    zIndex: index + 3,
    opacity: layer.opacity ?? 1,
  };
}

function Words({ layer }) {
  return (
    <div
      className="fc-text"
      dir="auto"
      style={{
        fontFamily: fontFamily(layer.font),
        fontSize: `${layer.size ?? 6}cqw`,
        color: layer.color ?? "#FFFFFF",
        fontWeight: layer.weight ?? 700,
        textAlign: layer.align ?? "center",
        textShadow: layer.shadow === false ? undefined : "0 0.4cqw 2.4cqw rgba(0,0,0,.5)",
      }}
    >
      {layer.text}
    </div>
  );
}

// What visitors see.
export function CoverLayersView({ layers }) {
  return (layers ?? []).map((layer, index) => (
    <div key={layer.id} className="fc-layer" style={boxCss(layer, index)}>
      <Words layer={layer} />
    </div>
  ));
}

function Seg({ options, value, onChange }) {
  return (
    <div className="fc-seg" role="group">
      {options.map(([key, name]) => (
        <button key={key} type="button" className={key === value ? "is-on" : ""} aria-pressed={key === value} onClick={() => onChange(key)}>
          {t(name)}
        </button>
      ))}
    </div>
  );
}

function Range({ label, min, max, step = 1, value, onChange }) {
  return (
    <label className="fc-range">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

// The cover in the builder: the same picture, with the words editable right on it.
export function CoverEditor({ page, onPage, onError }) {
  const [layers, setLayers] = useState(() => page.cover_layers ?? []);
  const [selected, setSelected] = useState(null);
  const [guides, setGuides] = useState({ v: false, h: false });
  const stageRef = useRef(null);
  const first = useRef(true);
  const layer = layers.find((one) => one.id === selected);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const saved = await updatePage(page.id, { cover_layers: layers });
        onPage((now) => ({ ...now, cover_layers: saved.cover_layers }));
      } catch (error) {
        onError(messageFor(readApiError(error)));
      }
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers]);

  function patch(values, id = selected) {
    setLayers((now) => now.map((one) => (one.id === id ? { ...one, ...values } : one)));
  }

  function addText() {
    const one = { id: newId(), text: t("Your big title"), x: 15, y: 40, w: 70, h: 20, size: 7, color: "#FAC748", weight: 900, align: "center", font: "app" };
    setLayers((now) => [...now, one]);
    setSelected(one.id);
  }

  function remove() {
    setLayers((now) => now.filter((one) => one.id !== selected));
    setSelected(null);
  }

  function duplicate() {
    const copy = { ...layer, id: newId(), x: layer.x + 3, y: layer.y + 3 };
    setLayers((now) => [...now, copy]);
    setSelected(copy.id);
  }

  function startDrag(event, target, mode) {
    event.preventDefault();
    event.stopPropagation();
    setSelected(target.id);
    const rect = stageRef.current.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY, layer: { ...target } };
    const centre = {
      x: rect.left + ((target.x + target.w / 2) / 100) * rect.width,
      y: rect.top + ((target.y + target.h / 2) / 100) * rect.height,
    };
    function move(moveEvent) {
      const dx = ((moveEvent.clientX - start.x) / rect.width) * 100;
      const dy = ((moveEvent.clientY - start.y) / rect.height) * 100;
      if (mode === "move") {
        let x = start.layer.x + dx;
        let y = start.layer.y + dy;
        const v = Math.abs(x + start.layer.w / 2 - 50) < 1.2;
        const h = Math.abs(y + start.layer.h / 2 - 50) < 1.2;
        if (v) x = 50 - start.layer.w / 2;
        if (h) y = 50 - start.layer.h / 2;
        setGuides({ v, h });
        patch({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }, target.id);
      } else if (mode === "resize") {
        patch({ w: Math.max(5, Math.round((start.layer.w + dx) * 10) / 10), h: Math.max(5, Math.round((start.layer.h + dy) * 10) / 10) }, target.id);
      } else {
        const angle = (Math.atan2(moveEvent.clientY - centre.y, moveEvent.clientX - centre.x) * 180) / Math.PI + 90;
        let r = Math.round(((angle + 540) % 360) - 180);
        const snap = Math.round(r / 15) * 15;
        if (Math.abs(r - snap) < 4) r = snap;
        patch({ r }, target.id);
      }
    }
    function up() {
      setGuides({ v: false, h: false });
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const plain = !page.header;

  return (
    <>
      <div className="fc-toolbar pp-cover-bar">
        <button type="button" className="fc-btn" onClick={addText}>
          + {t("Text")}
        </button>
        <span className="field-hint">{t("Put words on the cover. Drag, resize and turn them like a free block.")}</span>
      </div>
      {layer && (
        <div className="fc-toolbar fc-toolbar-layer pp-cover-bar" onClick={(event) => event.stopPropagation()}>
          <textarea className="textarea fc-textarea" rows={2} maxLength={300} value={layer.text ?? ""} onChange={(event) => patch({ text: event.target.value })} dir="auto" aria-label={t("Text")} />
          <select className="select fc-font" value={layer.font ?? "app"} onChange={(event) => patch({ font: event.target.value })} aria-label={t("Font")}>
            {TEXT_FONTS.map(([key, name]) => (
              <option key={key} value={key}>
                {t(name)}
              </option>
            ))}
          </select>
          <Range label={t("Size")} min={0.8} max={20} step={0.1} value={layer.size ?? 6} onChange={(size) => patch({ size })} />
          <input type="color" className="fc-color" value={layer.color ?? "#FFFFFF"} onChange={(event) => patch({ color: event.target.value.toUpperCase() })} aria-label={t("Colour")} />
          <Seg options={[[400, "Normal"], [700, "Bold"], [900, "Heavy"]]} value={layer.weight ?? 700} onChange={(weight) => patch({ weight })} />
          <Seg options={[["start", "Start"], ["center", "Center"], ["end", "End"]]} value={layer.align ?? "center"} onChange={(align) => patch({ align })} />
          <Range label={t("Turn")} min={-180} max={180} value={layer.r ?? 0} onChange={(r) => patch({ r })} />
          <label className="fc-check">
            <input type="checkbox" checked={layer.shadow !== false} onChange={(event) => patch({ shadow: event.target.checked })} />
            {t("Shadow")}
          </label>
          <div className="fc-actions">
            <button type="button" className="fc-btn" onClick={duplicate}>{t("Duplicate")}</button>
            <button type="button" className="fc-btn fc-btn-danger" onClick={remove}>{t("Delete")}</button>
          </div>
        </div>
      )}
      <div ref={stageRef} className={plain ? "pp-cover pp-hero pp-hero-plain pp-hero-edit" : "pp-cover pp-hero pp-hero-edit"} onPointerDown={() => setSelected(null)}>
        {page.header && <img className="pp-hero-ambient" src={page.header} alt="" aria-hidden="true" decoding="async" />}
        {page.header && <img className="pp-hero-pic" src={page.header} alt="" decoding="async" />}
        {guides.v && <span className="fc-guide fc-guide-v" aria-hidden="true" />}
        {guides.h && <span className="fc-guide fc-guide-h" aria-hidden="true" />}
        {layers.map((one, index) => (
          <div key={one.id} className={one.id === selected ? "fc-layer fc-edit is-on" : "fc-layer fc-edit"} style={boxCss(one, index)} onPointerDown={(event) => startDrag(event, one, "move")}>
            <Words layer={one} />
            {one.id === selected && (
              <>
                <span className="fc-handle fc-handle-size" onPointerDown={(event) => startDrag(event, one, "resize")} aria-hidden="true" />
                <span className="fc-handle fc-handle-turn" title={t("Turn")} onPointerDown={(event) => startDrag(event, one, "turn")} aria-hidden="true" />
              </>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
