/**
 * Services API client
 * Functions to interact with the booking and services backend API
 */

import { API_BASE_URL, API_ENDPOINTS } from "@/config/api";
import { ServicePackage, PaginatedResponse } from "@/types";

/**
 * Fetch all active service packages
 */
export async function getActiveServicePackages(): Promise<ServicePackage[]> {
  const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.SERVICES.LIST}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
    cache: "no-store", // Always fetch fresh data
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch service packages: ${response.statusText}`);
  }

  const data: PaginatedResponse<ServicePackage> = await response.json();
  return data.items;
}

/**
 * Fetch a single service package by ID
 */
export async function getServicePackageById(id: string): Promise<ServicePackage> {
  const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.SERVICES.DETAIL(id)}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch service package: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Format price for display
 */
export function formatPrice(price?: number | string): string {
  if (!price) return "Contact for pricing";
  const numPrice = typeof price === "string" ? parseFloat(price) : price;
  if (isNaN(numPrice)) return "Contact for pricing";
  return `KSh ${numPrice.toLocaleString()}`;
}

/**
 * Get package type display name
 */
export function getPackageTypeName(packageType: string): string {
  const typeNames: Record<string, string> = {
    bridal_large: "Large Bridal Package",
    bridal_small: "Small Bridal Package",
    bride_only: "Bride Only",
    regular: "Regular Makeup",
    classes: "Makeup Classes",
  };
  return typeNames[packageType] || packageType;
}

export interface RolePrice {
  /** Who the price is for: "Bride", "Bridesmaid", "Mother", "Per person". */
  label: string;
  amount: number;
  /** True for roles priced per head within a group (bridesmaids). */
  each: boolean;
}

function parsePrice(raw?: string | null): number | null {
  if (!raw) return null;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** A package's prices by role, in the order a customer reads them. */
export function getRolePrices(pkg: ServicePackage): RolePrice[] {
  const rows: Array<[string, string | undefined | null, boolean]> = [
    ["Bride", pkg.base_bride_price, false],
    ["Bridesmaid", pkg.base_maid_price, true],
    ["Mother", pkg.base_mother_price, false],
    ["Per person", pkg.base_other_price, false],
  ];
  return rows.flatMap(([label, raw, each]) => {
    const amount = parsePrice(raw);
    return amount === null ? [] : [{ label, amount, each }];
  });
}

/**
 * The price to lead with: the bride's for bridal packages, otherwise the
 * first role priced. Not the cheapest role: "from KSh 500" on a bridal
 * party (the mother's price) misleads.
 */
export function getLeadPrice(pkg: ServicePackage): number | null {
  return getRolePrices(pkg)[0]?.amount ?? null;
}

export function formatKsh(amount: number): string {
  return `KSh ${Math.round(amount).toLocaleString("en-KE")}`;
}

const BRIDAL_TYPES = new Set(["bridal_large", "bridal_small", "bride_only"]);

/** Short category for badges: "Bridal party", "Bridal", "Makeup", "Class". */
export function getServiceCategoryLabel(pkg: ServicePackage): string {
  switch (pkg.package_type) {
    case "bridal_large":
    case "bridal_small":
      return "Bridal party";
    case "bride_only":
      return "Bridal";
    case "regular":
      return "Makeup";
    case "classes":
      return "Class";
    default:
      return getPackageTypeName(pkg.package_type);
  }
}

/** "5–15 bridesmaids", "Up to 5 bridesmaids", or null when not a group package. */
export function getGroupSizeLabel(pkg: ServicePackage): string | null {
  const { min_maids: min, max_maids: max } = pkg;
  if (min && max) return `${min}–${max} bridesmaids`;
  if (max) return `Up to ${max} bridesmaids`;
  if (min) return `${min}+ bridesmaids`;
  return null;
}

/** One-line pitch used in share titles, e.g. "Bridal makeup for 5–15 bridesmaids". */
export function getServiceTagline(pkg: ServicePackage): string {
  const group = getGroupSizeLabel(pkg);
  if (pkg.package_type === "bride_only") return "Bridal makeup for the bride";
  if (BRIDAL_TYPES.has(pkg.package_type) && group) return `Bridal makeup for ${group}`;
  if (pkg.package_type === "regular") return "Makeup for any occasion";
  return getPackageTypeName(pkg.package_type);
}

/** "Bride KSh 2,500 · Bridesmaids KSh 1,500 each · Mother KSh 500". */
export function getSharePriceLine(pkg: ServicePackage): string | null {
  const parts = getRolePrices(pkg).map((p) =>
    p.each ? `${p.label}s ${formatKsh(p.amount)} each` : `${p.label} ${formatKsh(p.amount)}`
  );
  return parts.length ? parts.join(" · ") : null;
}

/**
 * Starting prices across all packages for the homepage: bridal packages lead
 * with the bride's price, everyday makeup with its per-person price.
 */
export function summarizeStartingPrices(pkgs: ServicePackage[]): {
  bridalFrom: number | null;
  makeupFrom: number | null;
} {
  const min = (values: Array<number | null>) => {
    const nums = values.filter((v): v is number => v !== null);
    return nums.length ? Math.min(...nums) : null;
  };
  return {
    bridalFrom: min(
      pkgs.filter((p) => BRIDAL_TYPES.has(p.package_type)).map((p) => parsePrice(p.base_bride_price))
    ),
    makeupFrom: min(
      pkgs.filter((p) => p.package_type === "regular").map((p) => getLeadPrice(p))
    ),
  };
}

/**
 * Get pricing description based on package type
 */
export function getPricingDescription(pkg: ServicePackage): string {
  const prices = [];

  if (pkg.base_bride_price) {
    prices.push(`Bride: ${formatPrice(pkg.base_bride_price)}`);
  }
  if (pkg.base_maid_price) {
    prices.push(`Maid: ${formatPrice(pkg.base_maid_price)}`);
  }
  if (pkg.base_mother_price) {
    prices.push(`Mother: ${formatPrice(pkg.base_mother_price)}`);
  }
  if (pkg.base_other_price) {
    prices.push(`Other: ${formatPrice(pkg.base_other_price)}`);
  }

  if (prices.length === 0) {
    return "Contact for pricing";
  }

  return prices.join(" • ");
}

/**
 * Get package features based on package data
 */
export function getPackageFeatures(pkg: ServicePackage): string[] {
  const features = [];

  // Duration is deliberately not listed: stored durations (40–60 min, even
  // for 15-person bridal parties) don't yet say whether they are per person
  // or per booking, so they are hidden until the data is reliable.

  // Facial inclusion
  if (pkg.includes_facial) {
    features.push("Professional facial included");
  }

  // Group size limits
  if (pkg.min_maids && pkg.max_maids) {
    features.push(`${pkg.min_maids}-${pkg.max_maids} maids/bridesmaids`);
  } else if (pkg.max_maids) {
    features.push(`Up to ${pkg.max_maids} maids/bridesmaids`);
  }

  // Package-specific features
  if (pkg.package_type === "bridal_large" || pkg.package_type === "bridal_small") {
    features.push("Perfect for weddings");
    features.push("Long-lasting makeup formula");
    features.push("Touch-up kit included");
  }

  if (pkg.package_type === "bride_only") {
    features.push("Personalized bridal consultation");
    features.push("Trial session available");
  }

  if (pkg.package_type === "regular") {
    features.push("Suitable for any occasion");
    features.push("Professional makeup application");
  }

  if (pkg.package_type === "classes") {
    features.push("Hands-on training");
    features.push("Product recommendations");
    features.push("Certificate of completion");
  }

  // On-location service (all packages)
  features.push("On-location service available");

  return features;
}
