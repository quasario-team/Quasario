import { createElement, useEffect, useState } from "react";
import {
  FaArrowDown,
  FaArrowUp,
  FaChartSimple,
  FaCircleQuestion,
  FaCopy,
  FaDesktop,
  FaEye,
  FaEyeSlash,
  FaFolderPlus,
  FaGear,
  FaGripVertical,
  FaImages,
  FaLayerGroup,
  FaLink,
  FaMinus,
  FaMobileScreenButton,
  FaMusic,
  FaPalette,
  FaParagraph,
  FaPlus,
  FaTabletScreenButton,
  FaTags,
  FaTrashCan,
  FaVideo,
  FaWandMagicSparkles,
  FaXmark,
} from "react-icons/fa6";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { readApiError } from "../../api/client";
import {
  addBlock,
  addBlockItem,
  addFile,
  addFolder,
  copyBlock,
  deleteBlock,
  deleteBlockItem,
  deleteFile,
  deleteFolder,
  getMyPage,
  renameFolder,
  reorderBlocks,
  updateBlock,
  updateBlockItem,
  updatePage,
} from "../../api/pages";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { GridEditor } from "../../components/page-builder/GridEditor";
import { ImagePickerButton } from "../../components/ui/ImagePickerButton";
import { FileBox, PageBlock } from "../../components/page-builder/PageBlocks";
import { PageBackdrop } from "../../components/page-builder/PageBackdrop";
import { ShareDialog } from "../../components/profile/ShareDialog";
import { CoverEditor } from "../../components/page-builder/builder/CoverLayers";
import { EventStrip } from "../../components/page-builder/builder/EventStrip";
import { indexTitle } from "../../components/page-builder/builder/indexTitle";
import { SiteFooter, SiteHeader } from "../../components/page-builder/builder/SiteChrome";
import { ButtonForm, DividerForm, RowsForm } from "../../components/page-builder/builder/ElementForms";
import { simpleElements } from "../../components/page-builder/builder/templates";
import { CanvasEditor } from "../../components/page-builder/builder/FreeCanvas";
import { defaultCanvas } from "../../components/page-builder/builder/canvasTools";
import { PageLookEditor } from "../../components/page-builder/PageLookEditor";
import { ThemeEditor } from "../../components/page-builder/ThemeEditor";
import { PageBackgroundEditor } from "../../components/page-builder/PageBackgroundEditor";
import { BlockLookEditor } from "../../components/page-builder/BlockLookEditor";
import { lookProps, themeProps } from "../../lib/pageTheme";
import { PriceEditor } from "../../components/profile/PriceEditor";
import { embedAddress, fileKind, fileSize } from "../../lib/pageTools";
import { TextArea } from "../../components/ui/TextArea";
import { TextStyleEditor } from "../../components/page-builder/TextStyleEditor";
import { TextInput } from "../../components/ui/TextInput";
import { t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";

// The same rules as Laravel (PageBlock, PageFile).
const MAX_BYTES = 20 * 1024 * 1024; // 20 MB for a video or a file
const FILE_TYPES = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv";
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const AUDIO_ACCEPT = ".mp3,.wav,.ogg,.m4a,.aac,audio/*";
const AUDIO_EXTENSIONS = ["mp3", "wav", "ogg", "m4a", "aac"];

function isSound(file) {
  const extension = file.name.split(".").pop().toLowerCase();
  return file.type.startsWith("audio/") || AUDIO_EXTENSIONS.includes(extension);
}

const TEXT_LAYOUTS = [
  ["normal", "Paragraph"],
  ["heading", "Heading"],
  ["quote", "Quote"],
];
// The old styles (gallery, products, services, big pictures, slider) still show on old pages
// but are no longer offered here.
const IMAGE_LAYOUTS = [
  ["cards", "Story cards"],
  ["mirror", "Reflective Card"],
  ["flip", "Flip cards"],
  ["accordion", "Accordion"],
  ["layoutgrid", "Layout grid"],
  ["circular", "Circular gallery"],
  ["superflow", "Super flow"],
];
const CATEGORY_LAYOUTS = ["grid", "cards", "mirror", "flip", "accordion", "flex", "layoutgrid", "circular", "superflow"];

function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// A row of small buttons where one is chosen (layout, animation ...).
function Chips({ label, options, value, onChange, disabled }) {
  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className="pe-chips" role="group" aria-label={label}>
        {options.map(([key, name]) => (
          <button
            key={key}
            type="button"
            className={value === key ? "pe-chip is-on" : "pe-chip"}
            aria-pressed={value === key}
            disabled={disabled}
            onClick={() => value !== key && onChange(key)}
          >
            {t(name)}
          </button>
        ))}
      </div>
    </div>
  );
}

// A hidden file box behind a button (videos and documents; pictures use ImagePickerButton).
function FileButton({ label, accept, onPick, disabled }) {
  const box = createElement("input", {
    type: "file",
    accept,
    hidden: true,
    disabled,
    onChange: (event) => {
      const file = event.target.files[0];
      event.target.value = "";
      if (file) onPick(file);
    },
  });
  return (
    <label className={disabled ? "btn btn-outline is-disabled" : "btn btn-outline"}>
      {label}
      {box}
    </label>
  );
}

