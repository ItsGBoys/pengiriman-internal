import { describe, expect, it } from "vitest"
import { createBurstDetector, type KeyEvt } from "@/lib/scanner-burst"

function feed(
  text: string,
  gapMs: number,
  where: { inTextField?: boolean; inCaptureBox?: boolean } = {}
) {
  const detect = createBurstDetector()
  const out = []
  let t = 1000
  for (const key of [...text.split(""), "Enter"]) {
    const e: KeyEvt = {
      key,
      time: t,
      inTextField: where.inTextField ?? false,
      inCaptureBox: where.inCaptureBox ?? false,
    }
    out.push(detect(e))
    t += gapMs
  }
  return out
}

describe("createBurstDetector", () => {
  it("detects a fast burst ending in Enter outside fields", () => {
    const res = feed("26N3100418", 10)
    expect(res.at(-1)).toEqual({ kind: "scan", value: "26N3100418", viaBurst: true })
    expect(res.slice(0, -1).every((r) => r.kind === "none")).toBe(true)
  })

  it("ignores bursts when a text field is focused", () => {
    const res = feed("26N3100418", 10, { inTextField: true })
    expect(res.every((r) => r.kind === "none")).toBe(true)
  })

  it("slow typing then Enter in capture box is accepted", () => {
    const res = feed("26N3100418", 200, { inCaptureBox: true })
    expect(res.at(-1)).toEqual({ kind: "scan", value: "26N3100418", viaBurst: false })
  })

  it("fast burst in capture box counts as burst", () => {
    const res = feed("26N3100418", 10, { inCaptureBox: true })
    expect(res.at(-1)).toEqual({ kind: "scan", value: "26N3100418", viaBurst: true })
  })

  it("slow typing outside capture box is ignored", () => {
    const res = feed("26N3100418", 200)
    expect(res.every((r) => r.kind === "none")).toBe(true)
  })

  it("short fast burst outside capture box is ignored", () => {
    const res = feed("26N31", 10)
    expect(res.every((r) => r.kind === "none")).toBe(true)
  })

  it("a gap longer than maxGapMs resets the buffer", () => {
    const detect = createBurstDetector()
    let t = 0
    for (const k of "XXXX".split("")) detect({ key: k, time: (t += 10), inTextField: false, inCaptureBox: false })
    t += 500
    let last
    for (const k of [..."26N3100418".split(""), "Enter"]) {
      last = detect({ key: k, time: (t += 10), inTextField: false, inCaptureBox: false })
    }
    expect(last).toEqual({ kind: "scan", value: "26N3100418", viaBurst: true })
  })

  it("ignores modifier keys like Shift", () => {
    const detect = createBurstDetector()
    let t = 0
    let last
    for (const k of ["Shift", ..."26N3100418".split(""), "Enter"]) {
      last = detect({ key: k, time: (t += 10), inTextField: false, inCaptureBox: false })
    }
    expect(last).toEqual({ kind: "scan", value: "26N3100418", viaBurst: true })
  })
})
