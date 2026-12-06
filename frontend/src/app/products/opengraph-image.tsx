/**
 * Products Listing OpenGraph Image
 * Generates dynamic OG image for products page
 */

import { GenericPageOGTemplate, renderOgImage } from '@/lib/og-templates';

export const runtime = 'nodejs';
export const alt = 'Beauty Products - Glam by Lynn';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function Image() {
  return renderOgImage(
    <GenericPageOGTemplate
      title="Premium Beauty Products"
      description="Curated selection of quality makeup and beauty products delivered to your door"
    />
  );
}