function TextBlockForm({ pageId, block, onSaved, onError }) {
  const [body, setBody] = useState(block.body ?? "");
  const [saving, setSaving] = useState(false);

  async function save(changes) {
    setSaving(true);
    try {
      onSaved(await updateBlock(pageId, block.id, changes));
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setSaving(false);
  }

  return (
    <>
      <Chips
        label={t("Style")}
        options={TEXT_LAYOUTS}
        value={block.layout}
        disabled={saving}
        onChange={(layout) => save({ layout })}
      />
      <TextArea
        id={`body-${block.id}`}
        label={t("Text")}
        maxLength={10000}
        rows={block.layout === "heading" ? 2 : 6}
        value={body}
        onChange={setBody}
      />
      <div className="pe-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || !body.trim() || body === block.body}
          onClick={() => save({ body })}
        >
          {saving ? t("Saving...") : t("Save text")}
        </button>
      </div>
      <TextStyleEditor
        key={block.id}
        initial={block.style}
        sample={body}
        layout={block.layout}
        saving={saving}
        onSave={(style) => save({ style })}
      />
    </>
  );
}

function ItemForm({ pageId, blockId, item, showPrice, priceLabel = "Price", onSaved, onDelete, onError }) {
  const [words, setWords] = useState({
    title: item.title ?? "",
    text: item.text ?? "",
    price: item.price ?? "",
  });
  const [saving, setSaving] = useState(false);
  const changed =
    words.title !== (item.title ?? "") ||
    words.text !== (item.text ?? "") ||
    words.price !== (item.price ?? "");

  async function save() {
    setSaving(true);
    try {
      onSaved(
        await updateBlockItem(pageId, blockId, item.id, {
          title: words.title || null,
          text: words.text || null,
          price: words.price || null,
        }),
      );
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setSaving(false);
  }

  return (
    <div className="pe-item">
      <div className="pe-item-photo">
        <Photo url={item.image} alt={item.title ?? ""} />
        <button
          type="button"
          className="gallery-delete"
          onClick={onDelete}
          aria-label={t("Delete picture")}
          title={t("Delete picture")}
        >
          ×
        </button>
      </div>
      <TextInput
        id={`title-${item.id}`}
        label={t("Title")}
        maxLength={100}
        value={words.title}
        onChange={(title) => setWords((now) => ({ ...now, title }))}
      />
      <TextInput
        id={`text-${item.id}`}
        label={t("Description")}
        maxLength={500}
        value={words.text}
        onChange={(text) => setWords((now) => ({ ...now, text }))}
      />
      {showPrice && (
        <TextInput
          id={`price-${item.id}`}
          label={t(priceLabel)}
          maxLength={50}
          value={words.price}
          onChange={(price) => setWords((now) => ({ ...now, price }))}
        />
      )}
      {changed && (
        <button type="button" className="btn btn-primary btn-small" disabled={saving} onClick={save}>
          {saving ? t("Saving...") : t("Save")}
        </button>
      )}
    </div>
  );
}

function ImagesBlockForm({ pageId, block, onSaved, onError }) {
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0); // pictures still going up

  async function save(changes) {
    setSaving(true);
    try {
      onSaved(await updateBlock(pageId, block.id, changes));
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setSaving(false);
  }

  async function handlePick(files) {
    let items = block.items;
    setUploading(files.length);
    // One after the other, so the order stays the order the owner chose.
    for (const file of files) {
      try {
        const added = await addBlockItem(pageId, block.id, file);
        items = [...items, added];
        onSaved({ ...block, items });
      } catch (apiError) {
        onError(messageFor(readApiError(apiError).code));
        break;
      }
      setUploading((left) => left - 1);
    }
    setUploading(0);
  }

  async function handleDelete(item) {
    try {
      await deleteBlockItem(pageId, block.id, item.id);
      onSaved({ ...block, items: block.items.filter((other) => other.id !== item.id) });
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
  }

  const isFull = block.items.length >= 30;

  return (
    <>
      <Chips
        label={t("How the pictures are shown")}
        options={IMAGE_LAYOUTS}
        value={block.layout}
        disabled={saving}
        onChange={(layout) => save({ layout })}
      />
      {block.layout === "grid" && (
        <GridEditor
          key={block.id}
          pageId={pageId}
          block={block}
          saving={saving}
          onBlock={onSaved}
          onSaveStyle={(style) => save({ style })}
          onError={onError}
        />
      )}
      {block.items.length > 0 && (
        <div className="pe-items">
          {block.items.map((item) => (
            <ItemForm
              key={item.id}
              pageId={pageId}
              blockId={block.id}
              item={item}
              showPrice={["products", "services", ...CATEGORY_LAYOUTS].includes(block.layout)}
              priceLabel={CATEGORY_LAYOUTS.includes(block.layout) ? "Price or category" : "Price"}
              onError={onError}
              onDelete={() => handleDelete(item)}
              onSaved={(saved) =>
                onSaved({
                  ...block,
                  items: block.items.map((other) => (other.id === saved.id ? saved : other)),
                })
              }
            />
          ))}
        </div>
      )}
      <div className="pe-actions">
        <ImagePickerButton
          label={
            uploading > 0
              ? t("Uploading {0}...", [uploading])
              : isFull
                ? t("This block is full (30 pictures)")
                : t("Add pictures")
          }
          multiple
          preset="photo"
          disabled={uploading > 0 || isFull}
          onPick={handlePick}
        />
      </div>
    </>
  );
}

function VideoBlockForm({ pageId, block, onSaved, onError }) {
  const [url, setUrl] = useState(block.video_url ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!embedAddress(url)) {
      onError(messageFor("notAVideoLink"));
      return;
    }
    setSaving(true);
    try {
      onSaved(await updateBlock(pageId, block.id, { video_url: url }));
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setSaving(false);
  }

  return (
    <>
      <PageBlock block={block} />
      <TextInput
        id={`video-${block.id}`}
        label={t("YouTube or Vimeo link")}
        type="url"
        maxLength={500}
        placeholder="https://www.youtube.com/watch?v=..."
        value={url}
        onChange={setUrl}
      />
      <div className="pe-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || !url || url === block.video_url}
          onClick={save}
        >
          {saving ? t("Saving...") : t("Save link")}
        </button>
      </div>
    </>
  );
}

function AudioBlockForm({ pageId, block, onSaved, onError }) {
  const [name, setName] = useState(block.body ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      onSaved(await updateBlock(pageId, block.id, { body: name }));
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setSaving(false);
  }

  return (
    <>
      <PageBlock block={block} />
      <TextInput
        id={`sound-${block.id}`}
        label={t("Sound name")}
        maxLength={200}
        value={name}
        onChange={setName}
      />
      <div className="pe-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving || !name.trim() || name === (block.body ?? "")}
          onClick={save}
        >
          {saving ? t("Saving...") : t("Save")}
        </button>
      </div>
    </>
  );
}

const TYPE_NAMES = {
  text: "Text",
  images: "Pictures",
  video: "Video",
  audio: "Sound",
  prices: "Prices",
  button: "Button",
  divider: "Divider",
  faq: "Questions",
  stats: "Numbers",
  canvas: "Free block",
};
const TYPE_ICONS = {
  text: <FaParagraph aria-hidden="true" />,
  images: <FaImages aria-hidden="true" />,
  video: <FaVideo aria-hidden="true" />,
  audio: <FaMusic aria-hidden="true" />,
  prices: <FaTags aria-hidden="true" />,
  button: <FaLink aria-hidden="true" />,
  divider: <FaMinus aria-hidden="true" />,
  faq: <FaCircleQuestion aria-hidden="true" />,
  stats: <FaChartSimple aria-hidden="true" />,
  canvas: <FaWandMagicSparkles aria-hidden="true" />,
};

// A short name of a block for the layers list.
function blockName(block) {
  const words = String(block.body ?? block.prices?.heading ?? block.prices?.rows?.[0]?.label ?? "")
    .replace(/<[^>]+>/g, "")
    .trim();
  return words ? words.slice(0, 40) : t(TYPE_NAMES[block.type]);
}

// "Add" tab: ready sections, single elements, and a video or a sound (uploaded as they are).
function BlockLibrary({ busy, insertAt, onCancelInsert, onAdd, onAddFile, onError }) {
  const [videoUrl, setVideoUrl] = useState("");

  // The file goes up exactly as it is (no shrinking); only the size limit is checked.
  function addAsItIs(file, make) {
    if (file.size > MAX_BYTES) {
      onError(messageFor("fileTooBig"));
      return;
    }
    onAddFile(make(), file);
  }

  function pickVideo(file) {
    if (!VIDEO_TYPES.includes(file.type)) {
      onError(messageFor("notAVideo"));
      return;
    }
    addAsItIs(file, () => ({ type: "video" }));
  }

  function pickSound(file) {
    if (!isSound(file)) {
      onError(messageFor("notASound"));
      return;
    }
    const name = file.name.replace(/\.[^.]+$/, "").slice(0, 200);
    addAsItIs(file, () => ({ type: "audio", body: name }));
  }

  const disabled = busy;

  const hues = { heading: "#8390FA", text: "#8390FA", quote: "#C084FC", button: "#34D399", pictures: "#F472B6", prices: "#FACC15", faq: "#38BDF8", stats: "#FB923C", divider: "#94A3B8" };

  return (
    <div className="bd-library">
      {insertAt !== null && (
        <p className="bd-insert-note">
          {t("New sections go after section {0}.", [insertAt])}
          <button type="button" className="btn btn-outline btn-small" onClick={onCancelInsert}>
            {t("Add at the end")}
          </button>
        </p>
      )}

      <h3 className="bd-h">{t("Choose how to build")}</h3>
      <div className="bd-modes">
        <button type="button" className="bd-mode bd-mode-free" disabled={disabled} onClick={() => onAdd([{ type: "canvas", data: defaultCanvas() }])}>
          <span className="bd-mode-art bd-mode-art-free" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <strong>{t("Free block")}</strong>
          <small>{t("Put pictures and words anywhere, then move, resize and turn them.")}</small>
          <span className="bd-mode-go" aria-hidden="true">
            <FaPlus />
          </span>
        </button>
        <button type="button" className="bd-mode bd-mode-ready" onClick={() => document.getElementById("bd-ready")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
          <span className="bd-mode-art bd-mode-art-ready" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <strong>{t("Ready block")}</strong>
          <small>{t("Designed by Quasario: picture styles with motion, prices, questions, numbers.")}</small>
          <span className="bd-mode-go" aria-hidden="true">
            <FaLayerGroup />
          </span>
        </button>
      </div>

      <h3 className="bd-h" id="bd-ready">
        {t("Ready elements")}
      </h3>
      <div className="bd-elements">
        {simpleElements().map((element) => (
          <button key={element.key} type="button" className="bd-element" disabled={disabled} onClick={() => onAdd([element.block])} style={{ "--hue": hues[element.key] }}>
            <span className="bd-element-icon">{TYPE_ICONS[element.block.type]}</span>
            <span className="bd-element-name">{element.name}</span>
          </button>
        ))}
      </div>

      <h3 className="bd-h">{t("Video and sound")}</h3>
      <div className="bd-media">
        <div className="bd-link">
          <input
            id="bd-video-url"
            className="input"
            type="url"
            maxLength={500}
            placeholder={t("Paste a YouTube or Vimeo link")}
            value={videoUrl}
            onChange={(event) => setVideoUrl(event.target.value)}
            dir="ltr"
            aria-label={t("YouTube or Vimeo link")}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={disabled || !videoUrl}
            onClick={() => {
              if (!embedAddress(videoUrl)) {
                onError(messageFor("notAVideoLink"));
                return;
              }
              onAdd([{ type: "video", video_url: videoUrl }]);
              setVideoUrl("");
            }}
          >
            {t("Add link")}
          </button>
        </div>
        <div className="bd-uploads">
          <label className={disabled ? "bd-upload is-disabled" : "bd-upload"}>
            <FaVideo aria-hidden="true" />
            <strong>{t("Upload a video")}</strong>
            <small>MP4 · WEBM · MOV</small>
            {createElement("input", {
              type: "file",
              accept: "video/mp4,video/webm,video/quicktime",
              hidden: true,
              disabled,
              onChange: (event) => {
                const file = event.target.files[0];
                event.target.value = "";
                if (file) pickVideo(file);
              },
            })}
          </label>
          <label className={disabled ? "bd-upload is-disabled" : "bd-upload"}>
            <FaMusic aria-hidden="true" />
            <strong>{t("Upload a sound")}</strong>
            <small>MP3 · WAV · M4A</small>
            {createElement("input", {
              type: "file",
              accept: AUDIO_ACCEPT,
              hidden: true,
              disabled,
              onChange: (event) => {
                const file = event.target.files[0];
                event.target.value = "";
                if (file) pickSound(file);
              },
            })}
          </label>
        </div>
        <p className="field-hint">{t("Videos and sounds are uploaded exactly as they are, up to 20 MB each.")}</p>
      </div>
    </div>
  );
}

function FolderCard({ pageId, folder, onChange, onDelete, onError }) {
  const [name, setName] = useState(folder.name);
  const [busy, setBusy] = useState(false);

  async function rename() {
    setBusy(true);
    try {
      onChange(await renameFolder(pageId, folder.id, name.trim()));
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
  }

  async function upload(file) {
    const extension = file.name.split(".").pop().toLowerCase();
    if (!FILE_TYPES.split(",").includes(`.${extension}`)) {
      onError(messageFor("notADocument"));
      return;
    }
    if (file.size > MAX_BYTES) {
      onError(messageFor("fileTooBig"));
      return;
    }
    setBusy(true);
    try {
      const added = await addFile(pageId, folder.id, file);
      onChange({ ...folder, files: [...folder.files, added] });
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
  }

  async function remove(file) {
    try {
      await deleteFile(pageId, folder.id, file.id);
      onChange({ ...folder, files: folder.files.filter((other) => other.id !== file.id) });
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
  }

  return (
    <div className="pe-folder">
      <div className="pe-folder-head">
        <TextInput
          id={`folder-${folder.id}`}
          label={t("Folder name")}
          maxLength={100}
          value={name}
          onChange={setName}
        />
        {name.trim() && name !== folder.name && (
          <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={rename}>
            {t("Save")}
          </button>
        )}
        <button
          type="button"
          className="icon-button pe-delete"
          onClick={onDelete}
          aria-label={t("Delete folder")}
          title={t("Delete folder")}
        >
          <FaTrashCan aria-hidden="true" />
        </button>
      </div>
      <ul className="pe-files">
        {folder.files.map((file) => (
          <li className="pe-file" key={file.id}>
            <span className={`pb-file-badge is-${fileKind(file.extension)}`}>{file.extension}</span>
            <span className="pb-file-name" dir="auto">
              {file.name}
            </span>
            <span className="pb-file-size">{fileSize(file.size)}</span>
            <button
              type="button"
              className="icon-button pe-delete"
              onClick={() => remove(file)}
              aria-label={t("Delete file")}
              title={t("Delete file")}
            >
              <FaTrashCan aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <FileButton
        label={busy ? t("Uploading...") : t("Add a file (PDF, Word, Excel ...)")}
        accept={FILE_TYPES}
        disabled={busy}
        onPick={upload}
      />
    </div>
  );
}

function FileBoxEditor({ page, onPage, onError }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  async function toggle() {
    setBusy(true);
    try {
      onPage(await updatePage(page.id, { has_file_box: !page.has_file_box }));
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
  }

  async function add(event) {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const folder = await addFolder(page.id, name.trim());
      onPage({ ...page, folders: [...page.folders, folder] });
      setName("");
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
  }

  async function remove() {
    setBusy(true);
    try {
      await deleteFolder(page.id, toDelete.id);
      onPage({ ...page, folders: page.folders.filter((other) => other.id !== toDelete.id) });
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
    setToDelete(null);
  }

  return (
    <section className="panel">
      <div className="pe-box-head">
        <h2>{t("File box")}</h2>
        <button
          type="button"
          className={page.has_file_box ? "pe-switch is-on" : "pe-switch"}
          role="switch"
          aria-checked={page.has_file_box}
          disabled={busy}
          onClick={toggle}
        >
          <span className="pe-switch-knob" />
          <span>{page.has_file_box ? t("On") : t("Off")}</span>
        </button>
      </div>
      <p className="field-hint">
        {t("One file box per page: make folders and put PDF, Word or Excel files in them. Visitors can download them.")}
      </p>

      {page.has_file_box && (
        <>
          {page.folders.map((folder) => (
            <FolderCard
              key={folder.id}
              pageId={page.id}
              folder={folder}
              onError={onError}
              onDelete={() => setToDelete(folder)}
              onChange={(saved) =>
                onPage({
                  ...page,
                  folders: page.folders.map((other) => (other.id === saved.id ? saved : other)),
                })
              }
            />
          ))}
          <form className="pe-new" onSubmit={add} noValidate>
            <TextInput
              id="new-folder"
              label={t("New folder")}
              placeholder={t("e.g. Price lists")}
              maxLength={100}
              value={name}
              onChange={setName}
            />
            <button className="btn btn-outline" type="submit" disabled={busy || !name.trim()}>
              <FaFolderPlus aria-hidden="true" /> {t("Add folder")}
            </button>
          </form>
        </>
      )}

      {toDelete && (
        <ConfirmDialog
          title={t("Delete this folder?")}
          text={t("All the files inside it will be deleted too.")}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={busy}
          onCancel={() => setToDelete(null)}
          onConfirm={remove}
        />
      )}
    </section>
  );
}

const DEVICES = [
  ["desktop", "Computer", <FaDesktop key="d" aria-hidden="true" />],
  ["tablet", "Tablet", <FaTabletScreenButton key="t" aria-hidden="true" />],
  ["phone", "Phone", <FaMobileScreenButton key="p" aria-hidden="true" />],
];
const TABS = [
  ["add", "Add", <FaPlus key="a" aria-hidden="true" />],
  ["layers", "Sections", <FaLayerGroup key="l" aria-hidden="true" />],
  ["design", "Design", <FaPalette key="d" aria-hidden="true" />],
  ["page", "Page", <FaGear key="g" aria-hidden="true" />],
];

// What a block shows in the builder when it has nothing to show yet.
function EmptyBlock({ block }) {
  if (block.type === "images" && block.items.length === 0) {
    return (
      <div className="bd-empty">
        <FaImages aria-hidden="true" /> {t("Pictures: add them in the panel")}
      </div>
    );
  }
  return null;
}

// The form of the selected block (the right panel).
function IndexTitleField({ pageId, block, onSaved, onError }) {
  const [value, setValue] = useState(block.look?.nav ?? "");
  const [busy, setBusy] = useState(false);
  const own = String(block.look?.nav ?? "");
  const auto = block.type === "text" && block.layout === "heading";

  async function save() {
    const next = value.trim();
    if (next === own) return;
    setBusy(true);
    try {
      onSaved(await updateBlock(pageId, block.id, { look: { ...(block.look ?? {}), nav: next } }));
    } catch (apiError) {
      onError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
  }

  return (
    <label className="ef-field ix-field">
      <span className="label">{t("Title in the page index")}</span>
      <input
        className="input"
        maxLength={40}
        value={value}
        disabled={busy}
        placeholder={auto ? t("Same as the heading") : t("Leave empty to keep it out of the index")}
        onChange={(event) => setValue(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        dir="auto"
      />
      <span className="field-hint">{t("It shows in the bar at the top of the page, and visitors tap it to jump here.")}</span>
    </label>
  );
}

function BlockInspector({ page, block, onSaved, onClose, onError }) {
  const [partChoice, setPart] = useState("content");
  const noLook = block.type === "images";
  const part = noLook ? "content" : partChoice;
  return (
    <aside className="bd-inspector is-open" aria-label={t("Section settings")}>
      <div className="bd-inspector-head">
        <span className="bd-inspector-title">
          {TYPE_ICONS[block.type]} {t(TYPE_NAMES[block.type])}
        </span>
        <button type="button" className="icon-button" onClick={onClose} aria-label={t("Close")}>
          <FaXmark aria-hidden="true" />
        </button>
      </div>
      {!noLook && <div className="bd-subtabs" role="tablist">
        {[["content", "Content"], ["look", "Section look"]].map(([key, name]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={part === key}
            className={part === key ? "bd-subtab is-on" : "bd-subtab"}
            onClick={() => setPart(key)}
          >
            {t(name)}
          </button>
        ))}
      </div>}
      <div className="bd-inspector-body" key={block.id}>
        <IndexTitleField pageId={page.id} block={block} onSaved={onSaved} onError={onError} />
        {part === "look" && <BlockLookEditor pageId={page.id} block={block} onSaved={onSaved} onError={onError} />}
        {part === "content" && (
          <>
            {block.type === "text" && <TextBlockForm pageId={page.id} block={block} onSaved={onSaved} onError={onError} />}
            {block.type === "images" && <ImagesBlockForm pageId={page.id} block={block} onSaved={onSaved} onError={onError} />}
            {block.type === "video" && <VideoBlockForm pageId={page.id} block={block} onSaved={onSaved} onError={onError} />}
            {block.type === "prices" && <PriceEditor pageId={page.id} block={block} onSaved={onSaved} onError={onError} />}
            {block.type === "audio" && <AudioBlockForm pageId={page.id} block={block} onSaved={onSaved} onError={onError} />}
            {block.type === "button" && <ButtonForm pageId={page.id} block={block} onSaved={onSaved} onError={onError} />}
            {block.type === "divider" && <DividerForm pageId={page.id} block={block} onSaved={onSaved} onError={onError} />}
            {block.type === "canvas" && (
              <p className="field-hint">{t("Edit this block right on the page: drag, resize and turn the pictures and words. The bar above it has every tool.")}</p>
            )}
            {(block.type === "faq" || block.type === "stats") && (
              <RowsForm pageId={page.id} block={block} onSaved={onSaved} onError={onError} />
            )}
          </>
        )}
      </div>
    </aside>
  );
}

// Phase 27, rebuilt 2026-12-07 as a website builder (/my-pages/:pageId):
// left = Add / Sections / Design / Page, middle = the live page, right = the selected section.
export function PageEditorPage() {
  const { pageId } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [tab, setTab] = useState("add");
  const [panelOpen, setPanelOpen] = useState(false); // small screens: the panel is a sheet
  const [selected, setSelected] = useState(null);
  const [insertAt, setInsertAt] = useState(null); // add after this many sections (null = at the end)
  const [device, setDevice] = useState("desktop");
  const [draftTheme, setDraftTheme] = useState(undefined);
  const [shareOpen, setShareOpen] = useState(false);
  const [dragged, setDragged] = useState(null);

  useEffect(() => {
    let current = true;
    getMyPage(pageId)
      .then((answer) => {
        if (!current) return;
        setPage(answer);
        setTitle(answer.title);
      })
      .catch((apiError) => current && setLoadError(messageFor(readApiError(apiError).code)));
    return () => {
      current = false;
    };
  }, [pageId]);

  function showError(message) {
    setError(message);
  }

  function replaceBlock(saved) {
    setPage((now) => ({ ...now, blocks: now.blocks.map((block) => (block.id === saved.id ? saved : block)) }));
  }

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (apiError) {
      showError(messageFor(readApiError(apiError).code));
    }
    setBusy(false);
  }

  function focusBlock(id) {
    setSelected(id);
    setTimeout(() => document.getElementById(`bd-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
  }

  // Add one or more blocks (a ready section), then put them where the + was pressed.
  function addBlocks(list, file = null) {
    run(async () => {
      const added = [];
      for (const data of list) {
        added.push(await addBlock(page.id, data, file));
      }
      const before = page.blocks.map((block) => block.id);
      if (insertAt !== null && insertAt < before.length) {
        const ids = [...before.slice(0, insertAt), ...added.map((block) => block.id), ...before.slice(insertAt)];
        setPage(await reorderBlocks(page.id, ids));
      } else {
        setPage((now) => ({ ...now, blocks: [...now.blocks, ...added] }));
      }
      setInsertAt(null);
      setPanelOpen(false);
      focusBlock(added[0].id);
    });
  }

  function moveTo(id, index) {
    const ids = page.blocks.map((block) => block.id).filter((other) => other !== id);
    ids.splice(index, 0, id);
    if (ids.join() === page.blocks.map((block) => block.id).join()) return;
    run(async () => setPage(await reorderBlocks(page.id, ids)));
  }

  function shift(block, step) {
    const index = page.blocks.findIndex((other) => other.id === block.id);
    const target = index + step;
    if (target < 0 || target >= page.blocks.length) return;
    moveTo(block.id, target);
  }

  function duplicate(block) {
    run(async () => {
      const answer = await copyBlock(page.id, block.id);
      setPage(answer);
      const index = answer.blocks.findIndex((other) => other.id === block.id);
      if (answer.blocks[index + 1]) focusBlock(answer.blocks[index + 1].id);
    });
  }

  function toggleHidden(block) {
    run(async () => replaceBlock(await updateBlock(page.id, block.id, { look: { ...(block.look ?? {}), hidden: !block.look?.hidden } })));
  }

  async function removeBlock() {
    const target = toDelete;
    await run(async () => {
      await deleteBlock(page.id, target.id);
      setPage((now) => ({ ...now, blocks: now.blocks.filter((block) => block.id !== target.id) }));
      if (selected === target.id) setSelected(null);
    });
    setToDelete(null);
  }

  function saveTitle() {
    if (!title.trim() || title.trim() === page.title) return;
    run(async () => {
      const saved = await updatePage(page.id, { title: title.trim() });
      setPage(saved);
      setTitle(saved.title);
    });
  }

  function openTab(key) {
    setTab(key);
    setPanelOpen(true);
  }

  if (loadError) {
    return (
      <div className="app-page center-page page-ps">
        <p className="alert alert-error">{loadError}</p>
        <NavLink className="btn btn-outline" to="/profiles">
          {t("My profiles")}
        </NavLink>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="app-page page-ps" aria-busy="true" aria-label={t("Loading")}>
        <div className="skeleton skeleton-line skeleton-short" />
        <div className="skeleton pb-skeleton" />
      </div>
    );
  }

  const theme = themeProps(draftTheme === undefined ? page.theme : draftTheme);
  const chosen = page.blocks.find((block) => block.id === selected) ?? null;
  const headings = page.blocks.filter((block) => indexTitle(block) !== "" && !block.look?.hidden);

  return (
    <div className={chosen ? "app-page bd has-inspector" : "app-page bd"}>
      <header className="bd-top">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate(`/profiles/${page.profile_id}/edit`)}
          aria-label={t("Back")}
        >
          ←
        </button>
        <span className="bd-top-title" dir="auto">
          {page.title}
        </span>
        <div className="bd-devices" role="group" aria-label={t("Preview size")}>
          {DEVICES.map(([key, name, icon]) => (
            <button
              key={key}
              type="button"
              className={device === key ? "bd-device is-on" : "bd-device"}
              aria-pressed={device === key}
              aria-label={t(name)}
              title={t(name)}
              onClick={() => setDevice(key)}
            >
              {icon}
            </button>
          ))}
        </div>
        <span className="bd-status" aria-live="polite">
          {busy ? t("Saving...") : t("All changes saved")}
        </span>
        <button type="button" className="btn btn-outline btn-small" onClick={() => setShareOpen(true)}>
          {t("Share")}
        </button>
        <NavLink className="btn btn-primary btn-small" to={`/pages/${page.id}`}>
          {t("View")}
        </NavLink>
      </header>

      <nav className="bd-tabs" aria-label={t("Builder")}>
        {TABS.map(([key, name, icon]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? "bd-tab is-on" : "bd-tab"}
            aria-pressed={tab === key}
            onClick={() => (tab === key && panelOpen ? setPanelOpen(false) : openTab(key))}
          >
            {icon}
            <span>{t(name)}</span>
          </button>
        ))}
      </nav>

      <aside className={panelOpen ? "bd-panel is-open" : "bd-panel"} aria-label={t(TABS.find(([key]) => key === tab)[1])}>
        <div className="bd-panel-head">
          <h2>{t(TABS.find(([key]) => key === tab)[1])}</h2>
          <button type="button" className="icon-button bd-panel-close" onClick={() => setPanelOpen(false)} aria-label={t("Close")}>
            <FaXmark aria-hidden="true" />
          </button>
        </div>

        {tab === "add" && (
          <BlockLibrary
            busy={busy}
            insertAt={insertAt}
            onCancelInsert={() => setInsertAt(null)}
            onAdd={(list) => addBlocks(list)}
            onAddFile={(data, file) => addBlocks([data], file)}
            onError={showError}
          />
        )}

        {tab === "layers" && (
          <ol className="bd-layers">
            {page.blocks.length === 0 && <li className="field-hint">{t("No sections yet. Add one from the Add tab.")}</li>}
            {page.blocks.map((block, index) => (
              <li
                key={block.id}
                className={[
                  "bd-layer",
                  selected === block.id ? "is-on" : "",
                  block.look?.hidden ? "is-hidden" : "",
                  dragged === block.id ? "is-dragged" : "",
                ].join(" ")}
                draggable
                onDragStart={() => setDragged(block.id)}
                onDragEnd={() => setDragged(null)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  if (dragged !== null) moveTo(dragged, index);
                  setDragged(null);
                }}
              >
                <FaGripVertical className="bd-grip" aria-hidden="true" />
                <button type="button" className="bd-layer-name" onClick={() => focusBlock(block.id)} dir="auto">
                  {TYPE_ICONS[block.type]} {blockName(block)}
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => toggleHidden(block)}
                  aria-label={block.look?.hidden ? t("Show") : t("Hide")}
                  title={block.look?.hidden ? t("Show") : t("Hide")}
                >
                  {block.look?.hidden ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ol>
        )}

        {tab === "design" && (
          <div className="bd-page-settings">
            <PageBackgroundEditor key={`bg-${page.id}`} page={page} onPage={setPage} onError={showError} />
            <ThemeEditor key={`theme-${page.id}`} page={page} onPage={setPage} onDraft={setDraftTheme} onError={showError} />
          </div>
        )}

        {tab === "page" && (
          <div className="bd-page-settings">
            {page.event && (
              <div className="ef ev-edit-box">
                <strong>{t("This page is the design of your event")}</strong>
                <span className="field-hint">{t("Change its dates and place from the event form.")}</span>
                <NavLink className="btn btn-outline" to={`/my-events/${page.event.id}/edit`}>
                  {t("Dates and place")}
                </NavLink>
              </div>
            )}
            <div className="ef">
              <TextInput id="page-title" label={t("Page title")} maxLength={100} value={title} onChange={setTitle} />
              <div className="pe-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy || !title.trim() || title.trim() === page.title}
                  onClick={saveTitle}
                >
                  {t("Save title")}
                </button>
              </div>
              {typeof page.views_count === "number" && (
                <span className="pp-views" title={t("Only you can see this number")}>
                  {t("{0} visits", [page.views_count])}
                </span>
              )}
            </div>
            <PageLookEditor key={page.id} page={page} onPage={setPage} onError={showError} />
            <FileBoxEditor page={page} onPage={setPage} onError={showError} />
          </div>
        )}
      </aside>

      <main className="bd-canvas" onClick={() => setSelected(null)}>
        {error && (
          <p className="alert alert-error bd-error" role="alert">
            {error}
          </p>
        )}
        <div className={`bd-frame bd-frame-${device}`} onClick={(event) => event.stopPropagation()}>
          <div className={`bd-site pb-page ${theme.className}`} style={theme.style}>
            <PageBackdrop background={page.background} inline />
            <SiteHeader page={page} headings={headings} />
            <CoverEditor key={page.id} page={page} onPage={setPage} onError={showError} />
            <EventStrip event={page.event} />

            <div className="pb-blocks">
              {page.blocks.length === 0 && (
                <button type="button" className="bd-start" onClick={() => openTab("add")}>
                  <FaPlus aria-hidden="true" />
                  <strong>{t("Start your page")}</strong>
                  <span>{t("Pick a ready section or an element.")}</span>
                </button>
              )}
              {page.blocks.map((block, index) => {
                const look = lookProps(block.look, block.bg_image);
                return (
                  <div
                    key={block.id}
                    id={`bd-${block.id}`}
                    className={`bd-block pb-anchor ${look.className}${selected === block.id ? " is-selected" : ""}`}
                    style={look.style}
                    onClick={() => setSelected(block.id)}
                  >
                    <div className="bd-tools" onClick={(event) => event.stopPropagation()}>
                      <span className="bd-tools-name">
                        {TYPE_ICONS[block.type]} {t(TYPE_NAMES[block.type])}
                      </span>
                      <button type="button" className="bd-tool" disabled={busy || index === 0} onClick={() => shift(block, -1)} aria-label={t("Move up")} title={t("Move up")}>
                        <FaArrowUp aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="bd-tool"
                        disabled={busy || index === page.blocks.length - 1}
                        onClick={() => shift(block, 1)}
                        aria-label={t("Move down")}
                        title={t("Move down")}
                      >
                        <FaArrowDown aria-hidden="true" />
                      </button>
                      <button type="button" className="bd-tool" disabled={busy} onClick={() => duplicate(block)} aria-label={t("Duplicate")} title={t("Duplicate")}>
                        <FaCopy aria-hidden="true" />
                      </button>
                      <button type="button" className="bd-tool" disabled={busy} onClick={() => toggleHidden(block)} aria-label={block.look?.hidden ? t("Show") : t("Hide")} title={block.look?.hidden ? t("Show") : t("Hide")}>
                        {block.look?.hidden ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
                      </button>
                      <button type="button" className="bd-tool bd-tool-danger" onClick={() => setToDelete(block)} aria-label={t("Delete block")} title={t("Delete block")}>
                        <FaTrashCan aria-hidden="true" />
                      </button>
                    </div>
                    {block.type === "canvas" && selected === block.id ? (
                      <CanvasEditor pageId={page.id} block={block} onSaved={replaceBlock} onError={showError} />
                    ) : (
                      <PageBlock block={block} />
                    )}
                    <EmptyBlock block={block} />
                    <button
                      type="button"
                      className="bd-insert"
                      aria-label={t("Add a section here")}
                      title={t("Add a section here")}
                      onClick={(event) => {
                        event.stopPropagation();
                        setInsertAt(index + 1);
                        openTab("add");
                      }}
                    >
                      <FaPlus aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
            {page.has_file_box && <FileBox folders={page.folders} />}
            <SiteFooter page={page} />
          </div>
        </div>
      </main>

      {chosen && (
        <BlockInspector
          key={chosen.id}
          page={page}
          block={chosen}
          onSaved={replaceBlock}
          onClose={() => setSelected(null)}
          onError={showError}
        />
      )}

      {shareOpen && <ShareDialog page={page} onClose={() => setShareOpen(false)} />}

      {toDelete && (
        <ConfirmDialog
          title={t("Delete this block?")}
          text={t("Its pictures or video will be deleted too.")}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={busy}
          onCancel={() => setToDelete(null)}
          onConfirm={removeBlock}
        />
      )}
    </div>
  );
}
