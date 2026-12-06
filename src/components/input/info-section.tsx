"use client"

import { useState } from "react"
import { ChevronUp, Pencil } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { infoFilledCount, type Info } from "@/lib/input-form"
import { toUpper } from "@/lib/serial"

const FIELDS: { key: keyof Info; label: string; placeholder: string }[] = [
  { key: "toko", label: "Toko tujuan", placeholder: "NAMA TOKO" },
  { key: "nomorDo", label: "Nomor DO", placeholder: "DO-…" },
  { key: "kendaraan", label: "No. kendaraan", placeholder: "B 1234 XYZ" },
  { key: "supir", label: "Supir / vendor", placeholder: "NAMA SUPIR" },
]

export function InfoSection({
  info,
  onChange,
  open,
  onOpenChange,
}: {
  info: Info
  onChange: (patch: Partial<Info>) => void
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const filled = infoFilledCount(info)
  const [catatanOpen, setCatatanOpen] = useState(Boolean(info.catatan))

  if (!open) {
    const summary = [info.toko, info.nomorDo, info.kendaraan, info.supir]
      .filter((v) => v.trim())
      .join(" · ")
    return (
      <section className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_4px_14px_rgba(15,23,42,.06)]">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Info pengiriman
          </p>
          <p className="truncate text-sm font-semibold text-slate-900">{summary || "—"}</p>
        </div>
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#e3e9f3] px-3 text-sm font-semibold text-[#24395c] active:bg-[#d5deec]"
        >
          <Pencil className="size-3.5" />
          Ubah
        </button>
      </section>
    )
  }

  return (
    <section className="rounded-2xl bg-white p-3.5 shadow-[0_4px_14px_rgba(15,23,42,.06)]">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Info pengiriman · {filled}/4
        </p>
        {filled === 4 ? (
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#35548a] active:bg-[#e3e9f3]"
          >
            Info lengkap, lipat
            <ChevronUp className="size-3.5" />
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {FIELDS.map((f) => (
          <label key={f.key} className={f.key === "toko" ? "col-span-2 block" : "block"}>
            <span className="mb-1 block text-xs font-medium text-slate-600">{f.label}</span>
            <Input
              value={info[f.key]}
              onChange={(e) => onChange({ [f.key]: toUpper(e.target.value) })}
              placeholder={f.placeholder}
              autoCapitalize="characters"
              autoComplete="off"
              enterKeyHint="next"
              className="h-10"
            />
          </label>
        ))}
      </div>
      {catatanOpen ? (
        <label className="mt-2 block">
          <span className="mb-1 block text-xs font-medium text-slate-600">Catatan (opsional)</span>
          <Textarea
            value={info.catatan}
            onChange={(e) => onChange({ catatan: toUpper(e.target.value) })}
            autoCapitalize="characters"
            rows={2}
            className="min-h-0"
          />
        </label>
      ) : (
        <button
          type="button"
          onClick={() => setCatatanOpen(true)}
          className="mt-2 text-xs font-semibold text-[#35548a]"
        >
          + Tambah catatan
        </button>
      )}
    </section>
  )
}
