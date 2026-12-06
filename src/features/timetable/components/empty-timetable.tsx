import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Tr } from "@/lib/i18n/client";

/** No course has a class time yet: what to do next. Shared by the Week and By day views. */
export function EmptyTimetable() {
  return (
    <EmptyState
      icon={CalendarDays}
      title="Your timetable is empty"
      description="Add class times to a course and they'll show up here, week by week."
    >
      <Button asChild size="sm">
        <Link href="/courses/timetable/new">
          <Tr k="Add a class time" />
        </Link>
      </Button>
    </EmptyState>
  );
}
