import { Fragment, useEffect, useRef, useState } from "react";

// Phase 26: cards of different heights in columns (the Pinterest look).
// items = [{ key, node, weight }]: weight = how tall the card is (about; only to balance the columns).
// Each card goes to the shortest column so far. A card never moves when more cards are added
// at the end, so the endless scroll does not make the page jump.
const COLUMN_WIDTH = 250;

function columnsFor(width) {
  return Math.max(2, Math.min(5, Math.floor(width / COLUMN_WIDTH)));
}

export function Masonry({ items, className = "" }) {
  const box = useRef(null);
  const [count, setCount] = useState(() =>
    columnsFor(Math.min(window.innerWidth, 1440)),
  );

  useEffect(() => {
    const element = box.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => {
      setCount(columnsFor(element.clientWidth));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const columns = Array.from({ length: count }, () => ({ height: 0, items: [] }));
  items.forEach((item) => {
    const shortest = columns.reduce((a, b) => (b.height < a.height ? b : a));
    shortest.items.push(item);
    shortest.height += item.weight;
  });

  return (
    <div ref={box} className={`masonry ${className}`.trim()}>
      {columns.map((column, index) => (
        <div className="masonry-column" key={index}>
          {column.items.map((item) => (
            <Fragment key={item.key}>{item.node}</Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}
