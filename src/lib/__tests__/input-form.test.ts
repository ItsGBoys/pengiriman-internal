import { describe, expect, it } from "vitest"
import {
  addSerials,
  addType,
  infoFilledCount,
  kategoriOf,
  removeSerial,
  removeType,
  setTarget,
  totalUnits,
  validateForSave,
  type Info,
  type TypeRow,
} from "@/lib/input-form"

const info: Info = {
  toko: "TOKO JAYA",
  nomorDo: "DO-1",
  kendaraan: "B 1 X",
  supir: "PAK A",
  catatan: "",
}

function rows(): TypeRow[] {
  return addType(addType([], "NA-F90JSZ1", "a"), "NA-W110BBZ3A", "b")
}

describe("types", () => {
  it("kategoriOf", () => {
    expect(kategoriOf("NA-F90JSZ1")).toBe("front-load")
    expect(kategoriOf("NA-W110BBZ3A")).toBe("top-load")
  })
  it("addType appends empty row", () => {
    const r = addType([], "NA-F90JSZ1", "a")
    expect(r).toEqual([{ id: "a", kode: "NA-F90JSZ1", serials: [], target: null, open: false }])
  })
  it("removeType", () => {
    expect(removeType(rows(), "a").map((r) => r.id)).toEqual(["b"])
  })
})

describe("addSerials", () => {
  it("adds normalized serial at index 0", () => {
    const first = addSerials(rows(), "a", ["26N3100417"]).rows
    const res = addSerials(first, "a", ["26n3100418"])
    expect(res.added).toEqual(["26N3100418"])
    expect(res.rows[0].serials).toEqual(["26N3100418", "26N3100417"])
  })
  it("rejects duplicate from another row with that row's kode", () => {
    const r = addSerials(rows(), "b", ["26N3100418"]).rows
    const res = addSerials(r, "a", ["26N3100418"])
    expect(res.added).toEqual([])
    expect(res.duplicates).toEqual([{ sn: "26N3100418", kode: "NA-W110BBZ3A" }])
    expect(res.rows[0].serials).toEqual([])
  })
  it("reports invalid format", () => {
    const res = addSerials(rows(), "a", ["ABC123"])
    expect(res.invalid).toEqual(["ABC123"])
    expect(res.added).toEqual([])
  })
  it("stops at target and reports the rest", () => {
    let r = setTarget(rows(), "a", 2)
    r = addSerials(r, "a", ["26N3100401"]).rows
    const res = addSerials(r, "a", ["26N3100402", "26N3100403", "26N3100404"])
    expect(res.added.length).toBe(1)
    expect(res.overTarget.length).toBe(2)
    expect(res.rows[0].serials.length).toBe(2)
  })
  it("adds duplicates inside one batch once", () => {
    const res = addSerials(rows(), "a", ["26N3100418", "26n3100418"])
    expect(res.added).toEqual(["26N3100418"])
    expect(res.duplicates.length).toBe(1)
  })
  it("removeSerial", () => {
    const r = addSerials(rows(), "a", ["26N3100418", "26N3100419"]).rows
    expect(removeSerial(r, "a", "26N3100418")[0].serials).toEqual(["26N3100419"])
  })
})

describe("validateForSave", () => {
  const filled = addSerials(rows(), "a", ["26N3100418"]).rows
  const full = addSerials(filled, "b", ["26N3100419"]).rows
  it("empty toko", () => {
    expect(validateForSave({ ...info, toko: " " }, full)).toBe("Toko tujuan wajib diisi.")
  })
  it("no rows", () => {
    expect(validateForSave(info, [])).toBe("Minimal ada satu tipe barang.")
  })
  it("row without serials", () => {
    expect(validateForSave(info, filled)).toBe(
      'Tipe "NA-W110BBZ3A": minimal tambahkan satu nomor seri.'
    )
  })
  it("over target", () => {
    const over = full.map((r) => (r.id === "a" ? { ...r, serials: ["26N3100418", "26N3100420"], target: 1 } : r))
    expect(validateForSave(info, over)).toBe(
      'Tipe "NA-F90JSZ1": jumlah serial (2) melebihi batas maksimal (1).'
    )
  })
  it("ok", () => {
    expect(validateForSave(info, full)).toBeNull()
  })
})

describe("info + totals", () => {
  it("infoFilledCount ignores whitespace and catatan", () => {
    expect(infoFilledCount({ ...info, supir: "  ", catatan: "X" })).toBe(3)
  })
  it("totalUnits", () => {
    const r = addSerials(rows(), "a", ["26N3100418", "26N3100419"]).rows
    expect(totalUnits(r)).toBe(2)
  })
})
