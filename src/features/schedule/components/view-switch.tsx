"use client";

import { CalendarDays, LayoutGrid, Rows3 } from "lucide-react";
import Link from "next/link";
import { rememberCoursesView } from "@/features/settings/actions";
import type { CoursesView } from "@/features/settings/schema";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/core";
import { cn } from "@/lib/utils";

const VIEWS: { value: CoursesView; label: MessageKey; icon: typeof LayoutGrid }[] = [
  { value: "cards", label: "Cards", icon: LayoutGrid },
  { value: "day", label: "By day", icon: Rows3 },
  { value: "week", label: "Week", icon: CalendarDays },
];

/**
 * Cards · By day · Week. The choice is in the URL (?view=, so a link opens the
 * same view) and remembered for next time. A quiet segmented control: equal
 * columns that share the width they're given, with the icon above the label
 * when there isn't room for both side by side (it never leaves its box).
 */
export function ViewSwitch({ current, week }: { current: CoursesView; week?: string }) {
  const t = useT();
  return (
    <nav aria-label={t("View")} className="@container w-full max-w-sm">
      <div className="grid grid-cols-3 gap-0.5 rounded-lg bg-muted p-0.5">
        {VIEWS.map((v) => {
          const active = v.value === current;
          const params = new URLSearchParams({ view: v.value });
          if (week && v.value !== "cards") params.set("week", week);
          return (
            <Link
              key={v.value}
              href={`/courses?${params}`}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                if (!active) void rememberCoursesView(v.value);
              }}
              className={cn(
                "flex min-h-(--hit) min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-2 py-1.5 text-center font-medium text-sm transition-colors duration-(--dur-fast) focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30 @min-[20rem]:flex-row @min-[20rem]:gap-1.5",
                active ? "bg-surface-1 text-foreground shadow-tile" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <v.icon aria-hidden className="size-4 shrink-0" />
              <span className="min-w-0 text-balance">{t(v.label)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
