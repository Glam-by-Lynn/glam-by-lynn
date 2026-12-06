import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { HeroMosaic, arrangeMosaic } from "../HeroMosaic";
import { altTextFor } from "@/components/gallery/media";
import { GalleryPost } from "@/types";

function post(id: string, overrides: Partial<GalleryPost> = {}): GalleryPost {
  return {
    id,
    mediaType: "image",
    mediaUrl: `https://scontent.cdninstagram.com/${id}.jpg?oe=1`,
    caption: `Look ${id}`,
    sourceType: "instagram",
    isFeatured: false,
    displayOrder: 0,
    publishedAt: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

const reel = (id: string) =>
  post(id, {
    mediaType: "video",
    mediaUrl: `https://scontent.cdninstagram.com/${id}.mp4`,
    thumbnailUrl: `https://scontent.cdninstagram.com/${id}-poster.jpg`,
  });

describe("arrangeMosaic", () => {
  it("moves the first reel into the lead slot and keeps the rest in order", () => {
    const ids = arrangeMosaic([post("a"), post("b"), reel("r"), post("c"), post("d")]).map(
      (p) => p.id
    );
    expect(ids).toEqual(["r", "a", "b", "c", "d"]);
  });

  it("keeps API order (featured first) when there is no reel", () => {
    const ids = arrangeMosaic([post("a"), post("b"), post("c"), post("d"), post("e")]).map(
      (p) => p.id
    );
    expect(ids).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("uses only the first five posts", () => {
    expect(arrangeMosaic([1, 2, 3, 4, 5, 6, 7].map((n) => post(String(n))))).toHaveLength(5);
  });
});

describe("altTextFor", () => {
  it("ignores emoji-only captions", () => {
    expect(altTextFor(post("a", { caption: "💃🏻💃🏻" }))).toBe("Makeup look by Glam by Lynn");
  });

  it("appends a caption that has words", () => {
    expect(altTextFor(post("a", { caption: "Soft glam ✨" }))).toBe(
      "Makeup look by Glam by Lynn: Soft glam ✨"
    );
  });
});

describe("HeroMosaic", () => {
  const posts = [post("a"), reel("r"), post("b"), post("c"), post("d")];

  it("renders five tiles, loading Instagram stills directly and reels as posters", () => {
    render(<HeroMosaic posts={posts} />);

    const tiles = screen.getAllByRole("button", { name: /^Open/ });
    expect(tiles).toHaveLength(5);
    expect(tiles[0]).toHaveAccessibleName(/^Open reel/);

    const leadImage = within(tiles[0]).getByRole("img");
    expect(leadImage).toHaveAttribute("src", "https://scontent.cdninstagram.com/r-poster.jpg");
    expect(within(tiles[1]).getByRole("img")).toHaveAttribute("src", posts[0].mediaUrl);
  });

  it("does not autoplay without a desktop viewport (jsdom has no matchMedia)", () => {
    render(<HeroMosaic posts={posts} />);
    expect(screen.queryByTestId("hero-autoplay-reel")).not.toBeInTheDocument();
  });

  it("opens the clicked look in the viewer and closes on Escape", async () => {
    render(<HeroMosaic posts={posts} />);

    await userEvent.click(screen.getAllByRole("button", { name: /^Open/ })[2]);
    const viewer = screen.getByRole("dialog", { name: "Gallery viewer" });
    expect(within(viewer).getByText("Look b")).toBeInTheDocument();

    await userEvent.keyboard("{ArrowRight}");
    expect(within(viewer).getByText("Look c")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
