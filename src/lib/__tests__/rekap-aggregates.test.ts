import { describe, expect, it } from "vitest"
import { unitsPerType } from "@/lib/rekap-aggregates"

describe("unitsPerType", () => {
  it("sums units per kode across shipments, null jumlah counts 0, sorted desc", () => {
    const rows = [
      { detail_pengiriman: [{ tipe_mesin: "NA-F90JSZ1", jumlah: 3 }, { tipe_mesin: "NA-W80BBZ3A", jumlah: 5 }] },
      { detail_pengiriman: [{ tipe_mesin: "NA-F90JSZ1", jumlah: 4 }, { tipe_mesin: "NA-W90FCV3A", jumlah: null }] },
      { detail_pengiriman: null },
    ]
    expect(unitsPerType(rows)).toEqual([
      { kode: "NA-F90JSZ1", units: 7 },
      { kode: "NA-W80BBZ3A", units: 5 },
      { kode: "NA-W90FCV3A", units: 0 },
    ])
  })

  it("groups a null tipe_mesin under a dash", () => {
    expect(unitsPerType([{ detail_pengiriman: [{ tipe_mesin: null, jumlah: 2 }] }])).toEqual([
      { kode: "—", units: 2 },
    ])
  })
})
