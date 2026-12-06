"use client"

import { Loader2 } from "lucide-react"
import { BottomSheet } from "@/components/mobile/bottom-sheet"
import { Button } from "@/components/ui/button"
import { totalUnits, type Info, type TypeRow } from "@/lib/input-form"

export function ConfirmSheet({
  open,
  onOpenChange,
  info,
  rows,
  saving,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  info: Info
  rows: TypeRow[]
  saving: boolean
  onConfirm: () => void
}) {
  const facts: [string, string][] = [
    ["Toko", info.toko],
    ["Nomor DO", info.nomorDo],
    ["Kendaraan", info.kendaraan],
    ["Supir", info.supir],
  ]
  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => {
        if (!saving) onOpenChange(o)
      }}
      title="Simpan pengiriman?"
      description="Periksa sekali lagi sebelum disimpan."
    >
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-slate-50 p-3 text-sm">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[11px] font-semibold uppercase text-slate-500">{k}</dt>
            <dd className="truncate font-semibold text-slate-900">{v}</dd>
          </div>
        ))}
        {info.catatan.trim() ? (
          <div className="col-span-2">
            <dt className="text-[11px] font-semibold uppercase text-slate-500">Catatan</dt>
            <dd className="font-medium text-slate-800">{info.catatan}</dd>
          </div>
        ) : null}
      </dl>
      <ul className="mt-3 divide-y divide-slate-100">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between py-2 text-sm">
            <span className="font-semibold text-slate-800">{r.kode}</span>
            <span className="font-bold tabular-nums text-slate-900">{r.serials.length} unit</span>
          </li>
        ))}
        <li className="flex items-center justify-between py-2 text-sm">
          <span className="font-bold text-slate-900">Total</span>
          <span className="font-extrabold tabular-nums text-[#24395c]">{totalUnits(rows)} unit</span>
        </li>
      </ul>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>
          Periksa lagi
        </Button>
        <Button type="button" disabled={saving} onClick={onConfirm}>
          {saving ? <Loader2 className="animate-spin" /> : null}
          {saving ? "Menyimpan…" : "Ya, simpan"}
        </Button>
      </div>
    </BottomSheet>
  )
}
