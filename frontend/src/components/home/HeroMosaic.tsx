"use client";

/**
 * Homepage hero mosaic: five gallery looks beside the headline.
 *
 * Posts arrive in the gallery API's order (admin-featured first, then the
 * newest), so curation is simply "feature it in the admin". The tall lead tile
 * takes the first reel among the five (reels are portrait, so they fit it);
 * the rest keep their order around it.
 *
 * The lead reel plays muted on a loop only on desktop, after the page has
 * loaded, while it is on screen, and never for reduced-motion or data-saver
 * visitors. Everywhere else a reel is its poster with a play badge, and plays
 * in the viewer when tapped.
 */

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";

import { GalleryLightbox } from "@/components/gallery/GalleryLightbox";
import { altTextFor, shouldBypassOptimizer, stillImageUrl } from "@/components/gallery/media";
import { cn } from "@/lib/utils";
import { GalleryPost } from "@/types";

export const HERO_MOSAIC_SIZE = 5;

/** Put the first reel (if any) in the lead slot, keeping the others in order. */
export function arrangeMosaic(posts: GalleryPost[]): GalleryPost[] {
  const selected = posts.slice(0, HERO_MOSAIC_SIZE);
  const leadIndex = selected.findIndex((p) => p.mediaType === "video");
  if (leadIndex <= 0) return selected;
  return [selected[leadIndex], ...selected.filter((_, i) => i !== leadIndex)];
}

function canAutoplay(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  const desktop = window.matchMedia("(min-width: 1024px)").matches;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return desktop && !reducedMotion && !connection?.saveData;
}

/** Muted looping reel that loads only after page load and plays only while visible. */
function AutoplayReel({ post }: { post: GalleryPost }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | undefined>(undefined);

  // Attach the source only once the page has finished loading, so the reel
  // never competes with the page's own images and scripts.
  useEffect(() => {
    if (!canAutoplay()) return;
    const attach = () => setSrc(post.mediaUrl);
    if (document.readyState === "complete") {
      attach();
      return;
    }
    window.addEventListener("load", attach, { once: true });
    return () => window.removeEventListener("load", attach);
  }, [post.mediaUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!src || !video || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          video.play().catch(() => {
            /* autoplay refused: the poster stays */
          });
        } else {
          video.pause();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [src]);

  if (!src) return null;
  return (
    <video
      ref={videoRef}
      src={src}
      poster={post.thumbnailUrl}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full object-cover"
      data-testid="hero-autoplay-reel"
    />
  );
}

export function HeroMosaic({ posts }: { posts: GalleryPost[] }) {
  const tiles = arrangeMosaic(posts);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <>
      <div className="grid h-[360px] grid-cols-3 grid-rows-2 gap-2 sm:h-[440px] md:gap-3 lg:h-[520px]">
        {tiles.map((post, index) => {
          const lead = index === 0;
          return (
            <button
              key={post.id}
              type="button"
              onClick={() => setOpenIndex(index)}
              aria-label={`Open ${post.mediaType === "video" ? "reel" : "photo"}: ${altTextFor(post)}`}
              className={cn(
                "group relative overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10",
                "focus-visible:ring-2 focus-visible:ring-[#FFB6C1] focus-visible:outline-none",
                lead && "row-span-2"
              )}
            >
              <Image
                src={stillImageUrl(post)}
                alt={altTextFor(post)}
                fill
                priority={lead}
                sizes={lead ? "(min-width: 1024px) 18vw, 34vw" : "(min-width: 1024px) 18vw, 33vw"}
                unoptimized={shouldBypassOptimizer(post)}
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
              {lead && post.mediaType === "video" && <AutoplayReel post={post} />}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
              {post.mediaType === "video" && (
                <span className="pointer-events-none absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm">
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <GalleryLightbox
        posts={tiles}
        index={openIndex}
        onClose={() => setOpenIndex(null)}
        onNavigate={setOpenIndex}
      />
    </>
  );
}
