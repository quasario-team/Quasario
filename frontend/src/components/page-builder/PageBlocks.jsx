import { createElement, lazy, Suspense, useEffect, useRef, useState } from "react";
import { t } from "../../i18n/i18n";
import { embedAddress } from "../../lib/pageTools";
import { PriceTable } from "../profile/PriceTable";
import { StyledText } from "./StyledText";
import { ButtonBlock, DividerBlock, FaqBlock, StatsBlock } from "./builder/SiteBlocks";
import { CanvasView } from "./builder/FreeCanvas";

// The heavy picture styles and the sound player are loaded only when the visitor gets near them.
const named = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));
const AudioPlayer = named(() => import("./AudioPlayer"), "AudioPlayer");
const GridPictures = named(() => import("./GridPictures"), "GridPictures");
const AccordionCards = named(() => import("./ExtraCards"), "AccordionCards");
const FlexCards = named(() => import("./ExtraCards"), "FlexCards");
const FlipCards = named(() => import("./ExtraCards"), "FlipCards");
const MirrorCards = named(() => import("./MirrorCards"), "MirrorCards");
const LayoutGrid = named(() => import("./LayoutGrid"), "LayoutGrid");
const CircularGallery = named(() => import("./CircularGallery"), "CircularGallery");
const SuperFlow = named(() => import("./SuperFlow"), "SuperFlow");
const StoryCards = named(() => import("./StoryCards"), "StoryCards");
const FolderFloat = named(() => import("./FolderFloat"), "FolderFloat");

// Draws its children only when it is close to the screen (400px before), and while they load shows a grey box.
function WhenNear({ children, height = 320 }) {
  const ref = useRef(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const box = ref.current;
    if (near || !box) return undefined;
    if (!("IntersectionObserver" in window)) {
      const timer = setTimeout(() => setNear(true), 0);
      return () => clearTimeout(timer);
    }
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          watcher.disconnect();
        }
      },
      { rootMargin: "400px 0px" },
    );
    watcher.observe(box);
    return () => watcher.disconnect();
  }, [near]);

  const waiting = <div className="skeleton pb-skeleton" style={{ minHeight: height }} aria-hidden="true" />;
  return (
    <div ref={ref}>
      {near ? <Suspense fallback={waiting}>{children}</Suspense> : waiting}
    </div>
  );
}

// Phase 27: how the blocks of a page are drawn (the page itself and the preview in the editor).

function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// The pictures come in with the animation the owner chose, when they reach the screen.
// "none" = no animation. Motion is skipped for people who asked their system for less motion.
function Reveal({ animation = "none", index = 0, className = "", children }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(animation === "none");

  useEffect(() => {
    if (shown) return undefined;
    const box = ref.current;
    if (!box || !("IntersectionObserver" in window)) {
      const timer = setTimeout(() => setShown(true), 0);
      return () => clearTimeout(timer);
    }
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          watcher.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    watcher.observe(box);
    return () => watcher.disconnect();
  }, [shown]);

  return (
    <div
      ref={ref}
      className={`reveal reveal-${animation}${shown ? " is-in" : ""} ${className}`}
      style={{ "--reveal-delay": `${Math.min(index, 8) * 70}ms` }}
    >
      {children}
    </div>
  );
}

function TextBlock({ block }) {
  if (block.layout === "heading") {
    return <StyledText as="h2" className="pb-heading" body={block.body} style={block.style} />;
  }
  if (block.layout === "quote") {
    return <StyledText as="blockquote" className="pb-quote" body={block.body} style={block.style} />;
  }
  return <StyledText as="p" className="pb-text" body={block.body} style={block.style} />;
}

function ItemWords({ item, showPrice }) {
  if (!item.title && !item.text && !(showPrice && item.price)) return null;
  return (
    <div className="pb-words">
      {item.title && (
        <p className="pb-item-title" dir="auto">
          {item.title}
        </p>
      )}
      {item.text && (
        <p className="pb-item-text" dir="auto">
          {item.text}
        </p>
      )}
      {showPrice && item.price && (
        <p className="pb-price" dir="auto">
          {item.price}
        </p>
      )}
    </div>
  );
}

