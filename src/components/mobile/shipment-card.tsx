import Link from "next/link"
import { ChevronRight } from "lucide-react"

export function ShipmentCard({
  href,
  toko,
  meta,
  units,
  hint,
}: {
  href: string
  toko: string
  meta: string
  units: number
  /** Baris hijau, mis. "Cocok: nomor seri 26N3100418". */
  hint?: string
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-[0_4px_14px_rgba(15,23,42,.06)] active:bg-slate-50"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-slate-900">{toko}</p>
        <p className="mt-0.5 truncate text-xs text-slate-500">{meta}</p>
        {hint ? (
          <p className="mt-1 truncate text-xs font-semibold text-emerald-700">{hint}</p>
        ) : null}
      </div>
      <div className="shrink-0 rounded-xl bg-[#e3e9f3] px-2.5 py-1.5 text-center">
        <div className="text-base font-extrabold leading-none tabular-nums text-[#24395c]">
          {units}
        </div>
        <div className="mt-0.5 text-[10px] font-semibold text-[#35548a]">unit</div>
      </div>
      <ChevronRight className="size-4 shrink-0 text-slate-400" />
    </Link>
  )
}
