/**
 * Homepage — server component.
 *
 * Fetches the hero gallery looks, featured services, products, categories and
 * testimonials during server rendering so they appear in the initial HTML. The
 * page used to render its marketing copy immediately but load every listing
 * from a `useEffect`, so a crawler or social unfurler saw the chrome and none
 * of the catalogue (readiness finding H11).
 *
 * The requests also ran in sequence there; here they run in parallel.
 */

import type { Metadata } from "next";

import { siteConfig } from "@/lib/metadata";
import { getHomepageData, getStartingPrices } from "@/lib/server/catalog";
import { formatKsh } from "@/lib/services";

import HomePage from "./HomePage";

// Next requires this to be a statically analysable literal, so it can't
// reference CATALOG_REVALIDATE_SECONDS directly — keep the two in step.
export const revalidate = 300;

const SHARE_TITLE = "Glam by Lynn — Bridal & Event Makeup in Kitui & Nairobi";

/**
 * Share text under the homepage's link preview, quoting live starting
 * prices so it never goes stale. The preview image is ./opengraph-image.tsx.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { bridalFrom, makeupFrom } = await getStartingPrices();
  const prices = [
    bridalFrom !== null ? `Bridal packages from ${formatKsh(bridalFrom)}` : null,
    makeupFrom !== null ? `makeup from ${formatKsh(makeupFrom)}` : null,
  ].filter(Boolean);
  const description = [
    "Bridal, bridesmaid and event makeup in Kitui and Nairobi.",
    prices.length ? `${prices.join(", ")}.` : null,
    "Book online or on WhatsApp.",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    title: { absolute: SHARE_TITLE },
    description,
    alternates: { canonical: siteConfig.url },
    openGraph: {
      type: "website",
      locale: "en_KE",
      url: siteConfig.url,
      siteName: siteConfig.name,
      title: SHARE_TITLE,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: SHARE_TITLE,
      description,
      creator: "@glambylynn",
    },
  };
}

export default async function Page() {
  const { featuredServices, featuredProducts, categories, testimonials, heroPosts } =
    await getHomepageData();

  return (
    <HomePage
      featuredServices={featuredServices}
      featuredProducts={featuredProducts}
      categories={categories}
      testimonials={testimonials}
      heroPosts={heroPosts}
    />
  );
}