function ImagesBlock({ block }) {
  const { items } = block;
  const animation = "none"; // the pictures have no entrance animation any more
  if (items.length === 0) return null;
  const layout = block.layout || "gallery";

  if (layout === "cards") {
    return (
      <WhenNear>
        <StoryCards items={items} />
      </WhenNear>
    );
  }

  if (layout === "mirror") {
    return (
      <WhenNear>
        <MirrorCards items={items} />
      </WhenNear>
    );
  }

  if (layout === "grid") {
    return (
      <WhenNear>
        <GridPictures items={items} style={block.style} />
      </WhenNear>
    );
  }
  if (layout === "flip") {
    return (
      <WhenNear>
        <FlipCards items={items} />
      </WhenNear>
    );
  }
  if (layout === "accordion") {
    return (
      <WhenNear>
        <AccordionCards items={items} />
      </WhenNear>
    );
  }
  if (layout === "flex") {
    return (
      <WhenNear>
        <FlexCards items={items} />
      </WhenNear>
    );
  }
  if (layout === "layoutgrid") {
    return (
      <WhenNear>
        <LayoutGrid items={items} />
      </WhenNear>
    );
  }
  if (layout === "circular") {
    return (
      <WhenNear>
        <CircularGallery items={items} />
      </WhenNear>
    );
  }
  if (layout === "superflow") {
    return (
      <WhenNear>
        <SuperFlow items={items} />
      </WhenNear>
    );
  }

  if (layout === "services") {
    // One row per service: picture on one side, words on the other (they swap every row).
    return (
      <div className="pb-services">
        {items.map((item, index) => (
          <Reveal key={item.id} animation={animation} index={index} className="pb-service">
            <div className="pb-service-photo">
              <Photo url={item.image} alt={item.title ?? ""} />
            </div>
            <ItemWords item={item} showPrice />
          </Reveal>
        ))}
      </div>
    );
  }

  return (
    <div className={`pb-images pb-${layout}`}>
      {items.map((item, index) => (
        <Reveal key={item.id} animation={animation} index={index} className="pb-item">
          <div className="pb-photo">
            <Photo url={item.image} alt={item.title ?? ""} />
          </div>
          <ItemWords item={item} showPrice={layout === "products"} />
        </Reveal>
      ))}
    </div>
  );
}

function VideoBlock({ block }) {
  if (block.video) {
    return (
      <div className="pb-video">
        {createElement("video", {
          src: block.video,
          controls: true,
          playsInline: true,
          preload: "metadata",
        })}
      </div>
    );
  }
  const embed = embedAddress(block.video_url);
  if (!embed) return null;
  return (
    <div className="pb-video">
      {createElement("iframe", {
        src: embed,
        title: t("Video"),
        loading: "lazy",
        allow: "accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen",
        allowFullScreen: true,
        referrerPolicy: "strict-origin-when-cross-origin",
      })}
    </div>
  );
}

export function PageBlock({ block }) {
  if (block.type === "text") return <TextBlock block={block} />;
  if (block.type === "images") return <ImagesBlock block={block} />;
  if (block.type === "video") return <VideoBlock block={block} />;
  if (block.type === "prices") return <PriceTable block={block} />;
  if (block.type === "button") return <ButtonBlock block={block} />;
  if (block.type === "divider") return <DividerBlock block={block} />;
  if (block.type === "faq") return <FaqBlock block={block} />;
  if (block.type === "stats") return <StatsBlock block={block} />;
  if (block.type === "canvas") return <CanvasView block={block} />;
  if (block.type === "audio" && block.audio) {
    return (
      <WhenNear height={90}>
        <AudioPlayer url={block.audio} name={block.body} />
      </WhenNear>
    );
  }
  return null;
}

// The file box of the page: each folder floats its files out when it opens.
export function FileBox({ folders }) {
  if (folders.length === 0) return null;

  return (
    <section className="pb-filebox" aria-label={t("File box")}>
      <h2 className="pb-filebox-title">{t("File box")}</h2>
      <div className="ff-grid">
        {folders.map((folder) => (
          <Suspense key={folder.id} fallback={<div className="skeleton" style={{ minHeight: 120 }} />}>
            <FolderFloat folder={folder} />
          </Suspense>
        ))}
      </div>
    </section>
  );
}
