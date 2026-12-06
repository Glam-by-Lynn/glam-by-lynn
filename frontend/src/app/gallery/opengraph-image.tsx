/**
 * Gallery OpenGraph Image
 *
 * A collage of four gallery looks (admin-featured first, then the newest).
 * The CDN regenerates it daily to pick up new looks.
 */

import { getGalleryStills } from "@/lib/og-data";
import { HOMEPAGE_LOOK_TILE, HomepageOGTemplate, OG_SIZE, ogImageSource, renderOgImage } from "@/lib/og-templates";

export const runtime = "nodejs";
// Live data: render per request (the CDN caches it), never at build time.
export const dynamic = "force-dynamic";
export const alt = "Portfolio Gallery - Glam by Lynn";
export const size = OG_SIZE;
export const contentType = "image/jpeg";

const ONE_DAY = 60 * 60 * 24;

export default async function Image() {
  const stills = await getGalleryStills(4);
  return renderOgImage(
    <HomepageOGTemplate
      looks={stills.map((src) => ogImageSource(src, { ...HOMEPAGE_LOOK_TILE, crop: "fill" })!)}
      headline={["Makeup", "Portfolio"]}
    />,
    { format: "jpeg", cacheSeconds: ONE_DAY }
  );
}
