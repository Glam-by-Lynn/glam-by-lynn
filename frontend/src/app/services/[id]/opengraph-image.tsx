/**
 * Service Detail OpenGraph Image
 *
 * The package's own photo beside who pays what (bride, bridesmaids each,
 * mother), its category and group size. Duration is left out until stored
 * durations say whether they are per person or per booking.
 */

import { API_BASE_URL, API_ENDPOINTS } from "@/config/api";
import {
  GenericPageOGTemplate,
  OG_SIZE,
  SERVICE_IMAGE_PANE,
  ServiceOGTemplate,
  ogImageSource,
  renderOgImage,
  trimDescription,
} from "@/lib/og-templates";
import {
  formatKsh,
  getGroupSizeLabel,
  getRolePrices,
  getServiceCategoryLabel,
} from "@/lib/services";
import type { ServicePackage } from "@/types";

export const runtime = "nodejs";
export const alt = "Service - Glam by Lynn";
export const size = OG_SIZE;
export const contentType = "image/jpeg";

const ONE_HOUR = 60 * 60;

/** The package, "missing" for a 404, or null when the API couldn't be reached. */
async function getService(id: string): Promise<ServicePackage | "missing" | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${API_ENDPOINTS.SERVICES.DETAIL(id)}`, {
      cache: "no-store",
    });
    if (res.status === 404) return "missing";
    if (!res.ok) return null;
    return (await res.json()) as ServicePackage;
  } catch (error) {
    console.error("OG service fetch failed", error);
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pkg = await getService(id);

  // A brief API outage must not leave "not available" in a chat app's
  // preview cache: only a real 404 says so.
  if (!pkg) {
    return renderOgImage(
      <GenericPageOGTemplate
        title="Bridal & Event Makeup"
        description="Book makeup by Glam by Lynn in Kitui and Nairobi, online or on WhatsApp."
      />,
      { format: "jpeg" }
    );
  }

  if (pkg === "missing") {
    return renderOgImage(
      <GenericPageOGTemplate
        title="Service not available"
        description="This service may have been removed. Browse the full Glam by Lynn catalogue at glambylynn.com."
      />,
      { format: "jpeg" }
    );
  }

  const group = getGroupSizeLabel(pkg);
  return renderOgImage(
    <ServiceOGTemplate
      name={pkg.name}
      description={trimDescription(pkg.description, 110)}
      imageUrl={ogImageSource(pkg.image_url, { ...SERVICE_IMAGE_PANE, crop: "fill" })}
      badges={[getServiceCategoryLabel(pkg), ...(group ? [group] : [])]}
      prices={getRolePrices(pkg).map((p) => ({
        label: p.label,
        value: formatKsh(p.amount),
        suffix: p.each ? "each" : undefined,
      }))}
    />,
    { format: "jpeg", cacheSeconds: ONE_HOUR }
  );
}
