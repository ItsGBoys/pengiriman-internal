import { describe, expect, it } from "vitest"
import { periodRange } from "@/lib/periods"

const today = new Date(2026, 11, 6, 15, 30)

describe("periodRange", () => {
  it("today", () => {
    expect(periodRange("today", today)).toEqual({ from: "2026-12-06", to: "2026-12-06" })
  })
  it("7d covers today and the 6 days before", () => {
    expect(periodRange("7d", today)).toEqual({ from: "2026-11-30", to: "2026-12-06" })
  })
  it("month runs from the 1st to today", () => {
    expect(periodRange("month", today)).toEqual({ from: "2026-12-01", to: "2026-12-06" })
  })
  it("custom echoes input", () => {
    expect(periodRange("custom", today, { from: "2026-10-01", to: "2026-10-31" })).toEqual({
      from: "2026-10-01",
      to: "2026-10-31",
    })
  })
  it("7d crosses a year boundary", () => {
    expect(periodRange("7d", new Date(2027, 0, 3))).toEqual({ from: "2026-12-28", to: "2027-01-03" })
  })
})
