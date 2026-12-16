import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { readApiError } from "../../api/client";
import { getMyPage, getPage, recordPageView } from "../../api/pages";
import { getMyProfiles } from "../../api/profiles";
import { useAuth } from "../../auth/useAuth";
import { PageBackdrop } from "../../components/page-builder/PageBackdrop";
import { useImageViewer } from "../../components/ui/useImageViewer";
import { FileBox, PageBlock } from "../../components/page-builder/PageBlocks";
import { ShareDialog } from "../../components/profile/ShareDialog";
import { EventStrip } from "../../components/page-builder/builder/EventStrip";
import { indexTitle } from "../../components/page-builder/builder/indexTitle";
import { PageHero, SiteFooter, SiteHeader } from "../../components/page-builder/builder/SiteChrome";
import { lookProps, themeProps } from "../../lib/pageTheme";
import { t } from "../../i18n/i18n";
import { messageFor } from "../../lib/messages";

// The blocks are drawn 8 at a time: more come while the visitor scrolls down (the page can be very long).
const STEP = 8;

// Phase 27: one page of a profile, as a visitor sees it (/pages/:pageId).
// The admin event page uses it too: pageKey + loadPage give another source, children = the admin box at the end,
// adminView = no visit counted, no owner button.
export function ProfilePageView({ pageKey, loadPage, children = null, adminView = false }) {
  const params = useParams();
  const pageId = pageKey ?? params.pageId;
  const navigate = useNavigate();
  const [result, setResult] = useState({ id: null, page: null, error: "" });
  const [shown, setShown] = useState(STEP);
  const endRef = useRef(null);
  const { user } = useAuth();
  const [ownerOf, setOwnerOf] = useState(null); // the profile ids of the signed in user
  const [shareOpen, setShareOpen] = useState(false);
  const [views, setViews] = useState(null); // only the owner sees the number of visits

  useEffect(() => {
    if (!user || adminView) return;
    getMyProfiles()
      .then((list) => setOwnerOf(list.map((item) => item.id)))
      .catch(() => setOwnerOf(null));
  }, [user, adminView]);
  // A picture opens big, only where the page does not give it a job of its own (cards that open, flip, ...).
  const { onClick: openPicture, viewer } = useImageViewer(".pp-cover img, .pb-photo img, .pb-service-photo img, .gp-pic img");

  useEffect(() => {
    let current = true;
    (loadPage ?? getPage)(pageId)
      .then((page) => current && setResult({ id: pageId, page, error: "" }))
      .catch(
        (error) =>
          current &&
          setResult({ id: pageId, page: null, error: messageFor(readApiError(error).code) }),
      );
    return () => {
      current = false;
    };
  }, [pageId, loadPage]);

  const page = result.id === pageId ? result.page : null;
  const total = page ? page.blocks.length : 0;
  const isOwner = Boolean(page && user && ownerOf?.includes(page.profile_id));

  // One visit per page and per browser session (Laravel does not count the owner).
  useEffect(() => {
    if (!page || adminView) return;
    const key = `page-view-${page.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    recordPageView(page.id).catch(() => sessionStorage.removeItem(key));
  }, [page, adminView]);

  useEffect(() => {
    if (!isOwner) return;
    getMyPage(page.id)
      .then((mine) => setViews(mine.views_count ?? 0))
      .catch(() => setViews(null));
  }, [isOwner, page]);

  // Sections and free-block layers with a "when it appears" motion come in when they reach the screen.
  useEffect(() => {
    if (!page) return undefined;
    const targets = document.querySelectorAll(".pb-page .bl-anim:not(.is-in), .pb-page .fc-anim:not(.is-in)");
    if (!("IntersectionObserver" in window)) {
      targets.forEach((target) => target.classList.add("is-in"));
      return undefined;
    }
    const watcher = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            watcher.unobserve(entry.target);
          }
        }),
      { rootMargin: "0px 0px -10% 0px" },
    );
    targets.forEach((target) => watcher.observe(target));
    return () => watcher.disconnect();
  }, [page, shown]);

  // The links of the top bar: the headings of the page.
  const headingBlocks = page
    ? page.blocks.filter((block) => indexTitle(block) !== "")
    : [];

  function goToHeading(block) {
    // The blocks are drawn 8 at a time: draw up to this one first.
    const position = page.blocks.findIndex((other) => other.id === block.id);
    setShown((count) => Math.max(count, position + STEP));
    setTimeout(() => {
      document.getElementById(`blk-${block.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }


  // When the end of the drawn blocks reaches the screen, draw the next ones.
  useEffect(() => {
    const end = endRef.current;
    if (!end || shown >= total || !("IntersectionObserver" in window)) return undefined;
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown((count) => count + STEP);
        }
      },
      { rootMargin: "600px 0px" },
    );
    watcher.observe(end);
    return () => watcher.disconnect();
  }, [shown, total]);

  if (result.id === pageId && result.error) {
    return (
      <div className="app-page center-page page-ps">
        <p className="alert alert-error">{result.error}</p>
        {children}
        <NavLink className="btn btn-outline" to="/">
          {t("Home")}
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

  const theme = themeProps(page.theme);
  const visible = "IntersectionObserver" in window ? page.blocks.slice(0, shown) : page.blocks;

  return (
    <div className={`app-page page-ps pb-page ${theme.className}`} style={theme.style} onClick={openPicture}>
      {viewer}
      <PageBackdrop background={page.background} />
      <SiteHeader
        page={page}
        headings={headingBlocks}
        onGo={goToHeading}
        start={
          <button
            className="back-button site-back"
            type="button"
            onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate(`/p/${page.profile_id}`))}
            aria-label={t("Back")}
          >
            ←
          </button>
        }
        end={
          <>
            <button type="button" className="btn btn-outline btn-small" onClick={() => setShareOpen(true)}>
              {t("Share")}
            </button>
            {isOwner && (
              <NavLink className="btn btn-primary btn-small pp-edit-btn" to={`/my-pages/${page.id}`}>
                {t("Edit")}
              </NavLink>
            )}
          </>
        }
      />
      {shareOpen && <ShareDialog page={page} onClose={() => setShareOpen(false)} />}

      <PageHero page={page} />
      <EventStrip event={page.event} />

      {page.blocks.length === 0 && page.folders.length === 0 && (
        <div className="empty-box">
          <p className="public-empty">{t("This page is empty for now.")}</p>
        </div>
      )}

      <div className="pb-blocks">
        {visible.map((block) => (
          <div
            key={block.id}
            id={`blk-${block.id}`}
            className={`pb-anchor ${lookProps(block.look, block.bg_image).className}`}
            style={lookProps(block.look, block.bg_image).style}
          >
            <PageBlock block={block} />
          </div>
        ))}
      </div>
      {visible.length < total && <div ref={endRef} className="pb-more" aria-hidden="true" />}

      {visible.length >= total && <FileBox folders={page.folders} />}
      {visible.length >= total && children}
      {visible.length >= total && (
        <SiteFooter page={page}>
          {views !== null && (
            <span className="pp-views" title={t("Only you can see this number")}>
              {t("{0} visits", [views])}
            </span>
          )}
        </SiteFooter>
      )}
    </div>
  );
}
