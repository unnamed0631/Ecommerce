import { useEffect } from "react";

const SITE_NAME = "AniMerch";

export const DEFAULT_TITLE = "AniMerch — Anime Figures & Collectibles";

export const DEFAULT_DESCRIPTION =
  "Shop anime figures, collectibles, plushies and merch from the series you love. " +
  "Curated scales, prize figures, nendoroids and more, shipped worldwide.";

export type SeoType = "website" | "product" | "article";

export interface SeoOptions {
  /** Page title without the site suffix; the suffix is added automatically. */
  title: string;
  description?: string;
  /** Route path used for the canonical URL, e.g. `/product/abc`. */
  path?: string;
  /** Absolute or root-relative image URL for social previews. */
  image?: string;
  type?: SeoType;
  /** Keep private/empty pages out of search results. */
  noindex?: boolean;
  /** Structured data (JSON-LD), serialized and injected into <head>. */
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

export const getSiteUrl = (): string => {
  const configured = import.meta.env.VITE_SITE_URL?.trim();

  if (configured) return configured.replace(/\/+$/, "");

  return window.location.origin;
};

const absoluteUrl = (value: string): string => {
  if (/^https?:\/\//i.test(value)) return value;

  return new URL(value.startsWith("/") ? value : `/${value}`, `${getSiteUrl()}/`).toString();
};

const upsertMeta = (attr: "name" | "property", key: string, content: string): void => {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);

  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }

  tag.setAttribute("content", content);
};

const removeMeta = (attr: "name" | "property", key: string): void => {
  document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)?.remove();
};

const upsertLink = (rel: string, href: string): void => {
  let tag = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);

  if (!tag) {
    tag = document.createElement("link");
    tag.setAttribute("rel", rel);
    document.head.appendChild(tag);
  }

  tag.setAttribute("href", href);
};

const JSON_LD_ID = "seo-json-ld";

const setJsonLd = (jsonLd: SeoOptions["jsonLd"]): void => {
  document.getElementById(JSON_LD_ID)?.remove();

  if (!jsonLd) return;

  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.id = JSON_LD_ID;
  script.textContent = JSON.stringify(jsonLd);
  document.head.appendChild(script);
};

/** Strip HTML so product descriptions are safe and readable in meta tags. */
export const stripHtml = (value: string): string =>
  value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Keeps document metadata in sync with the current SPA route. Google executes
 * JavaScript and will pick these up; social scrapers usually do not, so this
 * does not replace server-side rendering or prerendering for link previews.
 */
export const useSEO = ({
  title,
  description,
  path,
  image,
  type = "website",
  noindex = false,
  jsonLd,
}: SeoOptions): void => {
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : undefined;
  const descriptionText = description?.trim() || DEFAULT_DESCRIPTION;

  useEffect(() => {
    const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
    const canonical = absoluteUrl(path ?? window.location.pathname);

    document.title = fullTitle;

    upsertMeta("name", "description", descriptionText);
    upsertMeta(
      "name",
      "robots",
      noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large",
    );

    upsertMeta("property", "og:site_name", SITE_NAME);
    upsertMeta("property", "og:title", fullTitle);
    upsertMeta("property", "og:description", descriptionText);
    upsertMeta("property", "og:type", type);
    upsertMeta("property", "og:url", canonical);

    upsertMeta("name", "twitter:card", image ? "summary_large_image" : "summary");
    upsertMeta("name", "twitter:title", fullTitle);
    upsertMeta("name", "twitter:description", descriptionText);

    if (image) {
      const imageUrl = absoluteUrl(image);

      upsertMeta("property", "og:image", imageUrl);
      upsertMeta("name", "twitter:image", imageUrl);
    } else {
      removeMeta("property", "og:image");
      removeMeta("name", "twitter:image");
    }

    upsertLink("canonical", canonical);
    setJsonLd(
      serializedJsonLd ? (JSON.parse(serializedJsonLd) as SeoOptions["jsonLd"]) : undefined,
    );

    return () => {
      document.getElementById(JSON_LD_ID)?.remove();
    };
  }, [title, descriptionText, path, image, type, noindex, serializedJsonLd]);
};
