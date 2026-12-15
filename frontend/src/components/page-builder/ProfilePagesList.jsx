import { createElement, useEffect, useState } from "react";
import { FaRegFileLines } from "react-icons/fa6";
import { FiArrowUpRight } from "react-icons/fi";
import { NavLink } from "react-router-dom";
import { askedPages, prefetchProfilePages } from "./pagesPrefetch";
import { t } from "../../i18n/i18n";

function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// Phase 27: the pages of a profile, on its public page. Nothing shows when there is none.
export function ProfilePagesList({ profileId }) {
  const [pages, setPages] = useState(() => askedPages.get(profileId) ?? []);

  useEffect(() => {
    let current = true;
    prefetchProfilePages(profileId).then((list) => current && setPages(list));
    return () => {
      current = false;
    };
  }, [profileId]);

  if (pages.length === 0) return null;

  return (
    <section className="public-section">
      <div className="pp-head">
        <h3>{t("Pages")}</h3>
        <span className="pp-count">{pages.length}</span>
      </div>
      <div className="pp-list pp-row">
        {pages.map((page) => (
            <NavLink key={page.id} className="pp-card" to={`/pages/${page.id}`}>
              <span className="pp-cover">
                {page.cover ? (
                  <Photo url={page.cover} alt="" />
                ) : (
                  <FaRegFileLines aria-hidden="true" />
                )}
              </span>
              <span className="pp-foot">
                <span className="pp-title" dir="auto">
                  {page.title}
                </span>
                <span className="pp-go" aria-hidden="true">
                  <FiArrowUpRight />
                </span>
              </span>
            </NavLink>
        ))}
      </div>
    </section>
  );
}
