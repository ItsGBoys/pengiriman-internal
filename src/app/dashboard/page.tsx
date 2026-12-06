"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { Boxes, LogOut, Store, Truck } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { AppHeader, HeaderIconButton } from "@/components/mobile/app-header"
import { ShipmentCard } from "@/components/mobile/shipment-card"
import { StatTile } from "@/components/mobile/stat-tile"
import { useLogout } from "@/components/mobile/manager-nav"
import { formatTanggalPengiriman, sumDetailJumlah } from "@/components/dashboard/pengiriman-display"
import { unitsPerType } from "@/lib/rekap-aggregates"
import { cn } from "@/lib/utils"

type TodayRow = {
  id: string
  tanggal_pengiriman: string
  toko_tujuan: string | null
  nomor_do: string | null
  nomor_kendaraan: string | null
  detail_pengiriman: { tipe_mesin: string | null; jumlah: number | null }[] | null
}

function getLocalDateString(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export default function DashboardPage() {
  const logout = useLogout()
  const [rows, setRows] = useState<TodayRow[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [live, setLive] = useState(false)

  const refresh = useCallback(async () => {
    const { data, error } = await createClient()
      .from("pengiriman")
      .select(
        `
        id,
        tanggal_pengiriman,
        toko_tujuan,
        nomor_do,
        nomor_kendaraan,
        detail_pengiriman ( tipe_mesin, jumlah )
      `
      )
      .eq("tanggal_pengiriman", getLocalDateString(new Date()))
      .order("id", { ascending: false })
    if (error) {
      setLoadError(error.message)
    } else {
      setLoadError(null)
      setRows((data ?? []) as TodayRow[])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel("dashboard-pengiriman")
      .on("postgres_changes", { event: "*", schema: "public", table: "pengiriman" }, () => {
        void refresh()
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "detail_pengiriman" }, () => {
        void refresh()
      })
      .subscribe((status) => setLive(status === "SUBSCRIBED"))
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [refresh])

  const totalUnit = useMemo(() => rows.reduce((a, r) => a + sumDetailJumlah(r), 0), [rows])
  const tokoCount = useMemo(
    () => new Set(rows.map((r) => r.toko_tujuan?.trim()).filter(Boolean)).size,
    [rows]
  )
  const perType = useMemo(() => unitsPerType(rows), [rows])
  const maxType = perType[0]?.units || 1
  const dash = loading ? "…" : undefined

  const todayLabel = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })

  return (
    <>
      <AppHeader
        title="Dashboard"
        subtitle={todayLabel}
        right={
          <>
            <span
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold",
                live ? "bg-emerald-400/20 text-emerald-100" : "bg-white/10 text-white/60"
              )}
              title={live ? "Data diperbarui otomatis" : "Menyambungkan…"}
            >
              <span className={cn("size-1.5 rounded-full", live ? "bg-emerald-300" : "bg-white/50")} />
              Live
            </span>
            <HeaderIconButton label="Keluar" onClick={() => void logout()}>
              <LogOut />
            </HeaderIconButton>
          </>
        }
      />

      <div className="space-y-3 px-3 py-3">
        {loadError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            Gagal memuat data: {loadError}
          </div>
        ) : null}

        <div className="grid grid-cols-3 gap-2">
          <StatTile label="Pengiriman" value={dash ?? rows.length} icon={Truck} />
          <StatTile label="Unit" value={dash ?? totalUnit} icon={Boxes} />
          <StatTile label="Toko" value={dash ?? tokoCount} icon={Store} />
        </div>

        <section className="rounded-2xl bg-white p-3.5 shadow-[0_4px_14px_rgba(15,23,42,.06)]">
          <h2 className="text-sm font-bold text-slate-900">Unit per tipe hari ini</h2>
          {perType.length === 0 ? (
            <p className="py-3 text-sm text-slate-500">{loading ? "Memuat…" : "Belum ada unit hari ini."}</p>
          ) : (
            <ul className="mt-2.5 space-y-2">
              {perType.map((t) => (
                <li key={t.kode} className="grid grid-cols-[110px_1fr_auto] items-center gap-2 text-xs">
                  <span className="truncate font-semibold text-slate-700">{t.kode}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <span
                      className="block h-full rounded-full bg-[#35548a]"
                      style={{ width: `${Math.max(4, (t.units / maxType) * 100)}%` }}
                    />
                  </span>
                  <span className="w-8 text-right font-bold tabular-nums text-slate-900">{t.units}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex items-center justify-between pt-1">
          <h2 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Pengiriman hari ini
          </h2>
          <Link href="/dashboard/daftar-pengiriman" className="text-xs font-semibold text-[#35548a]">
            Lihat semua
          </Link>
        </div>
        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">Memuat…</p>
        ) : rows.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-[#d5dbe5] py-8 text-center text-sm text-slate-500">
            Belum ada pengiriman hari ini.
          </p>
        ) : (
          <div className="space-y-2">
            {rows.map((r) => (
              <ShipmentCard
                key={r.id}
                href={`/dashboard/daftar-pengiriman/${r.id}`}
                toko={r.toko_tujuan ?? "—"}
                meta={[r.nomor_do, r.nomor_kendaraan, formatTanggalPengiriman(r.tanggal_pengiriman)]
                  .filter(Boolean)
                  .join(" · ")}
                units={sumDetailJumlah(r)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  )
}
