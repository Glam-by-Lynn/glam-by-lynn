/**
 * OpenGraph Image Templates
 *
 * Reusable templates rendered by @vercel/og's `ImageResponse`. JSX here is
 * a small Yoga-style subset — no flex `gap`, `display: 'flex'` required on
 * every container, no nested text spans without explicit display, etc.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { CSSProperties, ReactElement } from "react";
import { ImageResponse } from "@vercel/og";

export const brandColors = {
  background: "#000000",
  surface: "#0F0F10",
  surfaceMuted: "#1A1A1C",
  foreground: "#FFFFFF",
  secondary: "#FFB6C1", // Light Pink
  secondaryDeep: "#E091A6",
  muted: "#D7D7D7",
  mutedSubtle: "#9C9C9E",
  success: "#22C55E",
  danger: "#F87171",
};

export const OG_SIZE = { width: 1200, height: 630 } as const;

const fontStack = "Geist, sans-serif";

/**
 * Geist (the site's typeface, SIL OFL 1.1), bundled so previews render in the
 * brand font at real weights. Without a loaded font @vercel/og falls back to
 * a single regular-weight face, so every "bold" heading rendered thin.
 * Read from disk (Node.js runtime); literal paths let Next trace the files
 * into the deployment.
 */
async function loadFonts() {
  const [regular, semibold, bold] = await Promise.all([
    readFile(join(process.cwd(), "src/assets/fonts/Geist-Regular.ttf")),
    readFile(join(process.cwd(), "src/assets/fonts/Geist-SemiBold.ttf")),
    readFile(join(process.cwd(), "src/assets/fonts/Geist-Bold.ttf")),
  ]);
  return [
    { name: "Geist", data: regular, weight: 400 as const, style: "normal" as const },
    { name: "Geist", data: semibold, weight: 600 as const, style: "normal" as const },
    { name: "Geist", data: bold, weight: 700 as const, style: "normal" as const },
  ];
}

interface RenderOptions {
  /** How long the CDN keeps a data-driven preview before regenerating it. */
  cacheSeconds?: number;
  /**
   * "jpeg" for photo previews. @vercel/og only emits PNG, which stores photos
   * at 750 KB–1 MB per preview; WhatsApp is widely reported to drop preview
   * images much over ~600 KB. Re-encoding as JPEG brings them well under.
   * Text-only cards stay PNG: already small, and sharper.
   */
  format?: "png" | "jpeg";
}

/** Render a template at OG size with the brand fonts. */
export async function renderOgImage(
  element: ReactElement,
  { cacheSeconds, format = "png" }: RenderOptions = {}
): Promise<Response> {
  const png = new ImageResponse(element, { ...OG_SIZE, fonts: await loadFonts() });
  const headers: Record<string, string> = {};
  if (cacheSeconds) {
    headers["Cache-Control"] =
      `public, max-age=0, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 7}`;
  }
  if (format === "png") {
    for (const [key, value] of Object.entries(headers)) png.headers.set(key, value);
    return png;
  }

  const sharp = (await import("sharp")).default;
  const jpeg = await sharp(Buffer.from(await png.arrayBuffer()))
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: { ...headers, "Content-Type": "image/jpeg" },
  });
}

/**
 * Ask Cloudinary for a JPEG at the size the preview draws. @vercel/og cannot
 * decode WebP, and most product photos are WebP: those previews rendered as
 * an empty image. Resizing also keeps generation fast. Other hosts (e.g.
 * Instagram's CDN, which already serves JPEG) pass through unchanged.
 */
export function ogImageSource(
  url: string | undefined | null,
  { width, height, crop }: { width: number; height: number; crop: "fill" | "limit" }
): string | undefined {
  if (!url) return undefined;
  const marker = "/image/upload/";
  if (!url.includes("res.cloudinary.com") || !url.includes(marker)) return url;
  const gravity = crop === "fill" ? ",g_auto" : "";
  return url.replace(marker, `${marker}f_jpg,q_auto:good,c_${crop}${gravity},w_${width},h_${height}/`);
}

/**
 * Trim a description to a sentence-boundary near `max` characters. Avoids
 * the classic "cut mid-word" ugliness in social previews.
 */
export function trimDescription(text: string | undefined | null, max = 160): string {
  if (!text) return "";
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max + 1);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > max * 0.6 ? slice.slice(0, lastSpace) : slice.slice(0, max);
  return cut.replace(/[,;:.\-–—]+$/, "") + "…";
}

