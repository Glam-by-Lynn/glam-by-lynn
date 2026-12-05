import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import GalleryBrowser from "../GalleryBrowser";
import { fetchGalleryPosts } from "@/lib/gallery";
import { GalleryListResponse, GalleryPost } from "@/types";

jest.mock("@/lib/gallery", () => ({ fetchGalleryPosts: jest.fn() }));
jest.mock("@/components/Header", () => ({ Header: () => null }));
jest.mock("@/components/Footer", () => ({ Footer: () => null }));

const mockFetch = fetchGalleryPosts as jest.MockedFunction<typeof fetchGalleryPosts>;

const IG_URL = "https://scontent-arn2-1.cdninstagram.com/v/t51/photo.jpg?oe=6758ABCD&oh=sig";

function post(id: string, overrides: Partial<GalleryPost> = {}): GalleryPost {
  return {
    id,
    mediaType: "image",
    mediaUrl: `https://res.cloudinary.com/demo/${id}.jpg`,
    caption: `Post ${id}`,
    sourceType: "original",
    isFeatured: false,
    ...overrides,
  } as GalleryPost;
}

function listResponse(items: GalleryPost[], totalPages: number): GalleryListResponse {
  return { items, total: items.length * totalPages, page: 1, pageSize: 12, totalPages };
}

describe("GalleryBrowser", () => {
  beforeEach(() => mockFetch.mockReset());

  it("shows pagination using the API's camelCase totalPages", async () => {
    mockFetch.mockResolvedValue(listResponse([post("a")], 9));

    render(<GalleryBrowser initialPosts={[post("a")]} initialTotalPages={9} />);

    expect(screen.getByRole("button", { name: /next/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: "5" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /next/i }));

    await waitFor(() => expect(mockFetch).toHaveBeenLastCalledWith({ page: 2, pageSize: 12 }));
    // The client fetch must keep the page count, not reset it to undefined.
    expect(await screen.findByRole("button", { name: /previous/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: "2" })).toBeInTheDocument();
  });

  it("refreshes stale server-rendered posts in the background on mount", async () => {
    // Server HTML was cached before the Instagram sync: empty gallery.
    mockFetch.mockResolvedValue(
      listResponse([post("ig-1", { sourceType: "instagram", mediaUrl: IG_URL })], 9)
    );

    render(<GalleryBrowser initialPosts={[]} initialTotalPages={1} />);

    expect(mockFetch).toHaveBeenCalledWith({ page: 1, pageSize: 12 });
    expect(await screen.findByAltText("Post ig-1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /next/i })).toBeInTheDocument();
  });

  it("keeps server-rendered posts if the background refresh fails", async () => {
    mockFetch.mockRejectedValue(new Error("network down"));
    jest.spyOn(console, "error").mockImplementation(() => {});

    render(<GalleryBrowser initialPosts={[post("a")]} initialTotalPages={1} />);

    await waitFor(() => expect(mockFetch).toHaveBeenCalled());
    expect(screen.getByAltText("Post a")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /try again/i })).not.toBeInTheDocument();
  });

  it("loads Instagram images directly instead of through the image optimizer", async () => {
    const posts = [post("ig-1", { sourceType: "instagram", mediaUrl: IG_URL }), post("orig-1")];
    mockFetch.mockResolvedValue(listResponse(posts, 1));

    render(<GalleryBrowser initialPosts={posts} initialTotalPages={1} />);
    await waitFor(() => expect(mockFetch).toHaveBeenCalled());

    expect(screen.getByAltText("Post ig-1")).toHaveAttribute("src", IG_URL);
    expect(screen.getByAltText("Post orig-1").getAttribute("src")).toMatch(/^\/_next\/image\?url=/);
  });
});
