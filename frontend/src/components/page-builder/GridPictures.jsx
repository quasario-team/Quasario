import { createElement } from "react";
import { gridSettings } from "../../lib/pageTools";

// Phase 27: the picture grid as a visitor sees it. Every picture sits in the cell the owner
// chose and spans the columns / rows he gave it. The words are under each picture.

export function GridPictures({ items, style }) {
  const g = gridSettings(style);
  return (
    <div
      className="gp"
      style={{
        "--gp-cols": g.columns,
        "--gp-row": `${g.row_height}px`,
        "--gp-gap": `${g.gap}px`,
        "--gp-radius": `${g.radius}px`,
      }}
    >
      {items.map((item) => {
        const w = Math.min(item.col_span || 1, g.columns);
        const placed = item.col_start && item.row_start;
        return (
          <figure
            key={item.id}
            className="gp-item"
            style={{
              gridColumn: placed ? `${item.col_start} / span ${w}` : `span ${w}`,
              gridRow: placed ? `${item.row_start} / span ${item.row_span || 1}` : `span ${item.row_span || 1}`,
            }}
          >
            <div className="gp-pic">
              {createElement("img", {
                src: item.image,
                alt: item.title ?? "",
                loading: "lazy",
                decoding: "async",
                draggable: false,
              })}
            </div>
            {(item.title || item.price) && (
              <figcaption className="gp-words">
                {item.title && (
                  <span className="gp-title" dir="auto">
                    {item.title}
                  </span>
                )}
                {item.price && (
                  <span className="gp-label" dir="auto">
                    {item.price}
                  </span>
                )}
              </figcaption>
            )}
          </figure>
        );
      })}
    </div>
  );
}