/** Brand wordmark used in the corner of every template. */
function Wordmark({ size = 36 }: { size?: number }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        fontSize: size,
        fontWeight: 700,
        letterSpacing: "-0.02em",
        color: brandColors.foreground,
      }}
    >
      <span style={{ display: "flex" }}>Glam by&nbsp;</span>
      <span style={{ display: "flex", color: brandColors.secondary }}>Lynn</span>
    </div>
  );
}

function LocationStrip() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        fontSize: 22,
        color: brandColors.mutedSubtle,
      }}
    >
      <span style={{ display: "flex" }}>📍 Kitui &amp; Nairobi, Kenya</span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Product template — left half: hero image; right half: name/price/desc.    */
/* -------------------------------------------------------------------------- */

interface ProductTemplateProps {
  name: string;
  description: string;
  price: string;
  comparePrice?: string;
  category?: string;
  brand?: string;
  inStock: boolean;
  imageUrl?: string;
}

const productStyles: Record<string, CSSProperties> = {
  root: {
    display: "flex",
    flexDirection: "row",
    width: "100%",
    height: "100%",
    backgroundColor: brandColors.background,
    fontFamily: fontStack,
  },
  imagePane: {
    display: "flex",
    width: 540,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: brandColors.surfaceMuted,
    position: "relative",
    overflow: "hidden",
  },
  imageGlow: {
    position: "absolute",
    top: -180,
    left: -180,
    width: 600,
    height: 600,
    borderRadius: 600,
    background: `radial-gradient(circle, ${brandColors.secondary}33 0%, transparent 70%)`,
    display: "flex",
  },
  productImage: {
    display: "flex",
    width: "92%",
    height: "92%",
    objectFit: "contain" as const,
    zIndex: 1,
  },
  imagePlaceholder: {
    display: "flex",
    fontSize: 140,
    color: brandColors.secondary,
    zIndex: 1,
  },
  infoPane: {
    display: "flex",
    flexDirection: "column",
    flex: 1,
    padding: "56px 60px",
    backgroundColor: brandColors.background,
  },
  headerRow: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 36,
  },
  pillRow: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
    flexShrink: 0,
  },
  categoryPill: {
    display: "flex",
    padding: "8px 18px",
    backgroundColor: brandColors.secondary,
    color: brandColors.background,
    fontSize: 22,
    fontWeight: 600,
    borderRadius: 999,
    marginRight: 12,
  },
  brandPill: {
    display: "flex",
    padding: "8px 18px",
    backgroundColor: "transparent",
    border: `2px solid ${brandColors.surfaceMuted}`,
    color: brandColors.muted,
    fontSize: 22,
    fontWeight: 600,
    borderRadius: 999,
  },
  productName: {
    display: "flex",
    fontSize: 54,
    fontWeight: 700,
    letterSpacing: "-0.02em",
    color: brandColors.foreground,
    lineHeight: 1.1,
    marginBottom: 22,
    flexShrink: 0,
    maxHeight: 144,
    overflow: "hidden",
  },
  description: {
    display: "flex",
    fontSize: 24,
    color: brandColors.muted,
    lineHeight: 1.4,
    marginBottom: 24,
    flexShrink: 0,
    // Three lines: a fourth pushed the price into the footer rule.
    maxHeight: 102,
    overflow: "hidden",
  },
  priceRow: {
    display: "flex",
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 12,
    flexShrink: 0,
  },
  priceMain: {
    display: "flex",
    fontSize: 60,
    fontWeight: 700,
    letterSpacing: "-0.02em",
    color: brandColors.secondary,
    marginRight: 18,
  },
  priceCompare: {
    display: "flex",
    fontSize: 30,
    color: brandColors.mutedSubtle,
    textDecoration: "line-through",
  },
  footerRow: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: "auto",
    paddingTop: 28,
    borderTop: `1px solid ${brandColors.surfaceMuted}`,
  },
  stockBadgeOK: {
    display: "flex",
    padding: "8px 18px",
    backgroundColor: `${brandColors.success}26`,
    color: brandColors.success,
    fontSize: 22,
    fontWeight: 600,
    borderRadius: 999,
  },
  stockBadgeOut: {
    display: "flex",
    padding: "8px 18px",
    backgroundColor: `${brandColors.danger}26`,
    color: brandColors.danger,
    fontSize: 22,
    fontWeight: 600,
    borderRadius: 999,
  },
};

