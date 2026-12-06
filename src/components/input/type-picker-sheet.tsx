"use client"

import { BottomSheet } from "@/components/mobile/bottom-sheet"
import { TIPE_MESIN } from "@/lib/tipe-mesin"

export function TypePickerSheet({
  open,
  onOpenChange,
  usedKodes,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  usedKodes: string[]
  onPick: (kode: string) => void
}) {
  const free = TIPE_MESIN.filter((k) => !usedKodes.includes(k))
  const groups = [
    { label: "Front load", items: free.filter((k) => k.startsWith("NA-F")) },
    { label: "Top load", items: free.filter((k) => k.startsWith("NA-W")) },
  ]

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Pilih tipe barang">
      {free.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">Semua tipe sudah ditambahkan.</p>
      ) : (
        <div className="space-y-4">
          {groups.map((g) =>
            g.items.length ? (
              <div key={g.label}>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {g.label}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {g.items.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => onPick(k)}
                      className="h-11 rounded-xl border border-[#d5dbe5] bg-white text-sm font-bold text-slate-800 active:border-[#35548a] active:bg-[#e3e9f3]"
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>
            ) : null
          )}
        </div>
      )}
    </BottomSheet>
  )
}
