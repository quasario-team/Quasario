// Phase 26: the icon of Events: one big four-pointed star and two small ones (the sparkles shape).
// It takes the colour of the text around it (currentColor), like the other icons.

// A four-pointed star with curved sides, centred on (x, y), tip distance r.
function star(x, y, r) {
  const a = (0.1 * r).toFixed(2);
  const b = (0.38 * r).toFixed(2);
  const p = (dx, dy) => `${(x + Number(dx)).toFixed(2)} ${(y + Number(dy)).toFixed(2)}`;
  return [
    `M ${p(0, -r)}`,
    `C ${p(a, -b)} ${p(b, -a)} ${p(r, 0)}`,
    `C ${p(b, a)} ${p(a, b)} ${p(0, r)}`,
    `C ${p(-a, b)} ${p(-b, a)} ${p(-r, 0)}`,
    `C ${p(-b, -a)} ${p(-a, -b)} ${p(0, -r)}`,
    "Z",
  ].join(" ");
}

const PATH = [star(9.5, 13.5, 9.5), star(19.2, 4.8, 3.8), star(18.6, 19.4, 3.6)].join(" ");

export function SparklesIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="currentColor"
      aria-hidden="true"
      {...props}
    >
      <path d={PATH} />
    </svg>
  );
}
