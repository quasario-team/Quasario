import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "../../i18n/i18n";

// value: 0 = the picture's own shape, null = free (the box is resized in any shape).
const RATIOS = [
  { key: "free", label: "Original", value: 0 },
  { key: "any", label: "Free", value: null },
  { key: "1", label: "1:1", value: 1 },
  { key: "43", label: "4:3", value: 4 / 3 },
  { key: "169", label: "16:9", value: 16 / 9 },
  { key: "34", label: "3:4", value: 3 / 4 },
];
const MIN_BOX = 48;

// The biggest box of a shape that fits the picture, a little inside its edges, in the middle.
function fitBox(dw, dh, ratio) {
  const inset = 0.9;
  let w = dw * inset;
  let h = ratio ? w / ratio : dh * inset;
  if (ratio && h > dh * inset) {
    h = dh * inset;
    w = h * ratio;
  }
  return { x: (dw - w) / 2, y: (dh - h) / 2, w, h };
}

// A window with a crop tool: the whole picture, a box with handles on its corners, the rest dimmed.
// The result is the cropped picture (a new File). round = the box is a circle (profile picture).
// frame = { ratio, round, kind, label }: the real place of the picture (shape locked).
export function ImageFramer({ file, round, frame, onDone, onCancel }) {
  const isRound = Boolean(frame?.round ?? round);
  const [url, setUrl] = useState("");
  const [size, setSize] = useState(null); // natural size of the picture
  const [ratioKey, setRatioKey] = useState(isRound ? "1" : "free");
  const [box, setBox] = useState(null); // the crop box, in screen pixels of the shown picture
  const drag = useRef(null);
  const stage = useRef(null);

  // The address of the picture is made and freed in the same effect
  // (React runs effects twice in development: a shared address would be freed too soon).
  useEffect(() => {
    const address = URL.createObjectURL(file);
    let alive = true;
    const image = new Image();
    image.onload = () => {
      if (!alive) return;
      setUrl(address);
      setSize({ w: image.naturalWidth, h: image.naturalHeight });
    };
    image.src = address;
    return () => {
      alive = false;
      URL.revokeObjectURL(address);
    };
  }, [file]);

  // The shown picture fits in a space that leaves room for the buttons.
  const maxW = Math.max(200, Math.min(440, window.innerWidth - 80));
  const maxH = Math.max(160, Math.min(380, window.innerHeight - 360));
  const shown = size ? Math.min(maxW / size.w, maxH / size.h) : 1;
  const dw = size ? size.w * shown : maxW;
  const dh = size ? size.h * shown : maxH;

  // The shape the box keeps: a locked frame, a chosen chip, the picture's own shape, or none (free).
  function ratioOf(key) {
    if (isRound) return 1;
    if (frame?.ratio) return frame.ratio;
    const chosen = RATIOS.find((item) => item.key === key);
    if (chosen.value === null) return null;
    return chosen.value || (size ? size.w / size.h : 1);
  }
  const ratio = ratioOf(ratioKey);

  useEffect(() => {
    if (size) setBox(fitBox(dw, dh, ratioOf(ratioKey)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  function changeRatio(key) {
    setRatioKey(key);
    setBox(fitBox(dw, dh, ratioOf(key)));
  }

  function clampMove(next) {
    return {
      ...next,
      x: Math.min(dw - next.w, Math.max(0, next.x)),
      y: Math.min(dh - next.h, Math.max(0, next.y)),
    };
  }

  function down(mode) {
    return (event) => {
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { mode, x: event.clientX, y: event.clientY, from: box };
    };
  }

  function move(event) {
    const d = drag.current;
    if (!d) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (d.mode === "move") {
      setBox(clampMove({ ...d.from, x: d.from.x + dx, y: d.from.y + dy }));
      return;
    }
    // A corner: the opposite corner stays where it is.
    const left = d.mode.includes("w");
    const top = d.mode.includes("n");
    const ax = left ? d.from.x + d.from.w : d.from.x;
    const ay = top ? d.from.y + d.from.h : d.from.y;
    const px = (left ? d.from.x : d.from.x + d.from.w) + dx;
    const py = (top ? d.from.y : d.from.y + d.from.h) + dy;
    const roomW = left ? ax : dw - ax;
    const roomH = top ? ay : dh - ay;
    let w = Math.abs(px - ax);
    let h = Math.abs(py - ay);
    if (ratio) {
      w = Math.max(w, h * ratio);
      w = Math.max(MIN_BOX, Math.min(w, roomW, roomH * ratio));
      h = w / ratio;
    } else {
      w = Math.max(MIN_BOX, Math.min(w, roomW));
      h = Math.max(MIN_BOX, Math.min(h, roomH));
    }
    setBox({ x: left ? ax - w : ax, y: top ? ay - h : ay, w, h });
  }

  function up() {
    drag.current = null;
  }

  function key(event) {
    const step = 8;
    const moves = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = moves[event.key];
    if (!delta || !box) return;
    event.preventDefault();
    setBox((current) => clampMove({ ...current, x: current.x + delta[0], y: current.y + delta[1] }));
  }

  async function save() {
    const bitmap = await createImageBitmap(file);
    const sx = box.x / shown;
    const sy = box.y / shown;
    const sw = box.w / shown;
    const sh = box.h / shown;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sw));
    canvas.height = Math.max(1, Math.round(sh));
    canvas.getContext("2d").drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    const type = file.type === "image/png" ? "image/png" : "image/webp";
    canvas.toBlob((blob) => {
      if (!blob) return onDone(file);
      const name = file.name.replace(/\.[^.]+$/, "") + (blob.type === "image/png" ? ".png" : ".webp");
      onDone(new File([blob], name, { type: blob.type }));
    }, type, 0.92);
  }

  // In the body, so no section of the page (transforms, scroll boxes) can cut it or cover it.
  return createPortal(
    <div className="frm-overlay" role="dialog" aria-modal="true" aria-label={t("Move and zoom")}>
      <div className="frm-box">
        <h2 className="frm-title">{t("Crop the picture")}</h2>
        <p className="field-hint">{t("Drag the box to move it, and drag a corner to change its size.")}</p>

        <div
          ref={stage}
          className="crp-stage"
          style={{ width: dw, height: dh }}
          tabIndex={0}
          onKeyDown={key}
        >
          {size && url && <img src={url} alt="" draggable={false} />}
          {box && (
            <div
              className={`crp-box${isRound ? " crp-round" : ""}`}
              style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
              onPointerDown={down("move")}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
            >
              {["nw", "ne", "sw", "se"].map((corner) => (
                <span
                  key={corner}
                  className={`crp-handle crp-${corner}`}
                  onPointerDown={down(corner)}
                  onPointerMove={move}
                  onPointerUp={up}
                  onPointerCancel={up}
                />
              ))}
            </div>
          )}
        </div>
        {frame?.label && (
          <p className="frm-place">
            {t("This is the shape of: {0}", [frame.label])}
          </p>
        )}

        {!isRound && !frame?.ratio && (
          <div className="frm-ratios" role="group" aria-label={t("Frame shape")}>
            {RATIOS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={item.key === ratioKey ? "frm-ratio is-on" : "frm-ratio"}
                aria-pressed={item.key === ratioKey}
                onClick={() => changeRatio(item.key)}
              >
                {item.key === "free" ? t("Original") : item.key === "any" ? t("Free") : item.label}
              </button>
            ))}
          </div>
        )}

        <div className="frm-actions">
          <button className="btn btn-outline" type="button" onClick={onCancel}>
            {t("Cancel")}
          </button>
          <button className="btn btn-outline" type="button" onClick={() => onDone(file)}>
            {t("Use as it is")}
          </button>
          <button className="btn btn-primary" type="button" onClick={save} disabled={!box}>
            {t("Done")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
