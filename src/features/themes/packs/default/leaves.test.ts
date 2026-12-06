import { describe, expect, it } from "vitest";
import { leafCount, leafField } from "./leaves";

describe("leafCount", () => {
  it("stays inside the particle budget (8 on a phone, 24 on desktop)", () => {
    for (const intensity of ["balanced", "immersive"] as const) {
      expect(leafCount({ mobile: true, intensity })).toBeLessThanOrEqual(8);
      expect(leafCount({ mobile: false, intensity })).toBeLessThanOrEqual(24);
    }
  });

  it("draws fewer in Balanced than in Immersive, and fewer on a phone than on desktop", () => {
    for (const mobile of [true, false]) {
      expect(leafCount({ mobile, intensity: "balanced" })).toBeLessThan(leafCount({ mobile, intensity: "immersive" }));
    }
    for (const intensity of ["balanced", "immersive"] as const) {
      expect(leafCount({ mobile: true, intensity })).toBeLessThan(leafCount({ mobile: false, intensity }));
    }
  });
});

describe("leafField", () => {
  const leaves = leafField(16);

  it("makes exactly the number asked for, the same every time", () => {
    expect(leaves).toHaveLength(16);
    expect(leafField(16)).toEqual(leaves);
    expect(leafField(0)).toEqual([]);
  });

  it("keeps every leaf on the page, faint, and moving at a calm pace", () => {
    for (const leaf of leaves) {
      expect(leaf.x).toBeGreaterThanOrEqual(4);
      expect(leaf.x).toBeLessThanOrEqual(96);
      expect(leaf.y).toBeGreaterThanOrEqual(6);
      expect(leaf.y).toBeLessThanOrEqual(86);
      expect(leaf.size).toBeGreaterThanOrEqual(14);
      expect(leaf.size).toBeLessThanOrEqual(40);
      expect(leaf.fall).toBeGreaterThanOrEqual(22);
      expect(leaf.fall).toBeLessThanOrEqual(46);
      expect(leaf.sway).toBeGreaterThanOrEqual(4);
      expect(leaf.sway).toBeLessThanOrEqual(9);
      expect(leaf.opacity).toBeGreaterThanOrEqual(0.1);
      expect(leaf.opacity).toBeLessThanOrEqual(0.2);
    }
  });

  it("starts each leaf part-way through its fall, never waiting", () => {
    for (const leaf of leaves) {
      expect(leaf.delay).toBeLessThanOrEqual(0);
      expect(leaf.delay).toBeGreaterThanOrEqual(-leaf.fall);
    }
  });

  it("spreads leaves out instead of lining them up", () => {
    expect(new Set(leaves.map((leaf) => leaf.x)).size).toBe(leaves.length);
    expect(new Set(leaves.map((leaf) => leaf.fall)).size).toBe(leaves.length);
  });

  it("turns about one leaf in four warm", () => {
    const warm = leaves.filter((leaf) => leaf.warm).length;
    expect(warm).toBeGreaterThanOrEqual(2);
    expect(warm).toBeLessThanOrEqual(7);
    expect(leafField(3).length).toBe(3);
  });
});
