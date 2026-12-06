import { extractStrictSerial } from "@/lib/serial"

export type TypeRow = {
  id: string
  kode: string
  /** Terbaru di index 0. */
  serials: string[]
  target: number | null
  open: boolean
}

export type Info = {
  toko: string
  nomorDo: string
  kendaraan: string
  supir: string
  catatan: string
}

export type AddResult = {
  rows: TypeRow[]
  added: string[]
  duplicates: { sn: string; kode: string }[]
  invalid: string[]
  overTarget: string[]
}

export function kategoriOf(kode: string): "front-load" | "top-load" {
  return kode.startsWith("NA-F") ? "front-load" : "top-load"
}

export function addType(rows: TypeRow[], kode: string, id: string): TypeRow[] {
  return [...rows, { id, kode, serials: [], target: null, open: false }]
}

export function removeType(rows: TypeRow[], id: string): TypeRow[] {
  return rows.filter((r) => r.id !== id)
}

export function addSerials(rows: TypeRow[], rowId: string, raws: string[]): AddResult {
  const result: AddResult = { rows, added: [], duplicates: [], invalid: [], overTarget: [] }
  const row = rows.find((r) => r.id === rowId)
  if (!row) return result

  const seen = new Map<string, string>()
  for (const r of rows) for (const sn of r.serials) seen.set(sn.toUpperCase(), r.kode)

  let room = row.target == null ? Infinity : Math.max(0, row.target - row.serials.length)
  for (const raw of raws) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    const sn = extractStrictSerial(trimmed)
    if (!sn) {
      result.invalid.push(trimmed.toUpperCase())
      continue
    }
    const dupKode = seen.get(sn)
    if (dupKode !== undefined) {
      result.duplicates.push({ sn, kode: dupKode })
      continue
    }
    if (room <= 0) {
      result.overTarget.push(sn)
      continue
    }
    seen.set(sn, row.kode)
    result.added.push(sn)
    room -= 1
  }

  if (result.added.length > 0) {
    const fresh = [...result.added].reverse()
    result.rows = rows.map((r) =>
      r.id === rowId ? { ...r, serials: [...fresh, ...r.serials] } : r
    )
  }
  return result
}

export function removeSerial(rows: TypeRow[], rowId: string, sn: string): TypeRow[] {
  return rows.map((r) =>
    r.id === rowId ? { ...r, serials: r.serials.filter((s) => s !== sn) } : r
  )
}

export function setTarget(rows: TypeRow[], rowId: string, target: number | null): TypeRow[] {
  return rows.map((r) => (r.id === rowId ? { ...r, target } : r))
}

export function infoFilledCount(info: Info): number {
  return [info.toko, info.nomorDo, info.kendaraan, info.supir].filter((v) => v.trim()).length
}

export function validateForSave(info: Info, rows: TypeRow[]): string | null {
  if (!info.toko.trim()) return "Toko tujuan wajib diisi."
  if (!info.kendaraan.trim()) return "Nomor kendaraan wajib diisi."
  if (!info.nomorDo.trim()) return "Nomor DO wajib diisi."
  if (!info.supir.trim()) return "Nama supir/vendor wajib diisi."
  if (rows.length === 0) return "Minimal ada satu tipe barang."
  for (const r of rows) {
    if (r.serials.length < 1) return `Tipe "${r.kode}": minimal tambahkan satu nomor seri.`
    if (r.target != null && r.serials.length > r.target) {
      return `Tipe "${r.kode}": jumlah serial (${r.serials.length}) melebihi batas maksimal (${r.target}).`
    }
  }
  return null
}

export function totalUnits(rows: TypeRow[]): number {
  return rows.reduce((a, r) => a + r.serials.length, 0)
}
