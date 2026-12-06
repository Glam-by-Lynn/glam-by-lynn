/**
 * @jest-environment node
 */
jest.mock("@vercel/og", () => ({ ImageResponse: jest.fn() }));

import { ogImageSource } from "../og-templates";

const cloudinary = "https://res.cloudinary.com/demo/image/upload/v1/products/gloss.webp";

describe("ogImageSource", () => {
  it("asks Cloudinary for a JPEG at the drawn size", () => {
    expect(ogImageSource(cloudinary, { width: 540, height: 630, crop: "limit" })).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_jpg,q_auto:good,c_limit,w_540,h_630/v1/products/gloss.webp"
    );
  });

  it("adds automatic gravity when cropping to fill", () => {
    expect(ogImageSource(cloudinary, { width: 500, height: 630, crop: "fill" })).toContain(
      "/upload/f_jpg,q_auto:good,c_fill,g_auto,w_500,h_630/"
    );
  });

  it("passes other hosts through and handles empty values", () => {
    const ig = "https://scontent.cdninstagram.com/look.jpg?oe=1";
    expect(ogImageSource(ig, { width: 10, height: 10, crop: "fill" })).toBe(ig);
    expect(ogImageSource(undefined, { width: 10, height: 10, crop: "fill" })).toBeUndefined();
    expect(ogImageSource("", { width: 10, height: 10, crop: "fill" })).toBeUndefined();
  });
});