export function ProductOGTemplate({
  name,
  description,
  price,
  comparePrice,
  category,
  brand,
  inStock,
  imageUrl,
}: ProductTemplateProps) {
  return (
    <div style={productStyles.root}>
      {/* Image pane */}
      <div style={productStyles.imagePane}>
        <div style={productStyles.imageGlow} />
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" style={productStyles.productImage} />
        ) : (
          <div style={productStyles.imagePlaceholder}>✨</div>
        )}
      </div>

      {/* Info pane */}
      <div style={productStyles.infoPane}>
        <div style={productStyles.headerRow}>
          <Wordmark size={32} />
        </div>

        {(category || brand) && (
          <div style={productStyles.pillRow}>
            {category && <div style={productStyles.categoryPill}>{category}</div>}
            {brand && <div style={productStyles.brandPill}>{brand}</div>}
          </div>
        )}

        <div style={productStyles.productName}>{name}</div>

        {description && <div style={productStyles.description}>{description}</div>}

        <div style={productStyles.priceRow}>
          <div style={productStyles.priceMain}>{price}</div>
          {comparePrice && <div style={productStyles.priceCompare}>{comparePrice}</div>}
        </div>

        <div style={productStyles.footerRow}>
          <div style={inStock ? productStyles.stockBadgeOK : productStyles.stockBadgeOut}>
            {inStock ? "In Stock" : "Out of Stock"}
          </div>
          <LocationStrip />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Service template — left: the package photo; right: who pays what.         */
/* -------------------------------------------------------------------------- */

export interface ServicePriceRow {
  label: string;
  value: string;
  suffix?: string;
}

interface ServiceTemplateProps {
  name: string;
  description: string;
  imageUrl?: string;
  /** Short pills, e.g. ["Bridal party", "5–15 bridesmaids"]. */
  badges: string[];
  prices: ServicePriceRow[];
}

export const SERVICE_IMAGE_PANE = { width: 500, height: 630 } as const;

const serviceStyles: Record<string, CSSProperties> = {
  root: {
    display: "flex",
    flexDirection: "row",
    width: "100%",
    height: "100%",
    backgroundColor: brandColors.background,
    fontFamily: fontStack,
  },
  imagePane: {
    display: "flex",
    width: SERVICE_IMAGE_PANE.width,
    height: "100%",
    backgroundColor: brandColors.surfaceMuted,
    position: "relative",
    overflow: "hidden",
  },
  image: {
    display: "flex",
    width: "100%",
    height: "100%",
    objectFit: "cover" as const,
  },
  imagePlaceholder: {
    display: "flex",
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 140,
    color: brandColors.secondary,
  },
  infoPane: {
    display: "flex",
    flexDirection: "column",
    flex: 1,
    padding: "52px 56px",
    position: "relative",
    overflow: "hidden",
  },
  glow: {
    position: "absolute",
    top: -220,
    right: -220,
    width: 600,
    height: 600,
    borderRadius: 600,
    background: `radial-gradient(circle, ${brandColors.secondary}2A 0%, transparent 65%)`,
    display: "flex",
  },
  header: { display: "flex", marginBottom: 28 },
  pillRow: { display: "flex", flexDirection: "row", marginBottom: 18, flexShrink: 0 },
  pillPrimary: {
    display: "flex",
    padding: "7px 18px",
    backgroundColor: brandColors.secondary,
    color: brandColors.background,
    fontSize: 21,
    fontWeight: 600,
    borderRadius: 999,
    marginRight: 10,
  },
  pillSecondary: {
    display: "flex",
    padding: "7px 18px",
    border: `2px solid ${brandColors.surfaceMuted}`,
    color: brandColors.muted,
    fontSize: 21,
    fontWeight: 600,
    borderRadius: 999,
  },
  name: {
    display: "flex",
    fontSize: 52,
    fontWeight: 700,
    letterSpacing: "-0.02em",
    color: brandColors.foreground,
    lineHeight: 1.08,
    marginBottom: 22,
    maxHeight: 116,
    overflow: "hidden",
    flexShrink: 0,
  },
  priceTable: { display: "flex", flexDirection: "column", marginBottom: 18, flexShrink: 0 },
  priceRow: {
    display: "flex",
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingBottom: 8,
    marginBottom: 8,
    borderBottom: `1px solid ${brandColors.surfaceMuted}`,
  },
  priceLabel: { display: "flex", fontSize: 26, color: brandColors.muted },
  priceValueWrap: { display: "flex", flexDirection: "row", alignItems: "baseline" },
  priceValue: {
    display: "flex",
    fontSize: 36,
    fontWeight: 700,
    letterSpacing: "-0.01em",
    color: brandColors.secondary,
  },
  priceSuffix: { display: "flex", fontSize: 20, color: brandColors.mutedSubtle, marginLeft: 8 },
  description: {
    display: "flex",
    fontSize: 22,
    lineHeight: 1.4,
    color: brandColors.mutedSubtle,
    maxHeight: 62,
    overflow: "hidden",
  },
  footer: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: "auto",
    paddingTop: 18,
  },
  cta: {
    display: "flex",
    padding: "8px 18px",
    backgroundColor: `${brandColors.secondary}22`,
    color: brandColors.secondary,
    fontSize: 21,
    fontWeight: 600,
    borderRadius: 999,
  },
};

