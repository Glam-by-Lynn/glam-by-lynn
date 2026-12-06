/**
 * Display helpers for gallery posts, shared by the gallery page and homepage.
 */
import { GalleryPost } from "@/types";

/**
 * Instagram CDN URLs are signed, expire within days and change on every sync,
 * so they bypass the Next image optimizer (whose host allowlist rejects them)
 * and load straight from Instagram, which allows embedding.
 */
export function shouldBypassOptimizer(post: GalleryPost): boolean {
  return post.sourceType === "instagram";
}

/** The still image for a tile: a reel's poster, or the photo itself. */
export function stillImageUrl(post: GalleryPost): string {
  return post.thumbnailUrl || post.mediaUrl;
}

const ALT_PREFIX = "Makeup look by Glam by Lynn";

/**
 * Alt text for a post. Most Instagram captions are emoji only ("💃🏻💃🏻"),
 * which describe nothing to a screen reader, so a caption is appended only
 * when it contains letters.
 */
export function altTextFor(post: GalleryPost): string {
  const caption = post.caption?.replace(/\s+/g, " ").trim() ?? "";
  if (!/\p{L}/u.test(caption)) return ALT_PREFIX;
  const short = caption.length > 120 ? `${caption.slice(0, 117)}…` : caption;
  return `${ALT_PREFIX}: ${short}`;
}
