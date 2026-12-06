"use client"

import type { RefObject } from "react"
import { ScanLine } from "lucide-react"

export function ScanCapture({
  inputRef,
  activeKode,
  value,
  onChange,
}: {
  inputRef: RefObject<HTMLInputElement>
  activeKode: string | null
  value: string
  onChange: (v: string) => void
}) {
  return (
    <section
      onClick={() => inputRef.current?.focus()}
      className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-[#35548a]/50 bg-[#e3e9f3]/60 px-3.5 py-2.5"
    >
      <ScanLine className="size-5 shrink-0 text-[#35548a]" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[#24395c]">
          {activeKode ? (
            <>
              Siap menerima scan → <span className="font-extrabold">{activeKode}</span>
            </>
          ) : (
            "Pilih tipe dulu sebelum scan"
          )}
        </p>
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          inputMode="none"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Kotak scan alat"
          placeholder="Tembak barcode dengan alat scan"
          className="mt-0.5 w-full bg-transparent font-mono text-sm tracking-wider text-slate-900 outline-none placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400"
        />
      </div>
    </section>
  )
}
