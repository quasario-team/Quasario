import { useId, useState } from "react";
import { FaChevronDown, FaDownload, FaFolderOpen, FaFolder } from "react-icons/fa6";
import { t } from "../../i18n/i18n";
import { fileKind, fileSize } from "../../lib/pageTools";

// One folder of the file box, made for picking a file fast: a card with the folder name and the number
// of files; it opens into a clean list, one row per file (type, full name, size, download button).
export function FolderFloat({ folder }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const files = folder.files;

  return (
    <div className={open ? "fb is-open" : "fb"}>
      <button type="button" className="fb-head" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((now) => !now)}>
        <span className="fb-icon" aria-hidden="true">
          {open ? <FaFolderOpen /> : <FaFolder />}
        </span>
        <span className="fb-text">
          <span className="fb-name" dir="auto">
            {folder.name}
          </span>
          <span className="fb-count">{files.length === 0 ? t("No files yet.") : `${files.length} ${t("files")}`}</span>
        </span>
        <FaChevronDown className="fb-chevron" aria-hidden="true" />
      </button>
      <div className="fb-body" id={listId} hidden={!open}>
        <ul className="fb-list">
          {files.map((file) => (
            <li key={file.id}>
              <a className="fb-file" href={file.url} download={file.name} title={file.name}>
                <span className={`fb-ext is-${fileKind(file.extension)}`}>{file.extension}</span>
                <span className="fb-file-text">
                  <span className="fb-file-name" dir="auto">
                    {file.name}
                  </span>
                  <span className="fb-file-size">{fileSize(file.size)}</span>
                </span>
                <span className="fb-get" aria-hidden="true">
                  <FaDownload />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
