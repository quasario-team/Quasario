import { createElement, useEffect, useRef, useState } from "react";
import { FaXmark } from "react-icons/fa6";
import { t } from "../../i18n/i18n";
import { addBlockItem, deleteBlockItem, updateBlockItem } from "../../api/pages";
import { readApiError } from "../../api/client";
import { messageFor } from "../../lib/messages";
import { gridSettings } from "../../lib/pageTools";

// Phase 27: the picture grid board. The owner chooses columns, rows and gap, taps a "+" cell
// to put a picture there, drags a picture to another free place, drags its corner to make it
// wider / taller and taps X to remove it. Every change is saved at once.

const BLOCK_ID = (block) => block.id;

function boxOf(item, columns) {
  return {
    c: item.col_start || null,
    r: item.row_start || null,
    w: Math.min(item.col_span || 1, columns),
    h: item.row_span || 1,
  };
}

function overlaps(a, b) {
  return a.c < b.c + b.w && b.c < a.c + a.w && a.r < b.r + b.h && b.r < a.r + a.h;
}

// First free place (left to right, top to bottom) for a w x h picture.
function firstFree(boxes, columns, w, h) {
  for (let r = 1; r < 200; r += 1) {
    for (let c = 1; c + w - 1 <= columns; c += 1) {
      const probe = { c, r, w, h };
      if (!boxes.some((box) => overlaps(probe, box))) return probe;
    }
  }
  return { c: 1, r: 1, w, h };
}

// Pictures that have no place yet get one (the first free), in their order.
function withPlaces(items, columns) {
  const placed = [];
  return items.map((item) => {
    const box = boxOf(item, columns);
    if (box.c && box.r) {
      placed.push(box);
      return { ...item, box };
    }
    const spot = firstFree(placed, columns, box.w, box.h);
    placed.push(spot);
    return { ...item, box: spot, needsPlace: true };
  });
}

function NumberBox({ label, value, min, max, onChange }) {
  return (
    <label className="ge-num">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, Math.round(next))));
        }}
      />
    </label>
  );
}

