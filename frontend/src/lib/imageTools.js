// Phase 26: every picture is cleaned and made smaller IN THE BROWSER before it is uploaded.
// Drawing it again on a canvas keeps only the pixels: the metadata (EXIF: GPS place, phone
// model, date, owner...) and the colour profile are gone. The phone rotation is applied first,
// so the picture is not turned on its side.

const MB = 1024 * 1024;

// size = the longest side in pixels, maxBytes = the biggest file, format = what Laravel accepts there.
const IMAGE_PRESETS = {
  // The round profile picture.
  avatar: { size: 512, maxBytes: 1 * MB, format: "image/webp" },
  // The big picture of the cards on Home and Events, the cover, the event pictures.
  card: { size: 1600, maxBytes: 5 * MB, format: "image/webp" },
  // Gallery, place photo, endorsement pictures, job field picture.
  photo: { size: 1920, maxBytes: 5 * MB, format: "image/webp" },
  // A picture in a chat message (Laravel accepts JPG / PNG / PDF there).
  chat: { size: 1920, maxBytes: 5 * MB, format: "image/jpeg" },
  // The ID card photo: bigger, so the text stays readable (Laravel accepts JPG / PNG).
  idCard: { size: 2560, maxBytes: 5 * MB, format: "image/jpeg" },
};

const QUALITIES = [0.86, 0.78, 0.7, 0.6, 0.5];

function readBitmap(file) {
  // "from-image" = turn it the way the phone took it (then the EXIF rotation is not needed).
  return createImageBitmap(file, { imageOrientation: "from-image" }).catch(() =>
    createImageBitmap(file),
  );
}

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

// Draws the picture at most `side` pixels long; JPEG gets a white background (no transparency).
function draw(bitmap, side, type) {
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (type === "image/jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function fileName(original, type) {
  const base = (original || "picture").replace(/\.[^.]+$/, "") || "picture";
  return `${base}.${type === "image/webp" ? "webp" : "jpg"}`;
}

// Returns a NEW clean file (no metadata, at most the size of the preset).
// Not a picture (a PDF) = returned as it is. A picture the browser cannot read = returned
// as it is too, and Laravel checks it.
export async function prepareImage(file, presetName = "photo") {
  if (!file || !file.type.startsWith("image/")) return file;
  const preset = IMAGE_PRESETS[presetName] ?? IMAGE_PRESETS.photo;

  let bitmap;
  try {
    bitmap = await readBitmap(file);
  } catch {
    return file;
  }

  try {
    let side = preset.size;
    let type = preset.format;
    for (let round = 0; round < 4; round++) {
      let canvas = draw(bitmap, side, type);
      for (const quality of QUALITIES) {
        let blob = await canvasBlob(canvas, type, quality);
        // An old browser that cannot write WebP gives PNG: use JPEG then.
        if (blob && blob.type !== type) {
          type = "image/jpeg";
          canvas = draw(bitmap, side, type);
          blob = await canvasBlob(canvas, type, quality);
        }
        if (blob && blob.size <= preset.maxBytes) {
          return new File([blob], fileName(file.name, type), {
            type,
            lastModified: Date.now(),
          });
        }
      }
      side = Math.round(side * 0.8); // still too big: a little smaller, and again
    }
    return file;
  } finally {
    bitmap.close?.();
  }
}
