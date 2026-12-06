import { describe, expect, it } from "vitest";
import { focalRowId } from "./focal";

const item = (id: string, past: boolean, status = "scheduled") => ({ id, past, status });
const week = (containsToday: boolean, ...days: ReturnType<typeof item>[][]) => ({
  containsToday,
  days: days.map((items) => ({ items })),
});

describe("focalRowId", () => {
  it("is the first class still to come in the week we're in", () => {
    expect(focalRowId(week(true, [item("a", true)], [item("b", false), item("c", false)]))).toBe("b");
  });

  it("skips cancelled classes and ones waiting for a new date", () => {
    expect(
      focalRowId(week(true, [item("a", false, "cancelled"), item("b", false, "postponed")], [item("c", false)])),
    ).toBe("c");
  });

  it("counts a moved or extra class, which is held", () => {
    expect(focalRowId(week(true, [item("a", false, "moved")]))).toBe("a");
    expect(focalRowId(week(true, [item("a", false, "extra")]))).toBe("a");
  });

  it("is nothing when every class is over", () => {
    expect(focalRowId(week(true, [item("a", true)], [item("b", true)]))).toBeUndefined();
  });

  it("is nothing in a week we're not in: a future week has no past classes, but no next one either", () => {
    expect(focalRowId(week(false, [item("a", false)], [item("b", false)]))).toBeUndefined();
    expect(focalRowId(week(false, [item("a", true)]))).toBeUndefined();
  });
});
