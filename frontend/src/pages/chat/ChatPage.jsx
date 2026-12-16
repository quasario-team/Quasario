import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { ImageViewer } from "../../components/ui/ImageViewer";
import {
  FaArrowLeft,
  FaCircleCheck,
  FaFileArrowDown,
  FaFilePdf,
  FaPaperclip,
  FaPaperPlane,
  FaRegFileLines,
  FaXmark,
} from "react-icons/fa6";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import {
  getAttachment,
  getConversation,
  getMessages,
  sendMessage,
} from "../../api/chat";
import { readApiError } from "../../api/client";
import { getPage } from "../../api/pages";
import { prepareImage } from "../../lib/imageTools";
import { shortTime } from "../../lib/chatTimes";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

// How often the page asks Laravel "any new message?" (5 seconds).
const CHECK_EVERY = 5 * 1000;
// The same rules as Laravel (Message::FILE_EXTENSIONS): checked by the file name, at most 20 MB,
// text at most 2000 letters.
const FILE_EXTENSIONS = [
  "jpg", "jpeg", "png", "webp", "pdf", "txt",
  "doc", "docx", "xls", "xlsx", "ppt", "pptx", "zip", "rar",
];
const FILE_ACCEPT = FILE_EXTENSIONS.map((extension) => `.${extension}`).join(",");
const FILE_MAX = 20 * 1024 * 1024;
const BODY_MAX = 2000;

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt, onLoad }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async", onLoad });
}

// The error code of a chosen file, or "" when the file is fine.
function fileExtension(file) {
  const parts = (file.name || "").toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() : "";
}

function fileProblem(file) {
  if (!FILE_EXTENSIONS.includes(fileExtension(file))) return "notAChatFile";
  if (file.size > FILE_MAX) return "chatFileTooBig";
  return "";
}

// Adds new messages at the end, without the ones we already have (same id = same message).
function addNew(list, incoming) {
  const known = new Set(list.map((message) => message.id));
  return [...list, ...incoming.filter((message) => !known.has(message.id))];
}

// The file of a message. It is private, so we download it with the token (as a "blob"),
// then give the browser a temporary local address for it (URL.createObjectURL).
function Attachment({ attachment }) {
  const [address, setAddress] = useState("");
  const [failed, setFailed] = useState(false);
  const [big, setBig] = useState(false); // the picture shown full screen
  const [ratio, setRatio] = useState(0); // width / height of the picture, kept between 4:5 and 3:2 (like Instagram)
  const isImage = attachment.type === "image";

  // A picture is shown at once, so it is downloaded when the bubble appears.
  useEffect(() => {
    if (!isImage) return;
    let made = "";
    getAttachment(attachment.url)
      .then((blob) => {
        made = URL.createObjectURL(blob);
        setAddress(made);
      })
      .catch(() => setFailed(true));
    // When the bubble goes away, free the temporary address.
    return () => {
      if (made) URL.revokeObjectURL(made);
    };
  }, [attachment.url, isImage]);

  // A PDF or another file is downloaded only when the user clicks it:
  // a PDF opens in a new tab, any other file is saved with its name.
  async function openFile() {
    try {
      const blob = await getAttachment(attachment.url);
      const made = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = made;
      if (attachment.type === "pdf") {
        link.target = "_blank";
        link.rel = "noopener";
      } else {
        link.download = attachment.name || "file";
      }
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(made), 60 * 1000);
    } catch {
      setFailed(true);
    }
  }

  if (failed)
    return (
      <p className="chat-file-missing">{t("The file is not available.")}</p>
    );

  if (!isImage) {
    return (
      <button className="chat-pdf" type="button" onClick={openFile}>
        {attachment.type === "pdf" ? (
          <>
            <FaFilePdf aria-hidden="true" /> {t("Open the PDF")}
          </>
        ) : (
          <>
            <FaFileArrowDown aria-hidden="true" />{" "}
            <span dir="ltr">{attachment.name || t("Download the file")}</span>
          </>
        )}
      </button>
    );
  }

  return (
    <div className="chat-picture">
      {address ? (
        <button
          type="button"
          className="chat-picture-open"
          style={ratio ? { aspectRatio: String(ratio) } : undefined}
          onClick={() => setBig(true)}
          aria-label={t("Open picture")}
        >
          <Photo
            url={address}
            alt={t("Picture in the message")}
            onLoad={(event) => {
              const { naturalWidth: w, naturalHeight: h } = event.currentTarget;
              if (w && h) setRatio(Math.min(1.5, Math.max(0.8, w / h)));
            }}
          />
        </button>
      ) : (
        <div className="skeleton chat-picture-wait" />
      )}
      {big && address && (
        <ImageViewer
          picture={{ src: address, alt: t("Picture in the message") }}
          onClose={() => setBig(false)}
        />
      )}
    </div>
  );
}

