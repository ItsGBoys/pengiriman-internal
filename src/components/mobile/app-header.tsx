"use client"

import type { ReactNode } from "react"
import { ChevronLeft } from "lucide-react"
import { cn } from "@/lib/utils"

export function AppHeader({
  title,
  subtitle,
  onBack,
  right,
  className,
  children,
}: {
  title: ReactNode
  subtitle?: ReactNode
  onBack?: () => void
  right?: ReactNode
  className?: string
  /** Konten tambahan di bawah judul (mis. pencarian). */
  children?: ReactNode
}) {
  return (
    <header
      className={cn(
        "shrink-0 rounded-b-[22px] bg-primary px-4 pb-4 pt-[max(env(safe-area-inset-top),14px)] text-white",
        className
      )}
    >
      <div className="flex items-center gap-2">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="-ml-1 grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 active:bg-white/20"
          >
            <ChevronLeft className="size-5" />
          </button>
        ) : null}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-bold leading-tight">{title}</h1>
          {subtitle ? (
            <p className="mt-0.5 truncate text-xs text-white/70">{subtitle}</p>
          ) : null}
        </div>
        {right ? <div className="flex shrink-0 items-center gap-1.5">{right}</div> : null}
      </div>
      {children ? <div className="mt-3">{children}</div> : null}
    </header>
  )
}

/** Tombol ikon bulat untuk dipakai di slot `right` AppHeader. */
export function HeaderIconButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick?: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-10 place-items-center rounded-xl bg-white/10 text-white active:bg-white/20 [&_svg]:size-[18px]"
    >
      {children}
    </button>
  )
}
