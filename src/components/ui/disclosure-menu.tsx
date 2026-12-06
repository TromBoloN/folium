"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** The look of a link or button inside a DisclosureMenu. */
export const disclosureItem =
  "flex min-h-(--hit) items-center gap-2 rounded-md px-3 py-2 text-sm outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/30 aria-[current]:bg-accent aria-[current]:font-medium";

/**
 * A small menu of links. A native <details>, so it opens and closes without JavaScript;
 * with JavaScript it also closes on Escape (focus goes back to the trigger), on a click
 * or tap outside, and when the page changes. The panel is as wide as its longest item.
 * `summary` is the trigger's content, styled by `summaryClassName`; give it a `label`
 * when it is only an icon.
 */
export function DisclosureMenu({
  summary,
  summaryClassName,
  label,
  current,
  children,
}: {
  summary: React.ReactNode;
  summaryClassName: string;
  label?: string;
  /** The page being viewed is one of this menu's items. */
  current?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  // Navigating from inside the menu leaves it mounted (it lives in a shared layout), so close it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the pathname is the trigger, not a value read inside.
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const close = (e: Event) => {
      const el = ref.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node)) {
        el.open = false;
        if (e instanceof KeyboardEvent) el.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={ref} className="relative">
      <summary
        aria-label={label}
        aria-current={current ? "true" : undefined}
        className={cn("cursor-pointer list-none [&::-webkit-details-marker]:hidden", summaryClassName)}
      >
        {summary}
      </summary>
      <div className="panel absolute right-0 z-30 mt-2 flex w-max min-w-48 max-w-[calc(100vw-2rem)] flex-col gap-0.5 rounded-xl p-1.5">
        {children}
      </div>
    </details>
  );
}
