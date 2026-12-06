"use client";

/**
 * Multi-select topic chips. With `allLabel`, a leading chip clears the
 * selection (used as the public "All Topics" filter); without it, it is a
 * plain picker (admin class forms).
 */

import { Button } from "@/components/ui/button";
import { CLASS_TOPICS, toggleTopic } from "@/lib/classes";

interface TopicToggleGroupProps {
  selected: string[];
  onChange: (topics: string[]) => void;
  allLabel?: string;
  /** Accessible name for the group, e.g. "Filter by topic". */
  label: string;
}

export function TopicToggleGroup({ selected, onChange, allLabel, label }: TopicToggleGroupProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {allLabel && (
        <Button
          type="button"
          variant={selected.length === 0 ? "secondary" : "outline"}
          size="sm"
          aria-pressed={selected.length === 0}
          onClick={() => onChange([])}
        >
          {allLabel}
        </Button>
      )}
      {CLASS_TOPICS.map((topic) => {
        const on = selected.includes(topic.value);
        return (
          <Button
            key={topic.value}
            type="button"
            variant={on ? "secondary" : "outline"}
            size="sm"
            aria-pressed={on}
            onClick={() => onChange(toggleTopic(selected, topic.value))}
          >
            {topic.label}
          </Button>
        );
      })}
    </div>
  );
}
