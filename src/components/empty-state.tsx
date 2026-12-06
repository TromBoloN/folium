import type { LucideIcon } from "lucide-react";
import { TrL } from "@/lib/i18n/client";

type Props = { icon: LucideIcon; title: string; description: string; children?: React.ReactNode };

/** An empty state: a small leaf-motif icon beside a title, one line of copy and the next step. Left-aligned. */
export function EmptyState({ icon: Icon, title, description, children }: Props) {
  return (
    <div
      data-slot="empty-state"
      className="tile reveal flex flex-col gap-4 border-dashed p-5 sm:flex-row sm:items-start sm:gap-5 sm:p-6"
    >
      <span aria-hidden className="relative flex size-14 shrink-0 items-center justify-center">
        <span className="leaf-veins absolute inset-0 opacity-25" />
        <span
          data-slot="empty-icon"
          className="relative flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground shadow-tile"
        >
          <Icon className="size-5" />
        </span>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-balance font-display font-medium text-xl">
            <TrL text={title} />
          </h2>
          <p className="max-w-prose text-pretty text-muted-foreground text-sm">
            <TrL text={description} />
          </p>
        </div>
        {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
      </div>
    </div>
  );
}
