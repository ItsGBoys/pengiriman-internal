"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Search, X } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { AppHeader } from "@/components/mobile/app-header"
import { ShipmentCard } from "@/components/mobile/shipment-card"
import { formatTanggalPengiriman, sumDetailJumlah } from "@/components/dashboard/pengiriman-display"
import { periodRange, type Period } from "@/lib/periods"
import { cn } from "@/lib/utils"

const FETCH_LIMIT = 500
const SERIAL_MIN = 5
const SERIAL_LIMIT = 50

const LIST_SELECT = `
  id,
  tanggal_pengiriman,
  toko_tujuan,
  nomor_do,
  nomor_kendaraan,
  nama_supir_vendor,
  detail_pengiriman ( jumlah )
`

type Row = {
  id: string
  tanggal_pengiriman: string
  toko_tujuan: string | null
  nomor_do: string | null
  nomor_kendaraan: string | null
  nama_supir_vendor: string | null
  detail_pengiriman: { jumlah: number | null }[] | null
  hint?: string
}

type SerialHit = {
  nomor_seri: string
  detail_pengiriman: { tipe_mesin: string | null; pengiriman_id: string } | null
}

const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Hari ini" },
  { key: "7d", label: "7 hari" },
  { key: "month", label: "Bulan ini" },
  { key: "custom", label: "Pilih tanggal" },
]

function escapeIlikePattern(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_").replace(/,/g, "")
}

export default function DaftarPengirimanPage() {
  const [searchInput, setSearchInput] = useState("")
  const [searchDebounced, setSearchDebounced] = useState("")
  const [period, setPeriod] = useState<Period>("7d")
  const [custom, setCustom] = useState({ from: "", to: "" })
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const reqId = useRef(0)

  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(searchInput.trim()), 400)
    return () => clearTimeout(t)
  }, [searchInput])

  const fetchRows = useCallback(async () => {
    const my = ++reqId.current
    const range = periodRange(period, new Date(), custom)
    if (range.from && range.to && range.from > range.to) {
      setError('Tanggal "dari" harus sebelum atau sama dengan tanggal "sampai".')
      setRows([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const supabase = createClient()

    let q = supabase
      .from("pengiriman")
      .select(LIST_SELECT)
      .order("tanggal_pengiriman", { ascending: false })
      .order("id", { ascending: false })
      .limit(FETCH_LIMIT)
    const safe = searchDebounced ? escapeIlikePattern(searchDebounced) : ""
    if (safe) {
      const pattern = `%${safe}%`
      q = q.or(
        `toko_tujuan.ilike.${pattern},nomor_kendaraan.ilike.${pattern},nama_supir_vendor.ilike.${pattern},nomor_do.ilike.${pattern}`
      )
    }
    if (range.from) q = q.gte("tanggal_pengiriman", range.from)
    if (range.to) q = q.lte("tanggal_pengiriman", range.to)

    // Cari nomor seri: tidak dibatasi periode, karena dipakai untuk melacak satu unit.
    const serialPromise =
      safe.length >= SERIAL_MIN
        ? supabase
            .from("nomor_seri")
            .select("nomor_seri, detail_pengiriman ( tipe_mesin, pengiriman_id )")
            .ilike("nomor_seri", `%${safe}%`)
            .limit(SERIAL_LIMIT)
        : null

    const [textRes, serialRes] = await Promise.all([q, serialPromise])
    if (my !== reqId.current) return
    if (textRes.error) {
      setError(textRes.error.message)
      setLoading(false)
      return
    }

    let serialRows: Row[] = []
    if (serialRes && !serialRes.error) {
      const hits = (serialRes.data ?? []) as unknown as SerialHit[]
      const hintById = new Map<string, string>()
      for (const h of hits) {
        const pid = h.detail_pengiriman?.pengiriman_id
        if (pid && !hintById.has(pid)) {
          hintById.set(pid, `No. seri ${h.nomor_seri} · ${h.detail_pengiriman?.tipe_mesin ?? "—"}`)
        }
      }
      if (hintById.size) {
        const { data, error: pErr } = await supabase
          .from("pengiriman")
          .select(LIST_SELECT)
          .in("id", Array.from(hintById.keys()))
          .order("tanggal_pengiriman", { ascending: false })
        if (my !== reqId.current) return
        if (!pErr) {
          serialRows = ((data ?? []) as Row[]).map((r) => ({ ...r, hint: hintById.get(r.id) }))
        }
      }
    }

    const seen = new Set(serialRows.map((r) => r.id))
    const merged = [...serialRows, ...((textRes.data ?? []) as Row[]).filter((r) => !seen.has(r.id))]
    setRows(merged)
    setLoading(false)
  }, [searchDebounced, period, custom])

  useEffect(() => {
    void fetchRows()
  }, [fetchRows])

  const totalUnit = useMemo(() => rows.reduce((a, r) => a + sumDetailJumlah(r), 0), [rows])

  return (
    <>
      <AppHeader title="Pengiriman" subtitle="Cari toko, DO, kendaraan, supir, atau nomor seri">
        <label className="flex h-11 items-center gap-2 rounded-xl bg-white px-3 text-slate-900">
          <Search className="size-4 shrink-0 text-slate-400" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value.toUpperCase())}
            autoCapitalize="characters"
            autoComplete="off"
            enterKeyHint="search"
            placeholder="CARI…"
            aria-label="Cari pengiriman"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Hapus pencarian"
              className="grid size-7 place-items-center rounded-lg text-slate-400 active:bg-slate-100"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </label>
      </AppHeader>

      <div className="space-y-3 px-3 py-3">
        <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              onClick={() => setPeriod(p.key)}
              className={cn(
                "h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold",
                period === p.key
                  ? "bg-primary text-white"
                  : "bg-white text-slate-600 shadow-[0_1px_3px_rgba(15,23,42,.08)]"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        {period === "custom" ? (
          <div className="grid grid-cols-2 gap-2">
            {(["from", "to"] as const).map((k) => (
              <label key={k} className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">
                  {k === "from" ? "Dari" : "Sampai"}
                </span>
                <input
                  type="date"
                  value={custom[k]}
                  onChange={(e) => setCustom((c) => ({ ...c, [k]: e.target.value }))}
                  className="h-11 w-full rounded-xl border border-[#d5dbe5] bg-white px-3 text-base outline-none focus:border-[#35548a]"
                />
              </label>
            ))}
          </div>
        ) : null}

        {error ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </div>
        ) : null}

        <p className="text-xs font-semibold text-slate-500">
          {loading ? "Memuat…" : `${rows.length} pengiriman · ${totalUnit} unit`}
          {!loading && rows.length >= FETCH_LIMIT ? ` (dibatasi ${FETCH_LIMIT} terbaru)` : ""}
        </p>

        {!loading && rows.length === 0 && !error ? (
          <p className="rounded-2xl border-2 border-dashed border-[#d5dbe5] py-8 text-center text-sm text-slate-500">
            Tidak ada pengiriman yang cocok.
          </p>
        ) : (
          <div className={cn("space-y-2", loading && "opacity-60")}>
            {rows.map((r) => (
              <ShipmentCard
                key={r.id}
                href={`/dashboard/daftar-pengiriman/${r.id}`}
                toko={r.toko_tujuan ?? "—"}
                meta={[r.nomor_do, r.nomor_kendaraan, formatTanggalPengiriman(r.tanggal_pengiriman)]
                  .filter(Boolean)
                  .join(" · ")}
                units={sumDetailJumlah(r)}
                hint={r.hint}
              />
            ))}
          </div>
        )}
      </div>
    </>
  )
}
