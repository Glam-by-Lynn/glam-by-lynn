/**
 * Homepage Twitter Card Image — reuses the OG artwork. Route segment config
 * is declared here directly because Next.js must statically parse it
 * (re-exports break the build).
 */

import { OG_SIZE } from "@/lib/og-templates";
import OpenGraphImage from "./opengraph-image";

export const runtime = "nodejs";
// Live data: render per request (the CDN caches it), never at build time.
export const dynamic = "force-dynamic";
export const alt = "Glam by Lynn: bridal and event makeup in Kitui and Nairobi";
export const size = OG_SIZE;
export const contentType = "image/jpeg";

export default OpenGraphImage;
