import { useEffect, useRef, useState } from "react";
import { readApiError } from "../../../api/client";
import { addBlockItem, deleteBlockItem, updateBlock } from "../../../api/pages";
import { t } from "../../../i18n/i18n";
import { messageFor } from "../../../lib/messages";
import { TEXT_FONTS } from "../../../lib/textStyle";
import { ImagePickerButton } from "../../ui/ImagePickerButton";
import { newId } from "./canvasTools";

// The free block (like Canva): pictures, words and shapes placed anywhere on a board.
// Every place and size is in % of the board, and the text size in % of its width (cqw),
// so the board looks the same on a phone and on a big screen.

const RATIOS = ["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"];
const ANIMS = [["none", "None"], ["fade", "Fade"], ["rise", "Rise"], ["zoom", "Zoom"], ["slide", "Slide"]];

function fontFamily(key) {
  const font = TEXT_FONTS.find(([id]) => id === key);
  return font && font[0] !== "app" ? font[2] : undefined;
}

function backgroundCss(bg, images) {
  if (!bg || bg.kind === "none") return {};
  if (bg.kind === "color") return { background: bg.color };
  if (bg.kind === "gradient") return { background: `linear-gradient(${bg.angle ?? 135}deg, ${(bg.colors ?? []).join(", ")})` };
  if (bg.kind === "image" && images[bg.item_id]) {
    return { background: `center / cover no-repeat url("${images[bg.item_id]}")` };
  }
  return {};
}

// What happens when the mouse is over a picture or a word (or a finger touches it).
const HOVERS = [
  ["none", "None"],
  ["lift", "Lift up"],
  ["grow", "Grow a little"],
  ["glow", "Glow"],
  ["tilt", "Tilt"],
  ["brighten", "Brighten"],
  ["colour", "Grey to colour"],
  ["sharpen", "Blur to sharp"],
  ["tint", "Change colour"],
  ["underline", "Underline"],
];

function hoverClass(layer) {
  return layer.hover && layer.hover !== "none" ? ` fc-hv fc-hv-${layer.hover}` : "";
}

function boxCss(layer, index) {
  return {
    "--fc-hc": layer.hover_color ?? "#FAC748",
    left: `${layer.x}%`,
    top: `${layer.y}%`,
    width: `${layer.w}%`,
    height: `${layer.h}%`,
    transform: layer.r ? `rotate(${layer.r}deg)` : undefined,
    zIndex: index + 1,
    opacity: layer.opacity ?? 1,
  };
}

function LayerBody({ layer, images }) {
  if (layer.kind === "image") {
    const url = images[layer.item_id];
    if (!url) return null;
    return (
      <img
        className="fc-img"
        src={url}
        alt=""
        draggable={false}
        loading="lazy"
        style={{ objectFit: layer.fit ?? "cover", borderRadius: `${layer.radius ?? 0}%`, boxShadow: layer.shadow ? "0 1.5cqw 4cqw rgba(0,0,0,.35)" : undefined }}
      />
    );
  }
  if (layer.kind === "shape") {
    return (
      <span
        className="fc-shape"
        style={{ background: layer.fill ?? "#FAC748", borderRadius: `${layer.radius ?? 0}%`, boxShadow: layer.shadow ? "0 1.5cqw 4cqw rgba(0,0,0,.35)" : undefined }}
      />
    );
  }
  return (
    <div
      className="fc-text"
      dir="auto"
      style={{
        fontFamily: fontFamily(layer.font),
        fontSize: `${layer.size ?? 3}cqw`,
        color: layer.color ?? "#FFFFFF",
        fontWeight: layer.weight ?? 400,
        textAlign: layer.align ?? "start",
        textShadow: layer.shadow ? "0 0.3cqw 1.2cqw rgba(0,0,0,.45)" : undefined,
      }}
    >
      {layer.text}
    </div>
  );
}

// The natural size of a picture file, to add it with its own proportions.
function pictureSize(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image.naturalWidth > 0 ? { w: image.naturalWidth, h: image.naturalHeight } : null);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    image.src = url;
  });
}

