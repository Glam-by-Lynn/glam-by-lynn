"use client";

/**
 * Summary of the active class filters under the filter bar: how many classes
 * match, one removable chip per selected filter, and "Reset all". Renders
 * nothing while no filter is applied.
 */

import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getTopicLabel } from "@/lib/classes";

interface ActiveClassFiltersProps {
  /** Label of the selected skill level, if any (e.g. "Advanced"). */
  levelLabel?: string | null;
  topics: string[];
  /** Matching classes; null while loading. */
  total: number | null;
  onRemoveLevel: () => void;
  onRemoveTopic: (topic: string) => void;
  onReset: () => void;
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary py-1 pr-1 pl-3 text-sm font-medium text-secondary-foreground">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label} filter`}
        className="rounded-full p-0.5 transition-colors hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:outline-none"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </span>
  );
}

export function ActiveClassFilters({
  levelLabel,
  topics,
  total,
  onRemoveLevel,
  onRemoveTopic,
  onReset,
}: ActiveClassFiltersProps) {
  if (!levelLabel && topics.length === 0) return null;

  const count =
    total === null
      ? "Finding classes…"
      : total === 1
        ? "1 class matches"
        : `${total} classes match`;

  return (
    <div
      className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4"
      aria-label="Selected filters"
      role="region"
    >
      <span className="mr-1 text-sm text-muted-foreground" aria-live="polite">
        {count}
      </span>
      {levelLabel && <FilterChip label={levelLabel} onRemove={onRemoveLevel} />}
      {topics.map((topic) => (
        <FilterChip key={topic} label={getTopicLabel(topic)} onRemove={() => onRemoveTopic(topic)} />
      ))}
      <Button type="button" variant="ghost" size="sm" onClick={onReset} className="ml-auto underline-offset-4 hover:underline">
        Reset all
      </Button>
    </div>
  );
}
