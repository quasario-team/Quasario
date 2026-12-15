import { createElement } from "react";
import { createPortal } from "react-dom";
import { backdropCss } from "../../lib/pageTools";

// Phase 27: the background of a page: a picture, a moving file (GIF / WebP / MP4 / WebM),
// a colour or a gradient, with a dark layer on top (dim) so the words stay readable.
// A moving file does not move for people who asked for less motion or use data saver.

function stillWanted() {
  if (typeof window === "undefined") return false;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const saver = navigator.connection?.saveData === true;
  return reduce || saver;
}

export function PageBackdrop({ background, inline = false }) {
  if (!background || background.kind === "none") return null;
  const dim = background.style?.dim ?? 0;
  const url = background.url;
  const plain = backdropCss(background);
  const video = url && /\.(mp4|webm)$/i.test(url);
  const still = stillWanted();

  let layer = null;
  if (plain) {
    layer = <div className="pp-backdrop-fill" style={plain} />;
  } else if (url && video) {
    layer = createElement("video", {
      className: "pp-backdrop-media",
      src: still ? `${url}#t=0.1` : url,
      autoPlay: !still,
      muted: true,
      loop: true,
      playsInline: true,
      preload: still ? "metadata" : "auto",
      "aria-hidden": true,
    });
  } else if (url && !(still && background.kind === "media")) {
    layer = createElement("img", { className: "pp-backdrop-media", src: url, alt: "", decoding: "async" });
  }

  const backdrop = (
    <div className="pp-backdrop" aria-hidden="true">
      {layer}
      {dim > 0 && <div className="pp-backdrop-dim" style={{ background: `rgba(0, 0, 0, ${dim / 100})` }} />}
    </div>
  );
  // On a real page it hangs on <body>, so it covers the whole window and no grey side shows.
  return inline ? backdrop : createPortal(backdrop, document.body);
}