export function ServiceOGTemplate({ name, description, imageUrl, badges, prices }: ServiceTemplateProps) {
  // With several price rows there is no room for more than a teaser line.
  const showDescription = Boolean(description) && prices.length <= 3;
  return (
    <div style={serviceStyles.root}>
      <div style={serviceStyles.imagePane}>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" style={serviceStyles.image} />
        ) : (
          <div style={serviceStyles.imagePlaceholder}>✨</div>
        )}
      </div>

      <div style={serviceStyles.infoPane}>
        <div style={serviceStyles.glow} />
        <div style={serviceStyles.header}>
          <Wordmark size={30} />
        </div>

        {badges.length > 0 && (
          <div style={serviceStyles.pillRow}>
            {badges.map((badge, i) => (
              <div key={badge} style={i === 0 ? serviceStyles.pillPrimary : serviceStyles.pillSecondary}>
                {badge}
              </div>
            ))}
          </div>
        )}

        <div style={serviceStyles.name}>{name}</div>

        {prices.length > 0 ? (
          <div style={serviceStyles.priceTable}>
            {prices.map((row) => (
              <div key={row.label} style={serviceStyles.priceRow}>
                <div style={serviceStyles.priceLabel}>{row.label}</div>
                <div style={serviceStyles.priceValueWrap}>
                  <div style={serviceStyles.priceValue}>{row.value}</div>
                  {row.suffix && <div style={serviceStyles.priceSuffix}>{row.suffix}</div>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ ...serviceStyles.priceValue, marginBottom: 18 }}>Contact for pricing</div>
        )}

        {showDescription && <div style={serviceStyles.description}>{description}</div>}

        <div style={serviceStyles.footer}>
          <div style={serviceStyles.cta}>Book online or on WhatsApp</div>
          <LocationStrip />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Generic / homepage / page-level fallback                                  */
/* -------------------------------------------------------------------------- */

interface BaseTemplateProps {
  title: string;
  description?: string;
  badge?: string;
}

const baseStyles: Record<string, CSSProperties> = {
  root: {
    display: "flex",
    flexDirection: "column",
    width: "100%",
    height: "100%",
    padding: 60,
    backgroundColor: brandColors.background,
    fontFamily: fontStack,
    position: "relative",
    overflow: "hidden",
  },
  glow: {
    position: "absolute",
    top: -200,
    right: -160,
    width: 640,
    height: 640,
    borderRadius: 640,
    background: `radial-gradient(circle, ${brandColors.secondary}33 0%, transparent 65%)`,
    display: "flex",
  },
  header: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 36,
    zIndex: 1,
  },
  body: {
    display: "flex",
    flexDirection: "column",
    flex: 1,
    justifyContent: "center",
    zIndex: 1,
    maxWidth: 1000,
  },
  badge: {
    display: "flex",
    padding: "10px 22px",
    backgroundColor: brandColors.secondary,
    color: brandColors.background,
    fontSize: 24,
    fontWeight: 600,
    borderRadius: 999,
    alignSelf: "flex-start",
    marginBottom: 22,
  },
  title: {
    display: "flex",
    fontSize: 68,
    fontWeight: 700,
    letterSpacing: "-0.02em",
    color: brandColors.foreground,
    lineHeight: 1.1,
    marginBottom: 26,
    flexShrink: 0,
  },
  description: {
    display: "flex",
    fontSize: 30,
    color: brandColors.muted,
    lineHeight: 1.4,
    flexShrink: 0,
  },
  footer: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: "auto",
    paddingTop: 28,
    borderTop: `1px solid ${brandColors.surfaceMuted}`,
    zIndex: 1,
  },
};

export function BaseOGTemplate({ title, description, badge }: BaseTemplateProps) {
  return (
    <div style={baseStyles.root}>
      <div style={baseStyles.glow} />
      <div style={baseStyles.header}>
        <Wordmark size={40} />
      </div>
      <div style={baseStyles.body}>
        {badge && <div style={baseStyles.badge}>{badge}</div>}
        <div style={baseStyles.title}>{title}</div>
        {description && <div style={baseStyles.description}>{description}</div>}
      </div>
      <div style={baseStyles.footer}>
        <LocationStrip />
      </div>
    </div>
  );
}

export const HOMEPAGE_LOOK_TILE = { width: 286, height: 299 } as const;

