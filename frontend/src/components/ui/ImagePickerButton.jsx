import { createElement, useState } from "react";
import { t } from "../../i18n/i18n";
import { prepareImage } from "../../lib/imageTools";
import { ImageFramer } from "./ImageFramer";

// Pictures for chat and ID cards are never cropped.
const NO_FRAME = ["chat", "idCard"];

// A button that opens the "choose a picture" window of the computer / phone.
// It is a label that holds a hidden file box: clicking the label opens the box.
// multiple = choose several pictures at once: onPick gets an array of files.
// preset = how the picture is cleaned and made smaller before upload (imageTools.js).
export function ImagePickerButton({
  label,
  onPick,
  disabled,
  multiple = false,
  preset = "photo",
  frame, // optional { ratio, round, kind, label }: the real place of the picture
}) {
  const [preparing, setPreparing] = useState(false);
  const [framing, setFraming] = useState(null); // { file, resolve }

  function askFrame(file) {
    return new Promise((resolve) => setFraming({ file, resolve }));
  }
  const hiddenBox = createElement("input", {
    type: "file",
    accept: "image/jpeg,image/png,image/webp",
    hidden: true,
    disabled: disabled || preparing,
    multiple,
    onChange: async (event) => {
      const files = Array.from(event.target.files);
      // Empty the box, so choosing the same file again still works.
      event.target.value = "";
      if (files.length === 0) return;
      // No metadata, not bigger than the preset (phase 26).
      setPreparing(true);
      const clean = await Promise.all(
        files.map((file) => prepareImage(file, preset)),
      );
      setPreparing(false);
      // Move and zoom each picture inside its frame (phase 28). null = cancelled.
      const framed = [];
      for (const file of clean) {
        const canCrop = file.type.startsWith("image/") && !NO_FRAME.includes(preset);
        const result = canCrop ? await askFrame(file) : file;
        if (result) framed.push(canCrop && result !== file ? await prepareImage(result, preset) : result);
      }
      if (framed.length === 0) return;
      onPick(multiple ? framed : framed[0]);
    },
  });

  return (
    <>
      <label
        className={
          disabled || preparing ? "btn btn-outline is-disabled" : "btn btn-outline"
        }
      >
        {preparing ? t("Preparing the picture...") : label}
        {hiddenBox}
      </label>
      {framing && (
        <ImageFramer
          file={framing.file}
          round={preset === "avatar"}
          frame={frame}
          onDone={(result) => {
            framing.resolve(result);
            setFraming(null);
          }}
          onCancel={() => {
            framing.resolve(null);
            setFraming(null);
          }}
        />
      )}
    </>
  );
}
