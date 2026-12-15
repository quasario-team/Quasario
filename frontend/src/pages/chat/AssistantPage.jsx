import { createElement, useEffect, useRef, useState } from "react";
import SideRow from "../../components/profile/SideRow";
import { AssistantIcon } from "../../components/layout/AssistantIcon";
import {
  FaLocationCrosshairs,
  FaRegTrashCan,
} from "react-icons/fa6";
import { NavLink, useNavigate } from "react-router-dom";
import {
  askAssistant,
  clearAssistantHistory,
  getAssistantHistory,
} from "../../api/assistant";
import { readApiError } from "../../api/client";
import { useAuth } from "../../auth/useAuth";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { OrbBackground } from "../../components/layout/OrbBackground";
import { ProfileCard, ProfileCardSkeleton } from "../../components/profile/ProfileCard";
import { ThoughtLine } from "../../components/ui/ThoughtLine";
import { messageFor } from "../../lib/messages";
import { t } from "../../i18n/i18n";

const PROBLEM_MAX = 1000;

const EXAMPLES = [
  "عندي تسريب مي بالحمام",
  t("The light in my kitchen does not work"),
  t("I need a logo for my shop"),
];

// A checkbox (built with createElement, like the TextInput box).
function CheckBox({ id, checked, onChange }) {
  return createElement("input", {
    id,
    type: "checkbox",
    checked,
    onChange: (event) => onChange(event.target.checked),
  });
}

// The place of the visitor, or null when the browser cannot give it (10 seconds at most).
function readPlace() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      () => resolve(null),
      { timeout: 10000, maximumAge: 300000 },
    );
  });
}