interface HomepageTemplateProps {
  /** Up to four gallery stills (featured first, then newest). */
  looks: string[];
  bridalFrom?: string;
  makeupFrom?: string;
  /** Two-line headline; defaults to "Bridal & Event" / "Makeup". */
  headline?: [string, string];
}

const homeStyles: Record<string, CSSProperties> = {
  root: {
    display: "flex",
    flexDirection: "row",
    width: "100%",
    height: "100%",
    backgroundColor: brandColors.background,
    fontFamily: fontStack,
  },
  collage: {
    display: "flex",
    flexDirection: "row",
    flexWrap: "wrap",
    width: 600,
    height: "100%",
    padding: 10,
    alignContent: "space-between",
    justifyContent: "space-between",
  },
  tile: {
    display: "flex",
    width: HOMEPAGE_LOOK_TILE.width,
    height: HOMEPAGE_LOOK_TILE.height,
    borderRadius: 18,
    objectFit: "cover" as const,
  },
  single: { display: "flex", width: 580, height: 610, borderRadius: 18, objectFit: "cover" as const },
  info: {
    display: "flex",
    flexDirection: "column",
    flex: 1,
    padding: "54px 54px 48px",
    position: "relative",
    overflow: "hidden",
  },
  glow: {
    position: "absolute",
    top: -200,
    right: -200,
    width: 560,
    height: 560,
    borderRadius: 560,
    background: `radial-gradient(circle, ${brandColors.secondary}33 0%, transparent 65%)`,
    display: "flex",
  },
  headline: {
    display: "flex",
    flexDirection: "column",
    fontSize: 58,
    fontWeight: 700,
    letterSpacing: "-0.02em",
    lineHeight: 1.05,
    color: brandColors.foreground,
    marginTop: 34,
    marginBottom: 30,
  },
  priceRow: { display: "flex", flexDirection: "column", marginBottom: 16 },
  priceLabel: { display: "flex", fontSize: 22, color: brandColors.mutedSubtle, marginBottom: 2 },
  priceValue: {
    display: "flex",
    fontSize: 40,
    fontWeight: 700,
    letterSpacing: "-0.01em",
    color: brandColors.secondary,
  },
  footer: { display: "flex", flexDirection: "column", marginTop: "auto" },
  cta: {
    display: "flex",
    alignSelf: "flex-start",
    padding: "12px 26px",
    backgroundColor: brandColors.secondary,
    color: brandColors.background,
    fontSize: 24,
    fontWeight: 700,
    borderRadius: 999,
    marginBottom: 20,
  },
};

export function HomepageOGTemplate({
  looks,
  bridalFrom,
  makeupFrom,
  headline = ["Bridal & Event", "Makeup"],
}: HomepageTemplateProps) {
  // Without photos the collage would be empty boxes: keep the text card.
  if (looks.length === 0) {
    return (
      <BaseOGTemplate
        title={headline.join(" ")}
        description={
          bridalFrom
            ? `Bridal packages from ${bridalFrom}. Book online or on WhatsApp.`
            : "Professional makeup in Kitui and Nairobi, Kenya. Book online or on WhatsApp."
        }
        badge="✨ Glam by Lynn"
      />
    );
  }

  const tiles = looks.length >= 4 ? looks.slice(0, 4) : looks.slice(0, 1);
  return (
    <div style={homeStyles.root}>
      <div style={homeStyles.collage}>
        {tiles.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" style={tiles.length === 1 ? homeStyles.single : homeStyles.tile} />
        ))}
      </div>

      <div style={homeStyles.info}>
        <div style={homeStyles.glow} />
        <Wordmark size={34} />
        <div style={homeStyles.headline}>
          <span style={{ display: "flex" }}>{headline[0]}</span>
          <span style={{ display: "flex" }}>{headline[1]}</span>
        </div>

        {bridalFrom && (
          <div style={homeStyles.priceRow}>
            <div style={homeStyles.priceLabel}>Bridal packages from</div>
            <div style={homeStyles.priceValue}>{bridalFrom}</div>
          </div>
        )}
        {makeupFrom && (
          <div style={homeStyles.priceRow}>
            <div style={homeStyles.priceLabel}>Makeup from</div>
            <div style={homeStyles.priceValue}>{makeupFrom}</div>
          </div>
        )}

        <div style={homeStyles.footer}>
          <div style={homeStyles.cta}>Book at glambylynn.com</div>
          <LocationStrip />
        </div>
      </div>
    </div>
  );
}

export function GenericPageOGTemplate({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return <BaseOGTemplate title={title} description={description} />;
}
