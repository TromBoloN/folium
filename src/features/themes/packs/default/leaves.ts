/**
 * The drifting leaves of the default theme: how many, and where and how each one moves.
 * Pure and deterministic (no Math.random: the same on the server and the client, and testable),
 * the same golden-ratio spread Night City uses so leaves never line up.
 */

export type Leaf = {
  /** Where it starts across the page, % of the width. */
  x: number;
  /** Where it rests when motion is "subtle" and it doesn't travel, % of the height. */
  y: number;
  /** Width in px. */
  size: number;
  /** Seconds to cross the screen. */
  fall: number;
  /** Seconds for one sway there and back. */
  sway: number;
  /** Seconds, negative: it is already part-way down when the page opens. */
  delay: number;
  /** Sideways drift over the fall, px (negative drifts left). */
  drift: number;
  /** Turn over the fall, degrees. */
  spin: number;
  /** How far it swings side to side, px. */
  swing: number;
  /** 0.10 to 0.20: faint enough that text on the page still reads. */
  opacity: number;
  /** Nudged toward amber, for a mixed canopy. */
  warm: boolean;
};

const spread = (i: number, seed: number) => (((i * 0.618034 + seed) % 1) + 1) % 1;
const round = (n: number) => Number(n.toFixed(2));

/**
 * docs/themes.md section 11 allows 8 particles on a phone and 24 on desktop; Night City's profiling
 * found rain was its biggest cost at 24, so Immersive stops at 16. Balanced, the default, is a calm few.
 */
export function leafCount({ mobile, intensity }: { mobile: boolean; intensity: "immersive" | "balanced" }): number {
  if (intensity === "immersive") return mobile ? 7 : 16;
  return mobile ? 3 : 7;
}

export function leafField(count: number): Leaf[] {
  return Array.from({ length: count }, (_, i) => {
    const fall = 22 + spread(i, 0.77) * 24;
    return {
      x: round(4 + spread(i, 0.13) * 92),
      y: round(6 + spread(i, 0.83) * 80),
      size: round(14 + spread(i, 0.41) * 26),
      fall: round(fall),
      sway: round(4 + spread(i, 0.55) * 5),
      delay: round(-spread(i, 0.29) * fall),
      drift: round((spread(i, 0.91) - 0.5) * 160),
      spin: round((spread(i, 0.67) - 0.5) * 420),
      swing: round(12 + spread(i, 0.23) * 26),
      opacity: round(0.1 + spread(i, 0.37) * 0.1),
      warm: spread(i, 0.05) < 0.25,
    };
  });
}
