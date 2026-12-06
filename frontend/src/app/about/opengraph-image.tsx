/**
 * About OpenGraph Image
 * Generates dynamic OG image for about page
 */

import { GenericPageOGTemplate, renderOgImage } from '@/lib/og-templates';

export const runtime = 'nodejs';
export const alt = 'About Us - Glam by Lynn';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function Image() {
  return renderOgImage(
    <GenericPageOGTemplate
      title="About Glam by Lynn"
      description="Your trusted beauty partner in Kitui and Nairobi, Kenya"
    />
  );
}
