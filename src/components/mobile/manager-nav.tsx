"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { LayoutDashboard, LineChart, LogOut, Truck } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/daftar-pengiriman", label: "Pengiriman", icon: Truck },
  { href: "/dashboard/rekap", label: "Rekap", icon: LineChart },
]

function isActive(pathname: string, href: string) {
  return href === "/dashboard"
    ? pathname === "/dashboard"
    : pathname === href || pathname.startsWith(`${href}/`)
}

export function useLogout() {
  const router = useRouter()
  return async () => {
    await createClient().auth.signOut()
    router.refresh()
    router.push("/login")
  }
}

/** Menu bawah (HP) dan sidebar kiri (≥ md) untuk manajer. */
export function ManagerNav({ userName }: { userName: string }) {
  const pathname = usePathname()
  const logout = useLogout()

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-white shadow-[1px_0_0_#e2e7ee] md:flex">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <div className="grid size-9 place-items-center rounded-xl bg-primary text-white">
            <Truck className="size-[18px]" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-slate-900">Pengiriman</p>
            <p className="truncate text-xs text-slate-500">Manajer</p>
          </div>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href)
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold",
                  active ? "bg-[#e3e9f3] text-[#24395c]" : "text-slate-600 hover:bg-slate-50"
                )}
              >
                <Icon className="size-[18px]" />
                {label}
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto border-t border-slate-100 p-3">
          <p className="truncate px-3 pb-2 text-xs text-slate-500">{userName}</p>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <LogOut className="size-[18px]" />
            Keluar
          </button>
        </div>
      </aside>

      <nav
        aria-label="Menu utama"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 gap-1 border-t border-slate-200/80 bg-white px-3 pt-1.5 pb-[max(env(safe-area-inset-bottom),6px)] md:hidden"
      >
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className="flex flex-col items-center gap-0.5 py-1"
            >
              <span
                className={cn(
                  "grid h-8 w-14 place-items-center rounded-full",
                  active ? "bg-[#e3e9f3] text-[#24395c]" : "text-slate-500"
                )}
              >
                <Icon className="size-5" />
              </span>
              <span
                className={cn(
                  "text-[11px] font-semibold",
                  active ? "text-[#24395c]" : "text-slate-500"
                )}
              >
                {label}
              </span>
            </Link>
          )
        })}
      </nav>
    </>
  )
}
