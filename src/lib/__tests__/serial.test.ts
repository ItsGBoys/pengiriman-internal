import { describe, expect, it } from "vitest"
import { extractStrictSerial, isValidSerial, toUpper } from "@/lib/serial"

describe("isValidSerial", () => {
  it("accepts valid serials", () => {
    expect(isValidSerial("26N3100418")).toBe(true)
    expect(isValidSerial("26D5912345")).toBe(true)
  })
  it("rejects bad month", () => expect(isValidSerial("26A3100418")).toBe(false))
  it("rejects week 6", () => expect(isValidSerial("26N6100418")).toBe(false))
  it("rejects 9 chars", () => expect(isValidSerial("26N310041")).toBe(false))
})

describe("extractStrictSerial", () => {
  it("uppercases", () => expect(extractStrictSerial("26n3100418")).toBe("26N3100418"))
  it("strips prefix and suffix noise", () =>
    expect(extractStrictSerial("PN-26N3100418-X")).toBe("26N3100418"))
  it("strips symbology prefix", () =>
    expect(extractStrictSerial("]C126N3100418")).toBe("26N3100418"))
  it("returns null when no serial", () => expect(extractStrictSerial("HELLO")).toBeNull())
})

describe("toUpper", () => {
  it("uppercases without trimming", () => expect(toUpper("b 12 kj")).toBe("B 12 KJ"))
})
