/**
 * Data loaders for OpenGraph image routes. Each returns an
 * empty result on failure so a preview always renders, if more plainly.
 */

import { API_BASE_URL, API_ENDPOINTS } from "@/config/api";
import type { GalleryListResponse, ServicePackage } from "@/types";

async function getJson<T>(path: string, label: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, { cache: "no-store" });
    if (!res.ok) {
      console.error(`OG ${label} responded ${res.status}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (error) {
    console.error(`OG ${label} fetch failed`, error);
    return null;
  }
}

/** Active service packages, in catalogue order. */
export async function getActiveServices(): Promise<ServicePackage[]> {
  const payload = await getJson<ServicePackage[] | { items: ServicePackage[] }>(
    `${API_ENDPOINTS.SERVICES.LIST}?page_size=50`,
    "services"
  );
  if (!payload) return [];
  const items = Array.isArray(payload) ? payload : (payload.items ?? []);
  return items.filter((p) => p.is_active !== false);
}

/**
 * Still images for the first `count` gallery posts: admin-featured first,
 * then the newest (the API's order), using a reel's poster frame.
 */
export async function getGalleryStills(count: number): Promise<string[]> {
  const data = await getJson<GalleryListResponse>(
    `${API_ENDPOINTS.GALLERY.LIST}?page=1&page_size=${count}`,
    "gallery"
  );
  return (data?.items ?? [])
    .map((post) => post.thumbnailUrl || (post.mediaType === "image" ? post.mediaUrl : ""))
    .filter(Boolean);
}
