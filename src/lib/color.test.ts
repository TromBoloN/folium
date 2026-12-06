import { describe, expect, it } from "vitest";
import { COURSE_COLORS } from "@/features/courses/schema";
import { contrastRatio, solidPair } from "./color";

const channels = [0, 51, 102, 153, 204, 255];
const grid = channels.flatMap((r) =>
  channels.flatMap((g) => channels.map((b) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`)),
);

describe("solidPair", () => {
  it("keeps 4.5:1 between text and fill for every course colour", () => {
    for (const color of COURSE_COLORS) {
      const { fill, text } = solidPair(color);
      expect(contrastRatio(text, fill), color).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps 4.5:1 across the whole colour cube", () => {
    const failing = grid.filter((color) => {
      const { fill, text } = solidPair(color);
      return contrastRatio(text, fill) < 4.5;
    });
    expect(failing).toEqual([]);
  });

  it("leaves a colour alone when text already reads on it", () => {
    expect(solidPair("#000000").fill).toBe("#000000");
    expect(solidPair("#ffffff").fill).toBe("#ffffff");
    expect(solidPair("#1c3d8f").fill).toBe("#1c3d8f");
  });

  it("nudges a mid-tone only as far as it needs", () => {
    // Mid-grey is the hardest case: neither near-black nor near-white reaches 4.5:1 on it.
    const { fill } = solidPair("#767676");
    expect(fill).not.toBe("#767676");
    const [original, nudged] = [0x76, Number.parseInt(fill.slice(1, 3), 16)];
    expect(Math.abs(original - nudged)).toBeLessThan(40);
  });
});
