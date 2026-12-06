"use client"

import { useState } from "react"
import { Camera, ChevronDown, Crosshair, Plus, Trash2, X } from "lucide-react"
import type { TypeRow } from "@/lib/input-form"
import { tipeKeterangan } from "@/lib/tipe-mesin"
import { cn } from "@/lib/utils"

export type ScanMode = "kamera" | "alat"

export function TypeCard({
  row,
  active,
  mode,
  lastSn,
  onPick,
  onScanCamera,
  onToggle,
  onRemoveSerial,
  onRemoveType,
  onTarget,
  onManual,
}: {
  row: TypeRow
  active: boolean
  mode: ScanMode
  lastSn: string | null
  onPick: () => void
  onScanCamera: () => void
  onToggle: () => void
  onRemoveSerial: (sn: string) => void
  onRemoveType: () => void
  onTarget: (n: number | null) => void
  /** Ketik nomor seri manual (mode kamera). Kembalikan true jika diterima. */
  onManual: (sn: string) => boolean
}) {
  const count = row.serials.length
  const [manual, setManual] = useState("")
  const [targetDraft, setTargetDraft] = useState(row.target == null ? "" : String(row.target))
  const pct = row.target ? Math.min(100, Math.round((count / row.target) * 100)) : 0
  const reached = row.target != null && count >= row.target

  function commitTarget(v: string) {
    const n = Number(v)
    if (!v.trim()) onTarget(null)
    else if (Number.isInteger(n) && n >= 1) onTarget(n)
    else setTargetDraft(row.target == null ? "" : String(row.target))
  }

  function submitManual() {
    if (!manual.trim()) return
    if (onManual(manual)) setManual("")
  }

  return (
    <article
      className={cn(
        "rounded-2xl bg-white p-3.5 shadow-[0_4px_14px_rgba(15,23,42,.06)] ring-2 transition-shadow",
        active && mode === "alat" ? "ring-[#35548a]" : "ring-transparent"
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[15px] font-bold text-slate-900">{row.kode}</h3>
            {active && mode === "alat" ? (
              <span className="shrink-0 rounded-md bg-[#e3e9f3] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#24395c]">
                Tujuan scan
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{tipeKeterangan(row.kode)}</p>
        </div>
        <div className="text-right">
          <div className="text-[22px] font-extrabold leading-none tabular-nums text-slate-900">
            {count}
            {row.target != null ? (
              <span className="text-sm font-bold text-slate-400">/{row.target}</span>
            ) : null}
          </div>
          <div className="mt-0.5 text-[10px] font-semibold text-slate-500">unit</div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (count === 0 || window.confirm(`Hapus tipe ${row.kode} beserta ${count} nomor seri?`)) {
              onRemoveType()
            }
          }}
          aria-label={`Hapus tipe ${row.kode}`}
          className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 active:bg-slate-100"
        >
          <X className="size-4" />
        </button>
      </div>

      {row.target != null ? (
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className={cn("h-full rounded-full", reached ? "bg-emerald-500" : "bg-[#35548a]")}
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : null}

      <div className="mt-3 flex items-center gap-2">
        {mode === "kamera" ? (
          <button
            type="button"
            onClick={onScanCamera}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-white active:bg-primary/90"
          >
            <Camera className="size-4" />
            Scan pakai kamera
          </button>
        ) : active ? (
          <div className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#e3e9f3] text-sm font-semibold text-[#24395c]">
            <Crosshair className="size-4" />
            Scan masuk ke sini
          </div>
        ) : (
          <button
            type="button"
            onClick={onPick}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-[#d5dbe5] bg-white text-sm font-semibold text-[#24395c] active:bg-slate-50"
          >
            <Crosshair className="size-4" />
            Jadikan tujuan scan
          </button>
        )}
        <label className="flex h-10 w-[92px] shrink-0 items-center gap-1 rounded-xl border border-[#d5dbe5] px-2">
          <span className="text-[10px] font-semibold leading-tight text-slate-500">
            Target
          </span>
          <input
            inputMode="numeric"
            pattern="[0-9]*"
            value={targetDraft}
            placeholder="—"
            aria-label="Target (opsional)"
            onChange={(e) => setTargetDraft(e.target.value.replace(/\D/g, ""))}
            onBlur={(e) => commitTarget(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur()
            }}
            className="w-full min-w-0 bg-transparent text-right text-base font-bold tabular-nums outline-none"
          />
        </label>
      </div>

      {count > 0 || mode === "kamera" ? (
        <button
          type="button"
          onClick={onToggle}
          className="mt-2 flex w-full items-center justify-between rounded-lg py-1 text-xs font-semibold text-[#35548a]"
        >
          {count > 0 ? `Lihat ${count} nomor seri` : "Ketik nomor seri manual"}
          <ChevronDown className={cn("size-4 transition-transform", row.open && "rotate-180")} />
        </button>
      ) : null}

      {row.open ? (
        <div className="mt-1.5 space-y-1.5">
          {mode === "kamera" ? (
            <div className="flex gap-2">
              <input
                value={manual}
                onChange={(e) => setManual(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    submitManual()
                  }
                }}
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="KETIK NOMOR SERI"
                className="h-10 min-w-0 flex-1 rounded-xl border border-[#d5dbe5] px-3 font-mono text-base tracking-wider outline-none focus:border-[#35548a]"
              />
              <button
                type="button"
                onClick={submitManual}
                aria-label="Tambah nomor seri"
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e3e9f3] text-[#24395c]"
              >
                <Plus className="size-4" />
              </button>
            </div>
          ) : null}
          {count > 0 ? (
            <ol className="max-h-56 space-y-1 overflow-y-auto">
              {row.serials.map((sn, i) => (
                <li
                  key={sn}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-2.5 py-1.5",
                    sn === lastSn ? "bg-emerald-50 ring-1 ring-emerald-200" : "bg-slate-50"
                  )}
                >
                  <span className="w-6 text-right text-[11px] font-semibold tabular-nums text-slate-400">
                    {count - i}
                  </span>
                  <span className="flex-1 font-mono text-sm font-semibold tracking-wider text-slate-800">
                    {sn}
                  </span>
                  {sn === lastSn ? (
                    <span className="text-[10px] font-bold uppercase text-emerald-700">Baru</span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onRemoveSerial(sn)}
                    aria-label={`Hapus ${sn}`}
                    className="grid size-7 place-items-center rounded-md text-slate-400 active:bg-slate-200"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
