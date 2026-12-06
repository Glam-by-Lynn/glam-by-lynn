"use client";

/**
 * Full-screen viewer for gallery posts, shared by /gallery and the homepage
 * hero. Shows `posts[index]` with previous/next navigation within `posts`.
 */

import { useEffect } from "react";
import { ChevronLeft, ChevronRight, Instagram, Music, Sparkles, X } from "lucide-react";

import { GalleryPost } from "@/types";
import { altTextFor } from "./media";

export function SourceIcon({
  sourceType,
  className = "h-4 w-4",
}: {
  sourceType?: string;
  className?: string;
}) {
  switch (sourceType) {
    case "instagram":
      return <Instagram className={className} />;
    case "tiktok":
      return <Music className={className} />;
    case "original":
      return <Sparkles className={className} />;
    default:
      return null;
  }
}

interface GalleryLightboxProps {
  posts: GalleryPost[];
  /** Index of the open post, or null when closed. */
  index: number | null;
  onClose: () => void;
  onNavigate: (index: number) => void;
}

export function GalleryLightbox({ posts, index, onClose, onNavigate }: GalleryLightboxProps) {
  const post = index !== null ? posts[index] : undefined;
  const hasPrevious = index !== null && index > 0;
  const hasNext = index !== null && index < posts.length - 1;

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && hasPrevious) onNavigate(index - 1);
      if (e.key === "ArrowRight" && hasNext) onNavigate(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, hasPrevious, hasNext, onClose, onNavigate]);

  if (!post || index === null) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Gallery viewer"
    >
      {/* Close Button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-10 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
        aria-label="Close lightbox"
      >
        <X className="h-6 w-6" />
      </button>

      {/* Navigation Buttons */}
      {hasPrevious && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onNavigate(index - 1);
          }}
          className="absolute left-4 z-10 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
          aria-label="Previous"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}

      {hasNext && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onNavigate(index + 1);
          }}
          className="absolute right-4 z-10 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
          aria-label="Next"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      )}

      {/* Content */}
      <div className="relative max-h-[90vh] max-w-[90vw]" onClick={(e) => e.stopPropagation()}>
        {post.mediaType === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element -- full-size view of a remote, expiring URL
          <img
            src={post.mediaUrl}
            alt={altTextFor(post)}
            className="max-h-[90vh] max-w-[90vw] object-contain"
          />
        ) : (
          <video
            key={post.id}
            src={post.mediaUrl}
            poster={post.thumbnailUrl}
            controls
            autoPlay
            playsInline
            className="max-h-[90vh] max-w-[90vw] object-contain"
          />
        )}

        {/* Caption & Meta */}
        {(post.caption || post.externalPermalink) && (
          <div className="absolute right-0 bottom-0 left-0 bg-black/70 p-4 text-white">
            {post.caption && <p className="text-sm md:text-base">{post.caption}</p>}
            <div className="mt-2 flex items-center gap-3">
              {post.sourceType && (
                <div className="flex items-center gap-1 text-xs">
                  <SourceIcon sourceType={post.sourceType} />
                  <span className="capitalize">{post.sourceType}</span>
                </div>
              )}
              {post.tags && post.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {post.tags.map((tag) => (
                    <span key={tag} className="rounded bg-white/20 px-2 py-1 text-xs">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
              {post.externalPermalink && (
                <a
                  href={post.externalPermalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1 rounded bg-white/20 px-2 py-1 text-xs transition-colors hover:bg-white/30"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Instagram className="h-3 w-3" />
                  View on Instagram
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
