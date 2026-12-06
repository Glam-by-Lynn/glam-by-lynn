/**
 * Makeup class topics, shared by the public classes page and the admin.
 * Values match the backend's CLASS_TOPICS.
 */

export const CLASS_TOPICS = [
  { value: "bridal", label: "Bridal" },
  { value: "everyday", label: "Everyday" },
  { value: "special_effects", label: "Special Effects" },
  { value: "editorial", label: "Editorial" },
  { value: "corrective", label: "Corrective" },
  { value: "stage_theater", label: "Stage/Theater" },
  { value: "airbrush", label: "Airbrush" },
  { value: "contouring", label: "Contouring" },
  { value: "eye_makeup", label: "Eye Makeup" },
  { value: "other", label: "Other" },
] as const;

export type ClassTopic = (typeof CLASS_TOPICS)[number]["value"];

export function getTopicLabel(topic: string): string {
  return CLASS_TOPICS.find((t) => t.value === topic)?.label ?? topic;
}

/** Add the topic if absent, remove it if present; keeps catalogue order. */
export function toggleTopic<T extends string>(selected: readonly T[], topic: T): T[] {
  const next = selected.includes(topic)
    ? selected.filter((t) => t !== topic)
    : [...selected, topic];
  const order = CLASS_TOPICS.map((t) => t.value as string);
  return next.sort((a, b) => order.indexOf(a) - order.indexOf(b));
}
