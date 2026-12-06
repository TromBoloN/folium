import { Archive, ArrowRightLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Pill } from "@/components/ui/pill";
import { ProgressBar } from "@/components/ui/progress-bar";
import { solidStyle } from "@/lib/color";
import { type I18n, plural } from "@/lib/i18n/core";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { ChangeChips } from "../../schedule/components/change-chips";
import type { Chip } from "../../schedule/format";
import { OverlapWarning } from "../../timetable/components/overlap-warning";
import { findConflicts } from "../../timetable/logic";
import type { TimetableSlot } from "../../timetable/types";
import type { CourseWithSlots } from "../queries";

/** What a course card shows besides the course itself; worked out on the page from the schedule. */
export type CourseCardStats = {
  /** "Wed 10:00", "On now, until 09:10"; null when nothing is coming up. */
  next: { label: string; location: string | null; chips: Chip[] } | null;
  /** This course has the soonest class of all (or is in session): the one solid card on the screen. */
  isNext: boolean;
  changesThisWeek: number;
  /** From the meeting log: the next meeting to log, of how many. */
  meeting: { next: number; total: number | null; finished: boolean } | null;
  /** Campus courses with a total and at least one mark: skips left before the attendance target. */
  skipsLeft: number | null;
};

type Props = {
  courses: CourseWithSlots[];
  stats: Record<string, CourseCardStats>;
};

