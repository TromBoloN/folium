"use client";

import { LEAF_BODY, LEAF_VEINS } from "@/components/leaf-mark";
import type { ThemeEffectProps } from "../../manifest";
import "./effects.css";
import { leafCount, leafField } from "./leaves";

type Vars = React.CSSProperties & Record<`--${string}`, string>;

/**
 * Folium's moving layer: flat leaves, drawn from the logo's own leaf, drifting down behind the
 * page and swaying as they go. About one in four leans toward amber; the rest follow the accent.
 * Decoration only (aria-hidden, no text, no pointer events), CSS keyframes on transform and
 * opacity, and everything that loops has `loop` so it pauses with the tab.
 *
 * Budget (docs/themes.md section 11):
 *   Immersive: 16 leaves on desktop, 7 on a phone
 *   Balanced:   7 on desktop, 3 on a phone
 *   Subtle motion: 4 / 2 leaves, resting still
 * Minimal, motion off, reduced motion and save-data never get here; the still watermark in theme.css stays.
 */
export default function FoliumLeaves({ mobile, subtle, intensity }: ThemeEffectProps) {
  const leaves = leafField(subtle ? (mobile ? 2 : 4) : leafCount({ mobile, intensity }));
  return (
    <div className="default-leaves">
      {leaves.map((leaf, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed set of decorative particles
          key={i}
          className={subtle ? "default-leaf" : "default-leaf loop"}
          data-warm={leaf.warm || undefined}
          data-still={subtle || undefined}
          style={
            {
              "--x": `${leaf.x}%`,
              "--y": `${leaf.y}%`,
              "--size": `${leaf.size}px`,
              "--fall": `${leaf.fall}s`,
              "--sway": `${leaf.sway}s`,
              "--delay": `${leaf.delay}s`,
              "--drift": `${leaf.drift}px`,
              "--spin": `${leaf.spin}deg`,
              "--swing": `${leaf.swing}px`,
              "--o": `${leaf.opacity}`,
            } as Vars
          }
        >
          <svg aria-hidden viewBox="0 0 32 32" className={subtle ? "default-leaf-art" : "default-leaf-art loop"}>
            <path d={LEAF_BODY} fill="currentColor" />
            <path d={LEAF_VEINS} className="default-leaf-veins" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          </svg>
        </span>
      ))}
    </div>
  );
}
