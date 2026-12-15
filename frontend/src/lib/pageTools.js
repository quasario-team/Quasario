// Phase 27: small helpers of the Pages (kept apart from the components, for fast refresh).

// YouTube / Vimeo address -> the address of their player (no cookies for YouTube).
// Phase 27: the picture grid settings with their defaults.
const DEFAULT_GRID = { columns: 3, rows: 4, row_height: 100, gap: 12, radius: 16 };

export function gridSettings(style) {
  return { ...DEFAULT_GRID, ...(style ?? {}) };
}

// Phase 27: the plain (colour / gradient) look of a page background.
export function backdropCss(background) {
  const style = background?.style ?? {};
  if (background?.kind === "color" && style.color) return { background: style.color };
  if (background?.kind === "gradient" && style.colors?.length >= 2) {
    return { background: `linear-gradient(${style.angle ?? 135}deg, ${style.colors.join(", ")})` };
  }
  return null;
}

export function embedAddress(url) {
  if (!url) return null;
  try {
    const address = new URL(url);
    const host = address.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtu.be") {
      return `https://www.youtube-nocookie.com/embed/${address.pathname.slice(1)}`;
    }
    if (host === "youtube.com") {
      const id =
        address.searchParams.get("v") ||
        address.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/)?.[1];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host === "vimeo.com") {
      const id = address.pathname.match(/\/(\d+)/)?.[1];
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

// 1234567 -> "1.2 MB"
export function fileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// The colour of the small badge of a file: PDF red, Word blue, Excel green, PowerPoint orange.
export function fileKind(extension) {
  if (extension === "pdf") return "pdf";
  if (extension === "doc" || extension === "docx") return "word";
  if (["xls", "xlsx", "csv"].includes(extension)) return "excel";
  if (extension === "ppt" || extension === "pptx") return "slides";
  return "text";
}