export async function CourseList({ courses, stats }: Props) {
  const i18n = await getI18n();
  const { t } = i18n;
  const active = courses.filter((c) => !c.archivedAt);
  const archived = courses.filter((c) => c.archivedAt);
  const conflicts = findConflicts(active.flatMap((c) => c.slots));

  return (
    <div className="flex flex-col gap-6">
      {active.length > 0 ? (
        <ul className="auto-grid gap-3 [--col-min:16rem]">
          {active.map((c, i) => (
            <CourseCard key={c.id} course={c} stats={stats[c.id]} conflicts={conflicts} index={i} i18n={i18n} />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">{t("All your courses are archived.")}</p>
      )}

      {archived.length > 0 ? (
        <details className="group">
          <summary className="flex min-h-(--hit) w-fit cursor-pointer list-none items-center gap-2 rounded-md text-muted-foreground text-sm hover:text-foreground">
            <Archive aria-hidden className="size-4" />
            {t("Archived ({n})", { n: archived.length })}
            <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
          </summary>
          <ul className="auto-grid mt-3 gap-3 [--col-min:16rem]">
            {archived.map((c) => (
              <CourseCard key={c.id} course={c} stats={stats[c.id]} muted i18n={i18n} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/**
 * Calm course card: name, next meeting, and Meeting 7/14. SKS, meeting days and campus stay on the course page.
 * The course with the soonest class is the one solid card: course colour fill, text in the colour that reads on it.
 */
function CourseCard({
  course,
  stats,
  conflicts,
  index,
  muted,
  i18n,
}: {
  course: CourseWithSlots;
  stats: CourseCardStats;
  conflicts?: Map<string, TimetableSlot[]>;
  index?: number;
  muted?: boolean;
  i18n: I18n;
}) {
  const { t } = i18n;
  const solid = stats.isNext && !muted;
  const clashing = conflicts
    ? [...new Set(course.slots.flatMap((s) => conflicts.get(s.id) ?? []).map((o) => o.course.code ?? o.course.name))]
    : [];
  // Warnings and change chips are drawn for the page's surface, so on the solid card they sit on one.
  const tray = (children: React.ReactNode) =>
    solid ? (
      <span className="w-fit max-w-full rounded-lg bg-surface-1 px-2 py-1 text-foreground">{children}</span>
    ) : (
      children
    );
  const quiet = solid ? undefined : "text-muted-foreground";

  return (
    <li className={cn("h-full", index !== undefined && "reveal")} style={{ "--i": index } as React.CSSProperties}>
      <Link
        href={`/courses/${course.id}`}
        data-slot="course-card"
        style={{ "--tint": course.color, ...(solid ? solidStyle(course.color) : null) } as React.CSSProperties}
        className={cn(
          "tile group/course flex h-full min-w-0 flex-col gap-3 p-4 pl-5 transition-transform duration-(--dur-fast) hover:-translate-y-0.5",
          solid ? "tile-solid" : !muted && "tile-tinted",
        )}
      >
        <span
          aria-hidden
          data-slot="course-rail"
          className="absolute inset-y-0 left-0 w-1 rounded-l-[inherit] bg-(--tint)"
        />
        <span className="flex items-start justify-between gap-2">
          <span className="flex min-w-0 flex-col gap-1">
            {course.code ? <span className={cn("font-medium text-sm", quiet)}>{course.code}</span> : null}
            <span data-slot="course-name" className="font-display font-medium text-xl leading-tight">
              {course.name}
            </span>
            {stats.changesThisWeek > 0 ? (
              <Pill tone={solid ? "accent" : "warning"} className="w-fit">
                <ArrowRightLeft aria-hidden />
                {t(plural(stats.changesThisWeek, "{n} change this week", "{n} changes this week"), {
                  n: stats.changesThisWeek,
                })}
              </Pill>
            ) : null}
          </span>
          <ChevronRight
            aria-hidden
            className={cn(
              "mt-1 size-4 shrink-0 transition-transform duration-(--dur-fast) group-hover/course:translate-x-0.5",
              quiet,
            )}
          />
        </span>

        {!muted && stats.next ? (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="font-medium tabular-nums">{stats.next.label}</span>
            {stats.next.location ? <span className={quiet}>· {stats.next.location}</span> : null}
            {stats.next.chips.length > 0 ? tray(<ChangeChips chips={stats.next.chips} />) : null}
          </span>
        ) : null}

        {stats.meeting && !muted ? (
          <MeetingProgressLine meeting={stats.meeting} skipsLeft={stats.skipsLeft} solid={solid} i18n={i18n} />
        ) : null}

        {clashing.length > 0 ? tray(<OverlapWarning withNames={clashing} />) : null}
      </Link>
    </li>
  );
}

/** Compact "Meeting 7/14" (or "Meeting 7") with a bar; skips warning only when close to or over the limit. */
function MeetingProgressLine({
  meeting,
  skipsLeft,
  solid,
  i18n,
}: {
  meeting: NonNullable<CourseCardStats["meeting"]>;
  skipsLeft: number | null;
  solid: boolean;
  i18n: I18n;
}) {
  const { t } = i18n;
  const { next, total, finished } = meeting;
  const text = finished
    ? t("All {total} meetings done", { total: total ?? 0 })
    : total === null
      ? t("Meeting {n}", { n: next })
      : t("Meeting {n}/{total}", { n: next, total });
  const showSkipsWarning = skipsLeft !== null && skipsLeft <= 1;
  return (
    // On the solid card the bar is drawn in the text colour: its fill would vanish into a fill of the course colour.
    <span
      className="mt-auto flex flex-col gap-1.5 text-sm"
      style={solid ? ({ "--tint": "var(--on-solid)" } as React.CSSProperties) : undefined}
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className={cn("tabular-nums", !solid && "text-muted-foreground")}>{text}</span>
        {showSkipsWarning ? (
          <span
            className={cn(
              "font-medium text-xs tabular-nums",
              !solid && (skipsLeft < 0 ? "text-destructive" : "text-warning"),
            )}
          >
            {skipsLeft < 0
              ? t(plural(-skipsLeft, "{n} skip over the limit", "{n} skips over the limit"), { n: -skipsLeft })
              : t(plural(skipsLeft, "{n} skip left", "{n} skips left"), { n: skipsLeft })}
          </span>
        ) : null}
      </span>
      {total !== null ? (
        <ProgressBar value={(next - 1) / total} className="bg-[color-mix(in_oklab,var(--tint)_18%,transparent)]" />
      ) : null}
    </span>
  );
}