// A page sent from the share dialog ("Title\nlink") shows as a card that opens the page.
function sharedPage(body) {
  const match = /^([\s\S]*?)\n?(https?:\/\/\S+\/pages\/(\d+))\s*$/.exec(body ?? "");
  if (!match || !match[2].startsWith(window.location.origin)) return null;
  return { title: match[1].trim(), id: match[3] };
}

function PageCard({ shared }) {
  const [page, setPage] = useState(null);
  useEffect(() => {
    let current = true;
    getPage(shared.id)
      .then((answer) => current && setPage(answer))
      .catch(() => current && setPage(null));
    return () => {
      current = false;
    };
  }, [shared.id]);
  const picture = page?.thumb || page?.header;
  return (
    <NavLink className="chat-page-card" to={`/pages/${shared.id}`}>
      <span className="chat-page-cover">{picture ? <Photo url={picture} alt="" /> : <FaRegFileLines aria-hidden="true" />}</span>
      <span className="chat-page-info">
        <span className="chat-page-kind">{t("Page")}</span>
        <span className="chat-page-title" dir="auto">
          {page?.title || shared.title}
        </span>
        <span className="chat-page-open">{t("Open the page")}</span>
      </span>
    </NavLink>
  );
}

// One message: mine on the right (yellow), the other one on the left (grey).
function Bubble({ message }) {
  const shared = sharedPage(message.body);
  // Only a picture (no words): shown like Instagram, with no coloured bubble and the time on the picture.
  const pictureOnly = message.attachment?.type === "image" && !message.body;
  return (
    <div
      className={`chat-bubble ${message.from_me ? "is-mine" : "is-theirs"}${pictureOnly ? " is-picture" : ""}${shared && !message.attachment ? " is-card" : ""}`}
    >
      {message.attachment && <Attachment attachment={message.attachment} />}
      {shared && <PageCard shared={shared} />}
      {message.body && !shared && (
        <p className="chat-text" dir="auto">
          {message.body}
        </p>
      )}
      <span className="chat-time">{shortTime(message.created_at)}</span>
    </div>
  );
}

