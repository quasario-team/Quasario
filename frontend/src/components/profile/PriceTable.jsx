import { t } from "../../i18n/i18n";
import { TEXT_FONTS } from "../../lib/textStyle";
import { PixelCard } from "../ui/PixelCard";

// Phase 27: a price list on a page. Three looks: a list (name ..... price), a table and plan cards.

export function PriceTable({ block }) {
  const data = block.prices ?? {};
  const rows = (data.rows ?? []).filter((row) => row.label);
  if (rows.length === 0 && !data.heading) return null;
  const layout = block.layout || "list";
  const font = TEXT_FONTS.find(([id]) => id === block.style?.font);
  const look = {};
  if (font && font[0] !== "app") look.fontFamily = font[2];
  if (block.style?.size) look["--pt-scale"] = block.style.size / 16;

  return (
    <section className={`pt pt-${layout}`} style={look}>
      {data.heading && (
        <h2 className="pt-heading" dir="auto">
          {data.heading}
        </h2>
      )}

      {layout === "table" && (
        <div className="pt-scroll">
          <table className="pt-table">
            <thead>
              <tr>
                <th scope="col">{t("Item")}</th>
                <th scope="col">{t("Details")}</th>
                <th scope="col" className="pt-num">
                  {t("Price")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} className={row.featured ? "is-featured" : undefined}>
                  <th scope="row" dir="auto">
                    {row.label}
                  </th>
                  <td dir="auto">{row.note}</td>
                  <td className="pt-num" dir="auto">
                    {row.price}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {layout === "plans" && (
        <div className="pt-plans">
          {rows.map((row, index) => (
            <PixelCard key={index} radius={22} className="pt-pixel">
              <article className={row.featured ? "pt-plan is-featured" : "pt-plan"}>
                {row.featured && <span className="pt-badge">{t("Featured")}</span>}
                <h3 className="pt-plan-name" dir="auto">
                  {row.label}
                </h3>
                {row.price && (
                  <p className="pt-plan-price" dir="auto">
                    {row.price}
                  </p>
                )}
                {row.note && (
                  <ul className="pt-plan-notes">
                    {row.note
                      .split("\n")
                      .filter((line) => line.trim())
                      .map((line, i) => (
                        <li key={i} dir="auto">
                          {line}
                        </li>
                      ))}
                  </ul>
                )}
              </article>
            </PixelCard>
          ))}
        </div>
      )}

      {layout === "list" && (
        <ul className="pt-list">
          {rows.map((row, index) => (
            <li key={index} className={row.featured ? "pt-row is-featured" : "pt-row"}>
              <span className="pt-row-main">
                <span className="pt-row-label" dir="auto">
                  {row.label}
                </span>
                <span className="pt-row-dots" aria-hidden="true" />
                <span className="pt-row-price" dir="auto">
                  {row.price}
                </span>
              </span>
              {row.note && (
                <span className="pt-row-note" dir="auto">
                  {row.note}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
