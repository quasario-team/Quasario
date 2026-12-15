import { useState } from "react";
import { ImageViewer } from "./ImageViewer";

// Phase 27: a click on a picture opens it big (Escape, a click outside or X closes it).
// One hook for a whole page: it listens on the page and opens only the pictures that match
// the selector, so pictures inside cards that open something of their own are left alone.

export function useImageViewer(selector) {
  const [picture, setPicture] = useState(null);

  function onClick(event) {
    const target = event.target;
    if (!(target instanceof HTMLImageElement) || !target.matches(selector)) return;
    event.preventDefault();
    setPicture({ src: target.currentSrc || target.src, alt: target.alt });
  }

  const viewer = picture ? <ImageViewer picture={picture} onClose={() => setPicture(null)} /> : null;
  return { onClick, viewer };
}
