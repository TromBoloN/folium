/**
 * The class that gets the one solid block in the By day list: the first one still to come
 * that is actually held (not cancelled, not waiting for a new date).
 *
 * Only the week we're in has a next class. In any other week nothing is past or still to come
 * relative to now, so its first class would be mislabelled as "next".
 */
export function focalRowId(week: {
  containsToday: boolean;
  days: { items: { id: string; past: boolean; status: string }[] }[];
}): string | undefined {
  if (!week.containsToday) return undefined;
  return week.days
    .flatMap((day) => day.items)
    .find((item) => !item.past && item.status !== "cancelled" && item.status !== "postponed")?.id;
}