function imageMap(items) {
  return Object.fromEntries((items ?? []).map((item) => [item.id, item.image]));
}

// One layer as visitors see it: it comes in (fade, rise, zoom, slide) when it reaches the screen.
function CanvasLayer({ layer, index, images }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  const moves = layer.anim && layer.anim !== "none";

  useEffect(() => {
    if (!moves) return undefined;
    const node = ref.current;
    if (!node || !("IntersectionObserver" in window)) {
      setShown(true);
      return undefined;
    }
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          watcher.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [moves]);

  const base = moves ? `fc-layer fc-anim fc-anim-${layer.anim}${shown ? " is-in" : ""}` : "fc-layer";
  return (
    <div
      ref={ref}
      className={base + hoverClass(layer)}
      tabIndex={layer.hover && layer.hover !== "none" ? 0 : undefined}
      style={{ ...boxCss(layer, index), "--fc-delay": `${Math.min(index, 10) * 90}ms` }}
    >
      <LayerBody layer={layer} images={images} />
    </div>
  );
}

// What visitors see.
export function CanvasView({ block }) {
  const data = block.prices ?? {};
  const images = imageMap(block.items);
  const [w, h] = (data.ratio ?? "16:9").split(":");
  return (
    <div className="fc" style={{ aspectRatio: `${w} / ${h}`, ...backgroundCss(data.bg, images) }}>
      {(data.layers ?? []).map((layer, index) => (
        <CanvasLayer key={layer.id} layer={layer} index={index} images={images} />
      ))}
    </div>
  );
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

// The editor, right on the page of the builder.
export function CanvasEditor({ pageId, block, onSaved, onError }) {
  const [data, setData] = useState(() => {
    const saved = block.prices ?? {};
    return { ratio: saved.ratio ?? "16:9", bg: saved.bg ?? { kind: "none" }, layers: saved.layers ?? [] };
  });
  const [items, setItems] = useState(block.items ?? []);
  const [selected, setSelected] = useState(null);
  const [guides, setGuides] = useState({ v: false, h: false });
  const [status, setStatus] = useState("saved");
  const [uploading, setUploading] = useState(false);
  const stageRef = useRef(null);
  const first = useRef(true);

  const images = imageMap(items);
  const layer = data.layers.find((one) => one.id === selected) ?? null;
  const [rw, rh] = data.ratio.split(":");

  // Saved by itself 0.7 s after the last change.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    setStatus("saving");
    const timer = setTimeout(async () => {
      try {
        const answer = await updateBlock(pageId, block.id, { data });
        setStatus("saved");
        onSaved(answer);
      } catch (apiError) {
        setStatus("error");
        onError(messageFor(readApiError(apiError).code));
      }
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  function setLayers(change) {
    setData((now) => ({ ...now, layers: change(now.layers) }));
  }

  function patch(values, id = selected) {
    setLayers((list) => list.map((one) => (one.id === id ? { ...one, ...values } : one)));
  }

  function addLayer(values) {
    const id = newId();
    setLayers((list) => [...list, { id, x: 30, y: 30, w: 40, h: 30, r: 0, ...values }]);
    setSelected(id);
  }

  async function upload(file, asBackground = false) {
    setUploading(true);
    try {
      const item = await addBlockItem(pageId, block.id, file);
      setItems((list) => [...list, item]);
      if (asBackground) {
        setData((now) => ({ ...now, bg: { kind: "image", item_id: item.id } }));
      } else {
        const size = await pictureSize(file);
        const [stageW, stageH] = [Number(rw), Number(rh)];
        // The whole picture, in its own proportions, as large as fits (at most 80% of the block).
        let w = 80;
        let h = size ? w * (stageW / stageH) * (size.h / size.w) : 44;
        if (h > 80) {
          h = 80;
          w = size ? (h * (stageH / stageW) * size.w) / size.h : 36;
        }
        addLayer({ kind: "image", item_id: item.id, x: (100 - w) / 2, y: (100 - h) / 2, w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10, fit: "cover", radius: 0 });
      }
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setUploading(false);
  }

  function removeLayer(id = selected) {
    const gone = data.layers.find((one) => one.id === id);
    setLayers((list) => list.filter((one) => one.id !== id));
    setSelected(null);
    // A picture nobody uses any more is deleted from the server too.
    if (gone?.kind === "image" && gone.item_id) {
      const stillUsed = data.layers.some((one) => one.id !== id && one.item_id === gone.item_id) || data.bg.item_id === gone.item_id;
      if (!stillUsed) deleteBlockItem(pageId, block.id, gone.item_id).catch(() => {});
    }
  }

  function duplicateLayer() {
    if (!layer) return;
    const id = newId();
    setLayers((list) => [...list, { ...layer, id, x: layer.x + 3, y: layer.y + 3 }]);
    setSelected(id);
  }

  function order(step) {
    setLayers((list) => {
      const index = list.findIndex((one) => one.id === selected);
      const target = step === "front" ? list.length - 1 : step === "back" ? 0 : index + step;
      if (index < 0 || target < 0 || target >= list.length || target === index) return list;
      const next = [...list];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  // Move, resize or turn a layer with the mouse or a finger.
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
      } else if (mode.startsWith("resize")) {
        // Four corners. A picture keeps its proportions; words and shapes stretch freely.
        const left = mode.includes("w");
        const top = mode.includes("n");
        const sx = left ? -1 : 1;
        const sy = top ? -1 : 1;
        const base = start.layer;
        let w;
        let h;
        if (base.kind === "image") {
          const grow = 1 + ((sx * dx) / base.w + (sy * dy) / base.h) / 2;
          w = Math.max(3, base.w * grow);
          h = (w * base.h) / base.w;
        } else {
          w = Math.max(3, base.w + sx * dx);
          h = Math.max(3, base.h + sy * dy);
        }
        patch(
          {
            w: Math.round(w * 10) / 10,
            h: Math.round(h * 10) / 10,
            x: Math.round((left ? base.x + base.w - w : base.x) * 10) / 10,
            y: Math.round((top ? base.y + base.h - h : base.y) * 10) / 10,
          },
          target.id,
        );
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

  function keys(event) {
    if (!layer || ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
    const step = event.shiftKey ? 5 : 0.5;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) {
      event.preventDefault();
      patch({ x: layer.x + moves[event.key][0], y: layer.y + moves[event.key][1] });
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      removeLayer();
    }
  }

  const bg = data.bg ?? { kind: "none" };

  return (
    <div className="fc-editor" onClick={(event) => event.stopPropagation()}>
      <div className="fc-toolbar">
        <button type="button" className="fc-btn" onClick={() => addLayer({ kind: "text", text: t("New text"), w: 40, h: 14, size: 3, color: "#FFFFFF", weight: 700 })}>
          + {t("Text")}
        </button>
        <ImagePickerButton label={uploading ? t("Uploading...") : `+ ${t("Picture")}`} disabled={uploading} onPick={(file) => upload(file)} />
        <label className="fc-inline">
          <span>{t("Shape of the board")}</span>
          <select className="select" value={data.ratio} onChange={(event) => setData((now) => ({ ...now, ratio: event.target.value }))}>
            {RATIOS.map((ratio) => (
              <option key={ratio} value={ratio}>
                {ratio}
              </option>
            ))}
          </select>
        </label>
        <span className={`fc-status fc-status-${status}`}>
          {status === "saving" ? t("Saving...") : status === "error" ? t("Not saved") : t("Saved")}
        </span>
      </div>

      <div className="fc-toolbar">
        <span className="fc-label">{t("Background")}</span>
        <Seg
          options={[["none", "None"], ["color", "Colour"], ["gradient", "Gradient"], ["image", "Picture"]]}
          value={bg.kind}
          onChange={(kind) =>
            setData((now) => ({
              ...now,
              bg:
                kind === "color"
                  ? { kind, color: now.bg.color ?? "#1D2F6F" }
                  : kind === "gradient"
                    ? { kind, colors: now.bg.colors ?? ["#1D2F6F", "#8390FA"], angle: now.bg.angle ?? 135 }
                    : kind === "image"
                      ? { ...now.bg, kind }
                      : { kind },
            }))
          }
        />
        {bg.kind === "color" && (
          <input type="color" className="fc-color" value={bg.color ?? "#1D2F6F"} onChange={(event) => setData((now) => ({ ...now, bg: { ...now.bg, color: event.target.value.toUpperCase() } }))} />
        )}
        {bg.kind === "gradient" && (
          <>
            {(bg.colors ?? []).map((color, index) => (
              <input
                key={index}
                type="color"
                className="fc-color"
                value={color}
                onChange={(event) =>
                  setData((now) => ({
                    ...now,
                    bg: { ...now.bg, colors: now.bg.colors.map((one, at) => (at === index ? event.target.value.toUpperCase() : one)) },
                  }))
                }
              />
            ))}
            <Range label={t("Angle")} min={0} max={360} value={bg.angle ?? 135} onChange={(angle) => setData((now) => ({ ...now, bg: { ...now.bg, angle } }))} />
          </>
        )}
        {bg.kind === "image" && (
          <ImagePickerButton label={uploading ? t("Uploading...") : t("Choose from my device")} disabled={uploading} onPick={(file) => upload(file, true)} />
        )}
      </div>

      {layer && (
        <div className="fc-toolbar fc-toolbar-layer fc-panel">
          {layer.kind === "text" && (
            <div className="fc-group fc-group-wide">
              <span className="fc-glabel">{t("Text")}</span>
              <textarea
                className="textarea fc-textarea"
                rows={2}
                maxLength={2000}
                value={layer.text ?? ""}
                onChange={(event) => patch({ text: event.target.value })}
                dir="auto"
                aria-label={t("Text")}
              />

            </div>
          )}
          <div className="fc-group">
            <span className="fc-glabel">{layer.kind === "text" ? t("Style") : layer.kind === "image" ? t("Picture") : t("Shape")}</span>
            <div className="fc-grow">
          {layer.kind === "text" && (
            <>
              <select className="select fc-font" value={layer.font ?? "app"} onChange={(event) => patch({ font: event.target.value })} aria-label={t("Font")}>
                {TEXT_FONTS.map(([key, name]) => (
                  <option key={key} value={key}>
                    {t(name)}
                  </option>
                ))}
              </select>
              <Range label={t("Size")} min={0.8} max={14} step={0.1} value={layer.size ?? 3} onChange={(size) => patch({ size })} />
              <input type="color" className="fc-color" value={layer.color ?? "#FFFFFF"} onChange={(event) => patch({ color: event.target.value.toUpperCase() })} aria-label={t("Colour")} />
              <Seg options={[[400, "Normal"], [700, "Bold"], [900, "Heavy"]]} value={layer.weight ?? 400} onChange={(weight) => patch({ weight })} />
              <Seg options={[["start", "Start"], ["center", "Center"], ["end", "End"]]} value={layer.align ?? "start"} onChange={(align) => patch({ align })} />
            </>
          )}
          {layer.kind === "image" && (
            <>
              <Range label={t("Corners")} min={0} max={50} value={layer.radius ?? 0} onChange={(radius) => patch({ radius })} />
            </>
          )}
          {layer.kind === "shape" && (
            <>
              <input type="color" className="fc-color" value={layer.fill ?? "#FAC748"} onChange={(event) => patch({ fill: event.target.value.toUpperCase() })} aria-label={t("Colour")} />
              <Range label={t("Corners")} min={0} max={50} value={layer.radius ?? 0} onChange={(radius) => patch({ radius })} />
            </>
          )}
            </div>
          </div>
          <div className="fc-group">
            <span className="fc-glabel">{t("Look")}</span>
            <div className="fc-grow">
          <Range label={t("See-through")} min={0.1} max={1} step={0.05} value={layer.opacity ?? 1} onChange={(opacity) => patch({ opacity })} />
          <Range label={t("Turn")} min={-180} max={180} value={layer.r ?? 0} onChange={(r) => patch({ r })} />
          <label className="fc-check">
            <input type="checkbox" checked={Boolean(layer.shadow)} onChange={(event) => patch({ shadow: event.target.checked })} />
            {t("Shadow")}
          </label>
            </div>
          </div>
          <div className="fc-group">
            <span className="fc-glabel">{t("Effects")}</span>
            <div className="fc-grow">
          <label className="fc-inline">
            <span>{t("When it appears")}</span>
            <select className="select" value={layer.anim ?? "none"} onChange={(event) => patch({ anim: event.target.value })}>
              {ANIMS.map(([key, name]) => (
                <option key={key} value={key}>
                  {t(name)}
                </option>
              ))}
            </select>
          </label>
          <label className="fc-inline">
            <span>{t("On hover or touch")}</span>
            <select className="select" value={layer.hover ?? "none"} onChange={(event) => patch({ hover: event.target.value })}>
              {HOVERS.filter(([key]) => (key === "underline" ? layer.kind === "text" : ["colour", "sharpen"].includes(key) ? layer.kind !== "text" : true)).map(([key, name]) => (
                <option key={key} value={key}>
                  {t(name)}
                </option>
              ))}
            </select>
          </label>
          {(layer.hover === "tint" || layer.hover === "glow" || layer.hover === "underline") && (
            <input type="color" className="fc-color" value={layer.hover_color ?? "#FAC748"} onChange={(event) => patch({ hover_color: event.target.value.toUpperCase() })} aria-label={t("Hover colour")} />
          )}
            </div>
          </div>
          <div className="fc-actions">
            <button type="button" className="fc-btn" onClick={() => order("front")}>{t("To front")}</button>
            <button type="button" className="fc-btn" onClick={() => order("back")}>{t("To back")}</button>
            <button type="button" className="fc-btn" onClick={duplicateLayer}>{t("Duplicate")}</button>
            <button type="button" className="fc-btn fc-btn-danger" onClick={() => removeLayer()}>{t("Delete")}</button>
          </div>
        </div>
      )}

      <div
        ref={stageRef}
        className="fc fc-stage"
        style={{ aspectRatio: `${rw} / ${rh}`, ...backgroundCss(bg, images) }}
        tabIndex={0}
        onKeyDown={keys}
        onPointerDown={() => setSelected(null)}
        aria-label={t("Free block")}
      >
        {guides.v && <span className="fc-guide fc-guide-v" aria-hidden="true" />}
        {guides.h && <span className="fc-guide fc-guide-h" aria-hidden="true" />}
        {data.layers.map((one, index) => (
          <div
            key={one.id}
            className={(one.id === selected ? "fc-layer fc-edit is-on" : "fc-layer fc-edit") + hoverClass(one)}
            style={boxCss(one, index)}
            onPointerDown={(event) => startDrag(event, one, "move")}
          >
            <LayerBody layer={one} images={images} />
            {one.id === selected && (
              <>
                {["nw", "ne", "sw", "se"].map((corner) => (
                  <span key={corner} className={`fc-handle fc-handle-size fc-handle-${corner}`} onPointerDown={(event) => startDrag(event, one, `resize-${corner}`)} aria-hidden="true" />
                ))}
                <span className="fc-handle fc-handle-turn" title={t("Turn")} onPointerDown={(event) => startDrag(event, one, "turn")} aria-hidden="true" />
              </>
            )}
          </div>
        ))}
        {data.layers.length === 0 && <p className="fc-empty">{t("Add a text or a picture from the bar above.")}</p>}
      </div>
      <p className="field-hint">{t("Drag to move. The four gold corners change the size (a picture keeps its proportions), the round knob turns it. Arrows move it, Delete removes it.")}</p>
    </div>
  );
}
