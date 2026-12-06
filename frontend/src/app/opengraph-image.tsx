/**
 * Homepage OpenGraph Image
 *
 * A collage of four gallery looks (admin-featured first, then the newest)
 * beside live starting prices and a booking call to action. The photos are
 * baked into the PNG, so Instagram's expiring image URLs don't matter once
 * it renders; the CDN regenerates it daily to pick up new looks and prices.
 */

import { getActiveServices, getGalleryStills } from "@/lib/og-data";
import { HOMEPAGE_LOOK_TILE, HomepageOGTemplate, OG_SIZE, ogImageSource, renderOgImage } from "@/lib/og-templates";
import { formatKsh, summarizeStartingPrices } from "@/lib/services";

export const runtime = "nodejs";
// Live data: render per request (the CDN caches it), never at build time.
export const dynamic = "force-dynamic";
export const alt = "Glam by Lynn: bridal and event makeup in Kitui and Nairobi";
export const size = OG_SIZE;
export const contentType = "image/jpeg";

const ONE_DAY = 60 * 60 * 24;

export default async function Image() {
  const [stills, services] = await Promise.all([getGalleryStills(4), getActiveServices()]);
  const { bridalFrom, makeupFrom } = summarizeStartingPrices(services);

  return renderOgImage(
    <HomepageOGTemplate
      looks={stills.map((src) => ogImageSource(src, { ...HOMEPAGE_LOOK_TILE, crop: "fill" })!)}
      bridalFrom={bridalFrom !== null ? formatKsh(bridalFrom) : undefined}
      makeupFrom={makeupFrom !== null ? formatKsh(makeupFrom) : undefined}
    />,
    { format: "jpeg", cacheSeconds: ONE_DAY }
  );
}
