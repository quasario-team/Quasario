import { CoverLayersView } from "./CoverLayers";
import { t } from "../../../i18n/i18n";
import { indexTitle } from "./indexTitle";

// The top bar of a page, like a website: its name, links to its headings, and actions (back, share, edit).
export function SiteHeader({ page, headings, onGo, start = null, end = null }) {
  const links = headings.map((block) => ({ block, text: indexTitle(block) })).filter((link) => link.text);

  function go(block) {
    if (onGo) {
      onGo(block);
      return;
    }
    (document.getElementById(`blk-${block.id}`) ?? document.getElementById(`bd-${block.id}`))?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  return (
    <header className="site-nav">
      {start}
      <span className="site-brand" dir="auto">
        {page.title}
      </span>
      {links.length > 0 && (
        <nav className="site-links" aria-label={t("On this page")}>
          {links.map(({ block, text }) => (
            <button key={block.id} type="button" className="site-link" onClick={() => go(block)} dir="auto">
              {text}
            </button>
          ))}
        </nav>
      )}
      {end && <div className="site-actions">{end}</div>}
    </header>
  );
}

export function SiteFooter({ page, children = null }) {
  return (
    <footer className="site-footer">
      <span dir="auto">
        © {new Date().getFullYear()} {page.title}
      </span>
      {children}
      <span className="site-made">{t("Made with Quasario")}</span>
    </footer>
  );
}

// The cover of a page, drawn like the landing page: the picture fills the whole width and most of the
// height and fades into the page. Words are placed on it freely (cover_layers); the page title is not shown.
export function PageHero({ page }) {
  const layers = page.cover_layers ?? [];
  if (!page.header && layers.length === 0) return null;
  return (
    <div className={page.header ? "pp-cover pp-hero" : "pp-cover pp-hero pp-hero-plain"}>
      {page.header && <img className="pp-hero-ambient" src={page.header} alt="" aria-hidden="true" decoding="async" />}
      {page.header && <img className="pp-hero-pic" src={page.header} alt="" decoding="async" />}
      <CoverLayersView layers={layers} />
    </div>
  );
}