// One question and its answer in the conversation.
function Exchange({ item }) {
  return (
    <article className="assistant-exchange">
      <p className="assistant-question" dir="auto">
        {item.question}
      </p>

      {item.pending ? (
        <>
          <ThoughtLine />
          <div className="card-grid">
            {[1, 2, 3].map((number) => (
              <ProfileCardSkeleton key={number} />
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="panel assistant-reply">
            <p dir="auto">{item.reply}</p>
            {item.job_titles.length > 0 && (
              <div className="assistant-titles">
                {item.job_titles.map((title) => (
                  <NavLink
                    key={title.id}
                    className="assistant-title"
                    to={`/?job_title_id=${title.id}`}
                  >
                    {title.name}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {item.providers.length > 0 ? (
            <SideRow className="assistant-row">
              {item.providers.map((card) => (
                <div className="assistant-card" key={card.id}>
                  <ProfileCard card={card} />
                  {card.distance_km != null && (
                    <p className="assistant-distance">
                      {card.distance_km} {t("km away")}
                    </p>
                  )}
                </div>
              ))}
            </SideRow>
          ) : (
            <p className="assistant-none">
              {t("No service provider to suggest yet.")}{" "}
              <NavLink to="/">{t("Search all providers")}</NavLink>
            </p>
          )}
        </>
      )}
    </article>
  );
}

// Phase 12 (UC-V08): describe a problem, get the service providers who can solve it.
// Phase 26: a conversation. Signed in, it is saved for the active profile and comes back next time.
export function AssistantPage() {
  const navigate = useNavigate();
  const { status, activeProfile } = useAuth();
  const signedIn = status === "signedIn" && activeProfile != null;
  const profileId = signedIn ? activeProfile.id : null;

  const [problem, setProblem] = useState("");
  const [useMyPlace, setUseMyPlace] = useState(false);
  const [asking, setAsking] = useState(false);
  // The conversation, the oldest first.
  const [thread, setThread] = useState([]);
  // The profile whose conversation is shown (null = a visitor: nothing saved).
  const [loadedFor, setLoadedFor] = useState(null);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [note, setNote] = useState("");
  const [askClear, setAskClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const endRef = useRef(null);

  // Signed in: read the saved conversation of the active profile (again when the profile changes).
  useEffect(() => {
    if (!profileId) return;
    getAssistantHistory()
      .then((items) => {
        setThread(items);
        setLoadedFor(profileId);
      })
      .catch(() => {
        setThread([]);
        setLoadedFor(profileId);
      });
  }, [profileId]);

  const loadingHistory = profileId !== null && loadedFor !== profileId;

  // The newest answer comes into view.
  useEffect(() => {
    if (thread.length > 0) {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [thread]);

  async function handleAsk(event) {
    event.preventDefault();
    const text = problem.trim();
    setError("");
    setNote("");
    if (!text) {
      setFieldError("requiredField");
      return;
    }
    setFieldError("");
    setAsking(true);
    setThread((current) => [
      ...current,
      { id: "pending", question: text, pending: true },
    ]);

    let place = null;
    if (useMyPlace) {
      place = await readPlace();
      if (!place) setNote(messageFor("assistantNoLocation"));
    }

    try {
      const answer = await askAssistant(text, place);
      setThread((current) => [
        ...current.filter((item) => !item.pending),
        { ...answer, id: answer.id ?? `local-${Date.now()}` },
      ]);
      setProblem("");
    } catch (apiError) {
      setThread((current) => current.filter((item) => !item.pending));
      const { code, fields } = readApiError(apiError);
      if (fields.problem) setFieldError(fields.problem);
      else setError(messageFor(code));
    } finally {
      setAsking(false);
    }
  }

  async function handleClear() {
    setClearing(true);
    try {
      await clearAssistantHistory();
      setThread([]);
    } catch (apiError) {
      setError(messageFor(readApiError(apiError).code));
    }
    setClearing(false);
    setAskClear(false);
  }

  const shown = profileId ? (loadingHistory ? [] : thread) : thread;

  return (
    <div className="app-page has-planet-background has-cube-background">
      {/* The orb with eyes behind the chat; the eyes follow the mouse or the finger. */}
      <OrbBackground />
      <header className="app-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/")}
          aria-label={t("Back to home")}
        >
          ←
        </button>
        <h1>{t("Assistant")}</h1>
        {signedIn && shown.length > 0 ? (
          <button
            className="back-button"
            type="button"
            onClick={() => setAskClear(true)}
            aria-label={t("New conversation")}
            title={t("New conversation")}
          >
            <FaRegTrashCan />
          </button>
        ) : (
          <span className="back-button" aria-hidden="true" />
        )}
      </header>

      <p className="assistant-intro">
        <AssistantIcon className="assistant-icon" />{" "}
        {t(
          "Tell me your problem, and I will suggest the right service providers.",
        )}
      </p>
      {!signedIn && status !== "loading" && (
        <p className="field-hint assistant-guest">
          {t("Sign in to keep your conversations with the assistant.")}
        </p>
      )}

      {loadingHistory && (
        <div className="card-grid">
          {[1, 2, 3].map((number) => (
            <ProfileCardSkeleton key={number} />
          ))}
        </div>
      )}

      <section className="assistant-thread" aria-live="polite">
        {shown.map((item) => (
          <Exchange key={item.id} item={item} />
        ))}
        <div ref={endRef} />
      </section>

      {error && <p className="alert alert-error">{error}</p>}
      {note && <p className="alert assistant-note">{note}</p>}

      {/* Always at the bottom of the screen: the examples, the box and the button (like a mail app). */}
      <form className="assistant-dock" onSubmit={handleAsk}>
        <div className="assistant-dock-inner">
          {shown.length === 0 && (
            <div className="assistant-examples">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  className="assistant-example"
                  type="button"
                  dir="auto"
                  onClick={() => setProblem(example)}
                >
                  {example}
                </button>
              ))}
            </div>
          )}
          {fieldError && (
            <p className="field-error">{messageFor(fieldError)}</p>
          )}
          <div className="assistant-compose">
            {createElement("textarea", {
              id: "problem",
              className: "assistant-input",
              rows: 1,
              maxLength: PROBLEM_MAX,
              dir: "auto",
              value: problem,
              placeholder:
                shown.length > 0
                  ? t("Ask about another problem")
                  : t("My kitchen sink is leaking..."),
              "aria-label": t("What is the problem you are facing?"),
              onChange: (event) => {
                setProblem(event.target.value);
                setFieldError("");
              },
              onKeyDown: (event) => {
                // Enter sends, Shift+Enter makes a new line.
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form.requestSubmit();
                }
              },
            })}
            <button
              className="btn btn-primary assistant-send"
              type="submit"
              disabled={asking}
            >
              {asking ? t("Thinking...") : t("Ask the assistant")}
            </button>
          </div>
          <label className="assistant-place" htmlFor="use-my-place">
            <CheckBox
              id="use-my-place"
              checked={useMyPlace}
              onChange={setUseMyPlace}
            />
            <FaLocationCrosshairs /> {t("Use my location (the nearest first)")}
          </label>
        </div>
      </form>

      {askClear && (
        <ConfirmDialog
          title={t("Start a new conversation?")}
          text={t("The saved questions and answers of this profile will be deleted.")}
          confirmLabel={t("Delete")}
          busyLabel={t("Deleting...")}
          busy={clearing}
          onCancel={() => setAskClear(false)}
          onConfirm={handleClear}
        />
      )}
    </div>
  );
}