export function GridEditor({ pageId, block, saving, onBlock, onSaveStyle, onError }) {
  const [grid, setGrid] = useState(() => gridSettings(block.style));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(null); // { id, mode, box }
  const boardRef = useRef(null);
  const gesture = useRef(null);

  const items = withPlaces(block.items, grid.columns);
  const extentC = items.reduce((m, it) => Math.max(m, it.box.c + it.box.w - 1), 1);
  const extentR = items.reduce((m, it) => Math.max(m, it.box.r + it.box.h - 1), 1);
  const columns = Math.max(grid.columns, extentC);
  const rows = Math.max(grid.rows, extentR);

  // Pictures that came from another style are put in their places once.
  const needs = items.some((it) => it.needsPlace);
  useEffect(() => {
    if (!needs) return;
    let cancelled = false;
    (async () => {
      let next = block;
      for (const it of withPlaces(block.items, grid.columns)) {
        if (!it.needsPlace) continue;
        try {
          const saved = await updateBlockItem(pageId, block.id, it.id, { col_start: it.box.c, row_start: it.box.r });
          next = { ...next, items: next.items.map((o) => (o.id === saved.id ? saved : o)) };
        } catch (apiError) {
          onError(messageFor(readApiError(apiError).code));
          return;
        }
        if (cancelled) return;
      }
      onBlock(next);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needs, block.id]);

  function change(changes) {
    setGrid((now) => ({ ...now, ...changes }));
    setDirty(true);
  }

  async function run(action) {
    setBusy(true);
    try {
      await action();
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
  }

  function patchItem(item, changes) {
    return run(async () => {
      const saved = await updateBlockItem(pageId, block.id, item.id, changes);
      onBlock({ ...block, items: block.items.map((o) => (o.id === saved.id ? saved : o)) });
    });
  }

  function addAt(file, c, r) {
    run(async () => {
      const added = await addBlockItem(pageId, block.id, file, { col_start: c, row_start: r });
      onBlock({ ...block, items: [...block.items, added] });
    });
  }

  function remove(item) {
    run(async () => {
      await deleteBlockItem(pageId, block.id, item.id);
      onBlock({ ...block, items: block.items.filter((o) => o.id !== item.id) });
    });
  }

  function reset() {
    run(async () => {
      let next = block;
      let col = 1;
      let row = 1;
      for (const item of block.items) {
        const saved = await updateBlockItem(pageId, block.id, item.id, {
          col_span: 1,
          row_span: 1,
          col_start: col,
          row_start: row,
        });
        next = { ...next, items: next.items.map((o) => (o.id === saved.id ? saved : o)) };
        col += 1;
        if (col > columns) {
          col = 1;
          row += 1;
        }
      }
      onBlock(next);
    });
  }

  // ---- dragging (a picture moves, its corner resizes)
  function start(event, item, mode) {
    if (busy || event.button > 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { id: item.id, mode, x: event.clientX, y: event.clientY, base: item.box, last: item.box };
    setDrag({ id: item.id, box: item.box });
  }

  function move(event) {
    const g = gesture.current;
    const board = boardRef.current;
    if (!g || !board) return;
    const width = board.clientWidth;
    const cellW = (width - (columns - 1) * grid.gap) / columns;
    const stepX = cellW + grid.gap;
    const stepY = grid.row_height + grid.gap;
    const rtl = getComputedStyle(board).direction === "rtl";
    const dc = Math.round(((event.clientX - g.x) / stepX) * (rtl ? -1 : 1));
    const dr = Math.round((event.clientY - g.y) / stepY);
    let box;
    if (g.mode === "move") {
      box = {
        ...g.base,
        c: Math.min(columns - g.base.w + 1, Math.max(1, g.base.c + dc)),
        r: Math.min(rows - g.base.h + 1, Math.max(1, g.base.r + dr)),
      };
    } else {
      box = {
        ...g.base,
        w: Math.min(columns - g.base.c + 1, Math.max(1, g.base.w + dc)),
        h: Math.min(rows - g.base.r + 1, Math.max(1, g.base.h + dr)),
      };
    }
    const others = items.filter((it) => it.id !== g.id).map((it) => it.box);
    if (others.some((other) => overlaps(box, other))) box = g.last;
    g.last = box;
    setDrag({ id: g.id, box });
  }

  function end() {
    const g = gesture.current;
    gesture.current = null;
    setDrag(null);
    if (!g) return;
    const item = items.find((it) => it.id === g.id);
    const b = g.last;
    if (!item || (b.c === g.base.c && b.r === g.base.r && b.w === g.base.w && b.h === g.base.h)) return;
    patchItem(item, { col_start: b.c, row_start: b.r, col_span: b.w, row_span: b.h });
  }

  const shown = items.map((it) => (drag && drag.id === it.id ? { ...it, box: drag.box } : it));
  const taken = shown.map((it) => it.box);
  const free = [];
  for (let r = 1; r <= rows; r += 1) {
    for (let c = 1; c <= columns; c += 1) {
      if (!taken.some((box) => overlaps({ c, r, w: 1, h: 1 }, box))) free.push({ c, r });
    }
  }

  return (
    <div className="ts ge">
      <div className="ge-settings">
        <NumberBox label={t("Columns")} value={grid.columns} min={Math.max(2, extentC)} max={6} onChange={(columns) => change({ columns })} />
        <NumberBox label={t("Rows")} value={grid.rows} min={Math.max(1, extentR)} max={12} onChange={(rows) => change({ rows })} />
        <NumberBox label={t("Gap (px)")} value={grid.gap} min={0} max={32} onChange={(gap) => change({ gap })} />
        <NumberBox label={t("Row height")} value={grid.row_height} min={60} max={320} onChange={(row_height) => change({ row_height })} />
        <NumberBox label={t("Corners")} value={grid.radius} min={0} max={40} onChange={(radius) => change({ radius })} />
      </div>

      <div
        ref={boardRef}
        className="ge-board"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gridAutoRows: `${grid.row_height}px`,
          gap: `${grid.gap}px`,
          "--gp-radius": `${grid.radius}px`,
        }}
      >
        {free.map(({ c, r }) => (
          <label
            key={`${c}-${r}`}
            className={busy ? "ge-cell is-disabled" : "ge-cell"}
            style={{ gridColumn: c, gridRow: r }}
            aria-label={t("Add a picture here")}
          >
            +
            {createElement("input", {
              type: "file",
              accept: "image/jpeg,image/png,image/webp",
              hidden: true,
              disabled: busy || block.items.length >= 30,
              onChange: (event) => {
                const file = event.target.files[0];
                event.target.value = "";
                if (file) addAt(file, c, r);
              },
            })}
          </label>
        ))}

        {shown.map((item, index) => (
          <div
            key={BLOCK_ID(item)}
            className={drag && drag.id === item.id ? "ge-tile is-dragging" : "ge-tile"}
            style={{
              gridColumn: `${item.box.c} / span ${item.box.w}`,
              gridRow: `${item.box.r} / span ${item.box.h}`,
            }}
            onPointerDown={(event) => start(event, item, "move")}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          >
            {createElement("img", { src: item.image, alt: item.title ?? "", draggable: false })}
            <span className="ge-index">{index + 1}</span>
            <button
              type="button"
              className="ge-remove"
              aria-label={t("Delete picture")}
              title={t("Delete picture")}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => remove(item)}
            >
              <FaXmark aria-hidden="true" />
            </button>
            <span
              className="ge-resize"
              role="presentation"
              title={t("Drag to resize")}
              onPointerDown={(event) => start(event, item, "resize")}
            />
          </div>
        ))}
      </div>

      <div className="pe-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || !dirty}
          onClick={async () => {
            await onSaveStyle(grid);
            setDirty(false);
          }}
        >
          {saving ? t("Saving...") : t("Save grid")}
        </button>
        <button type="button" className="btn btn-outline" disabled={busy || block.items.length === 0} onClick={reset}>
          {t("Reset")}
        </button>
      </div>
      <p className="pe-hint">{t("Tap + to add a picture, drag a picture to move it, drag its corner to resize it.")}</p>
    </div>
  );
}
