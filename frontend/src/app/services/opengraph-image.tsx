/**
 * Services OpenGraph Image
 *
 * A collage of the packages' own photos beside live starting prices (bridal
 * packages lead with the bride's price). Falls back to a text card when the
 * API is unreachable.
 */

import { getActiveServices } from "@/lib/og-data";
import { HOMEPAGE_LOOK_TILE, HomepageOGTemplate, OG_SIZE, ogImageSource, renderOgImage } from "@/lib/og-templates";
import { formatKsh, summarizeStartingPrices } from "@/lib/services";

export const runtime = "nodejs";
// Live data: render per request (the CDN caches it), never at build time.
export const dynamic = "force-dynamic";
export const alt = "Makeup Services - Glam by Lynn";
export const size = OG_SIZE;
export const contentType = "image/jpeg";

const ONE_HOUR = 60 * 60;

export default async function Image() {
  const services = await getActiveServices();
  const { bridalFrom, makeupFrom } = summarizeStartingPrices(services);
  const photos = services
    .map((pkg) => ogImageSource(pkg.image_url, { ...HOMEPAGE_LOOK_TILE, crop: "fill" }))
    .filter((src): src is string => Boolean(src));

  return renderOgImage(
    <HomepageOGTemplate
      looks={photos}
      headline={["Makeup", "Services"]}
      bridalFrom={bridalFrom !== null ? formatKsh(bridalFrom) : undefined}
      makeupFrom={makeupFrom !== null ? formatKsh(makeupFrom) : undefined}
    />,
    { format: "jpeg", cacheSeconds: ONE_HOUR }
  );
}
