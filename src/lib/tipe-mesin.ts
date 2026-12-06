export const TIPE_MESIN = [
  "NA-F10JSZ1",
  "NA-F70JSZ1",
  "NA-F80JSZ1",
  "NA-F90JSZ1",
  "NA-W110BBZ3A",
  "NA-W130FCV3A",
  "NA-W150FCV3A",
  "NA-W76BBZ2H",
  "NA-W76BBZ4H",
  "NA-W78BCV1V",
  "NA-W80BBZ3A",
  "NA-W80BBZ4H",
  "NA-W80FCU3A",
  "NA-W80FCV3A",
  "NA-W90BBZ3A",
  "NA-W90FCU3A",
  "NA-W90FCV3A",
  "NA-W96BBZ2H",
] as const

/** Keterangan singkat: jenis + posisi stiker di dus. */
export function tipeKeterangan(kode: string): string {
  return kode.startsWith("NA-F")
    ? "Front load · stiker di samping dus"
    : "Top load · stiker di depan dus"
}