// The box at the bottom: a text, a file (paperclip), and Send.
// onSend({ body, file }) talks to Laravel and may fail (then the text stays).
function SendBox({ onSend }) {
  const [body, setBody] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // A chosen picture shows as a small preview above the box (like Instagram), other files by name.
  const previewUrl = useMemo(
    () => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : ""),
    [file],
  );
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  async function pickFile(event) {
    const picked = event.target.files[0];
    event.target.value = ""; // choosing the same file again still works
    if (!picked) return;
    // A picture: no metadata, smaller (phase 26). A PDF stays as it is.
    const chosen = await prepareImage(picked, "chat");
    const problem = fileProblem(chosen);
    setError(problem);
    setFile(problem ? null : chosen);
  }

  async function send() {
    if (busy) return;
    if (body.trim() === "" && !file) {
      setError("messageEmpty");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSend({ body: body.trim(), file });
      setBody("");
      setFile(null);
    } catch (apiError) {
      const { code, fields } = readApiError(apiError);
      setError(fields.body ?? fields.attachment ?? code);
    }
    setBusy(false);
  }

  function handleKeyDown(event) {
    // Enter = send; Shift + Enter = a new line.
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  }

  const fileBox = createElement("input", {
    type: "file",
    accept: FILE_ACCEPT,
    hidden: true,
    disabled: busy,
    onChange: pickFile,
  });

  return (
    <div className="chat-send">
      {error && (
        <p className="field-error chat-send-error">{messageFor(error)}</p>
      )}
      {file && previewUrl && (
        <div className="chat-preview">
          <img src={previewUrl} alt={file.name} />
          <button
            className="chat-preview-x"
            type="button"
            onClick={() => setFile(null)}
            aria-label={t("Remove the file")}
            title={t("Remove the file")}
          >
            <FaXmark aria-hidden="true" />
          </button>
        </div>
      )}
      {file && !previewUrl && (
        <p className="chat-chosen">
          <FaPaperclip aria-hidden="true" /> <span>{file.name}</span>
          <button
            className="icon-button"
            type="button"
            onClick={() => setFile(null)}
            aria-label={t("Remove the file")}
            title={t("Remove the file")}
          >
            <FaXmark />
          </button>
        </p>
      )}
      <div className="chat-send-row">
        <label
          className="icon-button chat-attach"
          title={t("Add a file")}
        >
          <FaPaperclip aria-label={t("Add a file")} />
          {fileBox}
        </label>
        <textarea
          className="textarea chat-input"
          rows={1}
          dir="auto"
          maxLength={BODY_MAX}
          placeholder={t("Write a message...")}
          aria-label={t("Message")}
          value={body}
          onChange={(event) => {
            setBody(event.target.value);
            setError("");
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          className="btn btn-primary chat-send-button"
          type="button"
          onClick={send}
          disabled={busy}
          aria-label={t("Send")}
          title={t("Send")}
        >
          <FaPaperPlane />
        </button>
      </div>
    </div>
  );
}

// The page of ONE conversation (phase 11). Address: /messages/7.
// It shows the newest 30 messages, asks for new ones every 5 seconds,
// and loads the older ones with a button.
export function ChatPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState("");
  const lastIdRef = useRef(0); // the id of the newest message we have (for ?after=)
  const bottomRef = useRef(null); // an empty box under the last message (we scroll to it)

  const lastId = messages.length > 0 ? messages[messages.length - 1].id : 0;

  // First load: who I talk to + the newest messages.
  useEffect(() => {
    Promise.all([getConversation(id), getMessages(id)])
      .then(([head, page]) => {
        setConversation(head);
        setMessages(page.messages);
        setHasOlder(page.hasOlder);
      })
      .catch((apiError) => setError(readApiError(apiError).code));
  }, [id]);

  // Remember the newest id, and go down to it when a newer message arrives.
  useEffect(() => {
    lastIdRef.current = lastId;
    if (lastId > 0) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  // Every 5 seconds: "anything after my newest message?" (only after the first load).
  useEffect(() => {
    if (!conversation) return;
    const timer = setInterval(() => {
      getMessages(id, { after: lastIdRef.current })
        .then((page) => {
          if (page.messages.length > 0) {
            setMessages((list) => addNew(list, page.messages));
          }
        })
        .catch(() => {}); // a failed check: the next one tries again
    }, CHECK_EVERY);
    return () => clearInterval(timer); // stop asking when the page closes
  }, [id, conversation]);

  async function loadOlder() {
    setLoadingOlder(true);
    try {
      const page = await getMessages(id, { before: messages[0].id });
      setMessages((list) => [...page.messages, ...list]);
      setHasOlder(page.hasOlder);
    } catch (apiError) {
      setError(readApiError(apiError).code);
    }
    setLoadingOlder(false);
  }

  async function handleSend(newMessage) {
    const sent = await sendMessage(id, newMessage);
    setMessages((list) => addNew(list, [sent]));
  }

  if (error && !conversation) {
    return (
      <div className="app-page center-page">
        <h1>
          {error === "notFound"
            ? t("This conversation is not available.")
            : messageFor(error)}
        </h1>
        <NavLink className="btn btn-primary" to="/messages">
          {t("See my conversations")}
        </NavLink>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="app-page" aria-busy="true" aria-label={t("Loading")}>
        <div className="skeleton skeleton-line skeleton-short" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line" />
      </div>
    );
  }

  const other = conversation.other;

  return (
    <div className="app-page chat-page page-ps page-ps-chat">
      {/* Who I talk to: a click opens his page. */}
      <header className="chat-head">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/messages")}
          aria-label={t("Back to my conversations")}
        >
          <FaArrowLeft />
        </button>
        <NavLink className="chat-head-person" to={`/p/${other.id}`}>
          <div className="result-avatar">
            {other.profile_image ? (
              <Photo url={other.profile_image} alt="" />
            ) : (
              other.display_name.charAt(0).toUpperCase()
            )}
          </div>
          <div>
            <p className="chat-row-name">
              <span dir="auto">{other.display_name}</span>
              {other.is_verified && (
                <FaCircleCheck
                  className="verified-badge"
                  title={t("Verified")}
                />
              )}
            </p>
            <p className="muted-text chat-head-job">{other.job_title.name}</p>
          </div>
        </NavLink>
      </header>

      <div className="chat-messages">
        {hasOlder && (
          <button
            className="btn btn-outline chat-older"
            type="button"
            onClick={loadOlder}
            disabled={loadingOlder}
          >
            {loadingOlder ? t("Loading...") : t("Older messages")}
          </button>
        )}
        {messages.length === 0 && (
          <p className="muted-text chat-empty">
            {t("No messages yet. Say hello to")} {other.display_name}!
          </p>
        )}
        {messages.map((message) => (
          <Bubble key={message.id} message={message} />
        ))}
        {error && <p className="alert alert-error">{messageFor(error)}</p>}
        <div ref={bottomRef} />
      </div>

      <SendBox onSend={handleSend} />
    </div>
  );
}
