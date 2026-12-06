import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function StatTile({
  label,
  value,
  icon: Icon,
  className,
}: {
  label: string
  value: React.ReactNode
  icon?: LucideIcon
  className?: string
}) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-white p-3.5 shadow-[0_4px_14px_rgba(15,23,42,.06)]",
        className
      )}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {Icon ? <Icon className="size-3.5 text-[#35548a]" /> : null}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1.5 text-[22px] font-extrabold leading-none tabular-nums text-slate-900">
        {value}
      </div>
    </div>
  )
}
