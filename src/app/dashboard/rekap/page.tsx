"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { jsPDF } from "jspdf"
import * as XLSX from "xlsx"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Download, FileSpreadsheet, FileText, Gauge, Package, Store, Truck } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { AppHeader } from "@/components/mobile/app-header"
import { BottomSheet } from "@/components/mobile/bottom-sheet"
import { StatTile } from "@/components/mobile/stat-tile"
import { cn } from "@/lib/utils"
import {
  filterByRange,
  lastDayOfMonth,
  monthNameId,
  mondayWeekKey,
  normalizeDateKey,
  PengirimanAggRow,
  sumUnits,
  toYmd,
  weekChunkInMonth,
} from "@/lib/rekap-aggregates"

const FETCH_LIMIT = 8000

const ACCENT = "#35548a"
const GRID = "#e3e8ef"
const AXIS_TICK = { fontSize: 11, fill: "#64748b" }

function ymdBoundsForMonth(year: number, month: number) {
  const start = toYmd(new Date(year, month - 1, 1))
  const end = toYmd(lastDayOfMonth(year, month))
  return { start, end }
}

function threeMonthWindowStart(year: number, month: number) {
  const d = new Date(year, month - 1 - 2, 1)
  return toYmd(d)
}

export default function RekapPage() {
  const [year, setYear] = useState(new Date().getFullYear())
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  const [rows, setRows] = useState<PengirimanAggRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [tableTab, setTableTab] = useState<"harian" | "mingguan">("harian")

  const { start: monthStart, end: monthEnd } = useMemo(
    () => ymdBoundsForMonth(year, month),
    [year, month]
  )

  const windowFrom = useMemo(
    () => threeMonthWindowStart(year, month),
    [year, month]
  )
  const windowTo = monthEnd

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const supabase = createClient()
    const { data, error: qErr } = await supabase
      .from("pengiriman")
      .select(
        `
        id,
        tanggal_pengiriman,
        toko_tujuan,
        nomor_do,
        nomor_kendaraan,
        nama_supir_vendor,
        catatan,
        status,
        detail_pengiriman (
          id,
          tipe_mesin,
          jumlah,
          nomor_seri ( nomor_seri )
        )
      `
      )
      .gte("tanggal_pengiriman", windowFrom)
      .lte("tanggal_pengiriman", windowTo)
      .order("tanggal_pengiriman", { ascending: true })
      .limit(FETCH_LIMIT)

    setLoading(false)
    if (qErr) {
      setError(qErr.message)
      setRows([])
      return
    }
    setRows((data ?? []) as PengirimanAggRow[])
  }, [windowFrom, windowTo])

  useEffect(() => {
    void load()
  }, [load])

  const monthRows = useMemo(
    () => filterByRange(rows, monthStart, monthEnd),
    [rows, monthStart, monthEnd]
  )
  const monthRowsFiltered = useMemo(() => {
    if (!dateFrom && !dateTo) return monthRows
    const from = dateFrom || monthStart
    const to = dateTo || monthEnd
    return filterByRange(monthRows, from, to)
  }, [monthRows, dateFrom, dateTo, monthStart, monthEnd])

  const windowRows = useMemo(
    () => filterByRange(rows, windowFrom, windowTo),
    [rows, windowFrom, windowTo]
  )

  const truncated = rows.length >= FETCH_LIMIT

  const summary = useMemo(() => {
    const totalPengiriman = monthRowsFiltered.length
    const totalUnit = monthRowsFiltered.reduce((a, r) => a + sumUnits(r), 0)
    const tokoSet = new Set(
      monthRowsFiltered
        .map((r) => r.toko_tujuan?.trim())
        .filter((t): t is string => Boolean(t))
    )
    const avg =
      totalPengiriman > 0 ? Math.round((totalUnit / totalPengiriman) * 100) / 100 : 0
    return {
      totalPengiriman,
      totalUnit,
      totalToko: tokoSet.size,
      avg,
    }
  }, [monthRowsFiltered])

  const barData = useMemo(() => {
    const last = lastDayOfMonth(year, month).getDate()
    const out: { label: string; tanggal: string; unit: number }[] = []
    for (let d = 1; d <= last; d++) {
      const key = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      const trips = monthRowsFiltered.filter(
        (r) => normalizeDateKey(r.tanggal_pengiriman) === key
      )
      const unit = trips.reduce((a, r) => a + sumUnits(r), 0)
      out.push({ label: String(d), tanggal: key, unit })
    }
    return out
  }, [monthRowsFiltered, year, month])

  const lineData = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of windowRows) {
      const k = normalizeDateKey(r.tanggal_pengiriman)
      const wk = mondayWeekKey(k)
      map.set(wk, (map.get(wk) ?? 0) + 1)
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([monday, trips]) => ({
        weekKey: monday,
        weekLabel: new Date(`${monday}T12:00:00`).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
        }),
        pengiriman: trips,
      }))
  }, [windowRows])

  const topToko = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of monthRowsFiltered) {
      const t = r.toko_tujuan?.trim() || "(Tanpa nama)"
      m.set(t, (m.get(t) ?? 0) + 1)
    }
    const sorted = Array.from(m.entries()).sort((a, b) => b[1] - a[1])
    const top = sorted.slice(0, 5)
    return top.map(([name, value]) => ({ name, value }))
  }, [monthRowsFiltered])

  const rekapHarian = useMemo(() => {
    const map = new Map<
      string,
      { trips: number; units: number; toko: Set<string> }
    >()
    for (const r of monthRowsFiltered) {
      const k = normalizeDateKey(r.tanggal_pengiriman)
      if (!map.has(k)) {
        map.set(k, { trips: 0, units: 0, toko: new Set() })
      }
      const e = map.get(k)!
      e.trips += 1
      e.units += sumUnits(r)
      const t = r.toko_tujuan?.trim()
      if (t) e.toko.add(t)
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([tanggal, v]) => ({
        tanggal,
        jumlahTrip: v.trips,
        totalUnit: v.units,
        tokoDilayani: v.toko.size,
      }))
  }, [monthRowsFiltered])

  const rekapMingguan = useMemo(() => {
    const map = new Map<
      number,
      { trips: number; units: number; toko: Set<string> }
    >()
    for (const r of monthRows) {
      const k = normalizeDateKey(r.tanggal_pengiriman)
      const w = weekChunkInMonth(k)
      if (!map.has(w)) {
        map.set(w, { trips: 0, units: 0, toko: new Set() })
      }
      const e = map.get(w)!
      e.trips += 1
      e.units += sumUnits(r)
      const t = r.toko_tujuan?.trim()
      if (t) e.toko.add(t)
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a - b)
      .map(([minggu, v]) => ({
        minggu,
        jumlahTrip: v.trips,
        totalUnit: v.units,
        tokoUnik: v.toko.size,
      }))
  }, [monthRows])

  const yearOptions = useMemo(() => {
    const y = new Date().getFullYear()
    return [y - 2, y - 1, y, y + 1]
  }, [])

  function exportExcel() {
    const wb = XLSX.utils.book_new()
    const groups = new Map<string, PengirimanAggRow[]>()
    for (const row of monthRowsFiltered) {
      const dateKey = normalizeDateKey(row.tanggal_pengiriman)
      const existing = groups.get(dateKey) ?? []
      existing.push(row)
      groups.set(dateKey, existing)
    }
    const sortedDates = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b))
    const hasExplicitRange = Boolean(dateFrom || dateTo)

    const buildRowsForDate = (rowsForDate: PengirimanAggRow[], dateKey: string) => {
      const sheetRows: Array<Record<string, string>> = []
      for (const p of rowsForDate) {
        const details = p.detail_pengiriman ?? []
        if (details.length === 0) {
          sheetRows.push({
            Tanggal: dateKey,
            "ID Pengiriman": p.id,
            "Toko Tujuan": p.toko_tujuan ?? "",
            "Nomor DO": p.nomor_do ?? "",
            "Supir/Vendor": p.nama_supir_vendor ?? "",
            "Nomor Kendaraan": p.nomor_kendaraan ?? "",
            "Tipe Barang": "",
            "Nomor Seri": "",
          })
          continue
        }
        for (const d of details) {
          const serials = d.nomor_seri ?? []
          if (serials.length === 0) {
            sheetRows.push({
              Tanggal: dateKey,
              "ID Pengiriman": p.id,
              "Toko Tujuan": p.toko_tujuan ?? "",
              "Nomor DO": p.nomor_do ?? "",
              "Supir/Vendor": p.nama_supir_vendor ?? "",
              "Nomor Kendaraan": p.nomor_kendaraan ?? "",
              "Tipe Barang": d.tipe_mesin ?? "",
              "Nomor Seri": "",
            })
            continue
          }
          for (const ns of serials) {
            sheetRows.push({
              Tanggal: dateKey,
              "ID Pengiriman": p.id,
              "Toko Tujuan": p.toko_tujuan ?? "",
              "Nomor DO": p.nomor_do ?? "",
              "Supir/Vendor": p.nama_supir_vendor ?? "",
              "Nomor Kendaraan": p.nomor_kendaraan ?? "",
              "Tipe Barang": d.tipe_mesin ?? "",
              "Nomor Seri": ns.nomor_seri ?? "",
            })
          }
        }
      }
      return sheetRows
    }

    if (hasExplicitRange) {
      const flatRows: Array<Record<string, string>> = []
      for (const dateKey of sortedDates) {
        const rowsForDate = groups.get(dateKey) ?? []
        flatRows.push(...buildRowsForDate(rowsForDate, dateKey))
      }
      const ws = XLSX.utils.json_to_sheet(flatRows)
      XLSX.utils.book_append_sheet(wb, ws, "REKAP")
    } else {
      for (const dateKey of sortedDates) {
        const rowsForDate = groups.get(dateKey) ?? []
        const sheetRows = buildRowsForDate(rowsForDate, dateKey)
        const ws = XLSX.utils.json_to_sheet(sheetRows)
        const sheetName = dateKey.replace(/-/g, "")
        XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31))
      }
    }
    XLSX.writeFile(
      wb,
      `rekap-pengiriman-${year}-${String(month).padStart(2, "0")}.xlsx`
    )
  }

  function exportPdf() {
    const doc = new jsPDF()
    let yPos = 16
    const lineH = 7
    const margin = 14

    doc.setFontSize(16)
    doc.text("Rekap pengiriman", margin, yPos)
    yPos += lineH + 4

    doc.setFontSize(11)
    doc.text(
      `Periode: ${monthNameId(month)} ${year}`,
      margin,
      yPos
    )
    yPos += lineH + 2

    doc.setFontSize(10)
    const lines = [
      `Total pengiriman: ${summary.totalPengiriman}`,
      `Total unit dikirim: ${summary.totalUnit}`,
      `Total toko dilayani: ${summary.totalToko}`,
      `Rata-rata unit per pengiriman: ${summary.avg}`,
    ]
    for (const line of lines) {
      doc.text(line, margin, yPos)
      yPos += lineH
    }

    yPos += 4
    doc.setFontSize(11)
    doc.text("Data pengiriman (tanpa nomor seri)", margin, yPos)
    yPos += lineH + 2

    const colDefs = [
      { title: "Tanggal", width: 22 },
      { title: "Toko", width: 28 },
      { title: "DO", width: 20 },
      { title: "Kendaraan", width: 20 },
      { title: "Supir/Vendor", width: 28 },
      { title: "Unit", width: 10 },
      { title: "Status", width: 16 },
      { title: "Catatan", width: 24 },
    ]
    const tableW = colDefs.reduce((acc, c) => acc + c.width, 0)
    const drawRow = (values: string[], isHeader = false) => {
      const rowHeight = 7
      if (yPos + rowHeight > 285) {
        doc.addPage()
        yPos = 16
      }
      let x = margin
      if (isHeader) {
        doc.setFillColor(245, 245, 245)
        doc.rect(x, yPos - 5, tableW, rowHeight, "F")
        doc.setFont("helvetica", "bold")
      } else {
        doc.setFont("helvetica", "normal")
      }
      doc.setFontSize(8)
      for (let i = 0; i < colDefs.length; i++) {
        const col = colDefs[i]
        doc.rect(x, yPos - 5, col.width, rowHeight)
        const txt = (values[i] ?? "").slice(0, 24)
        doc.text(txt, x + 1.5, yPos - 1)
        x += col.width
      }
      yPos += rowHeight
    }

    drawRow(colDefs.map((c) => c.title), true)
    for (const p of monthRowsFiltered) {
      const row = [
        normalizeDateKey(p.tanggal_pengiriman),
        p.toko_tujuan ?? "",
        p.nomor_do ?? "",
        p.nomor_kendaraan ?? "",
        p.nama_supir_vendor ?? "",
        String(sumUnits(p)),
        p.status ?? "",
        p.catatan ?? "",
      ]
      drawRow(row)
    }

    doc.save(`rekap-ringkasan-${year}-${String(month).padStart(2, "0")}.pdf`)
  }

  const noData = loading || monthRowsFiltered.length === 0
  const maxToko = topToko[0]?.value || 1
  const selectCls =
    "h-11 w-full rounded-xl border border-[#d5dbe5] bg-white px-3 text-base font-semibold text-slate-900 outline-none focus:border-[#35548a]"
  const dateCls =
    "h-11 w-full rounded-xl border border-[#d5dbe5] bg-white px-3 text-base outline-none focus:border-[#35548a]"
  const card = "rounded-2xl bg-white p-3.5 shadow-[0_4px_14px_rgba(15,23,42,.06)]"

  const tableRows =
    tableTab === "harian"
      ? rekapHarian.map((r) => ({
          key: r.tanggal,
          periode: new Date(`${r.tanggal}T12:00:00`).toLocaleDateString("id-ID", {
            weekday: "short",
            day: "numeric",
            month: "short",
          }),
          trip: r.jumlahTrip,
          unit: r.totalUnit,
          toko: r.tokoDilayani,
        }))
      : rekapMingguan.map((r) => ({
          key: String(r.minggu),
          periode: `Minggu ${r.minggu}`,
          trip: r.jumlahTrip,
          unit: r.totalUnit,
          toko: r.tokoUnik,
        }))

  return (
    <>
      <AppHeader
        title="Rekap"
        subtitle={`${monthNameId(month)} ${year}`}
        right={
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="flex h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-sm font-semibold text-white active:bg-white/20"
          >
            <Download className="size-4" />
            Export
          </button>
        }
      />

      <div className="space-y-3 px-3 py-3">
        <section className={card}>
          <div className="grid grid-cols-[1fr_110px] gap-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Bulan</span>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className={selectCls}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {monthNameId(m)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Tahun</span>
              <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={selectCls}>
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-2.5 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">Rentang tanggal (opsional)</span>
            {dateFrom || dateTo ? (
              <button
                type="button"
                onClick={() => {
                  setDateFrom("")
                  setDateTo("")
                }}
                className="text-xs font-semibold text-[#35548a]"
              >
                Hapus rentang
              </button>
            ) : null}
          </div>
          <div className="mt-1 grid grid-cols-2 gap-2">
            <input
              type="date"
              aria-label="Dari tanggal"
              value={dateFrom}
              min={monthStart}
              max={monthEnd}
              onChange={(e) => setDateFrom(e.target.value)}
              className={dateCls}
            />
            <input
              type="date"
              aria-label="Sampai tanggal"
              value={dateTo}
              min={monthStart}
              max={monthEnd}
              onChange={(e) => setDateTo(e.target.value)}
              className={dateCls}
            />
          </div>
        </section>

        {truncated ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Data dibatasi {FETCH_LIMIT} baris. Persempit rentang jika angka terlihat tidak lengkap.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <StatTile label="Pengiriman" value={loading ? "…" : summary.totalPengiriman} icon={Truck} />
          <StatTile label="Unit dikirim" value={loading ? "…" : summary.totalUnit} icon={Package} />
          <StatTile label="Toko dilayani" value={loading ? "…" : summary.totalToko} icon={Store} />
          <StatTile label="Rata-rata unit/kirim" value={loading ? "…" : summary.avg} icon={Gauge} />
        </div>

        <section className={card}>
          <h2 className="text-sm font-bold text-slate-900">Unit per hari</h2>
          <p className="text-xs text-slate-500">
            {monthNameId(month)} {year}
          </p>
          <div className="mt-2 h-[180px] w-full">
            {loading ? (
              <p className="text-sm text-slate-500">Memuat…</p>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={barData} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="label" tick={AXIS_TICK} interval="preserveStartEnd" tickLine={false} axisLine={false} />
                  <YAxis tick={AXIS_TICK} allowDecimals={false} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: "#e3e9f3" }}
                    contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 4px 14px rgba(15,23,42,.12)" }}
                    labelFormatter={(l) => `Tanggal ${l}`}
                  />
                  <Bar dataKey="unit" name="Unit" fill={ACCENT} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className={card}>
          <h2 className="text-sm font-bold text-slate-900">Tren pengiriman per minggu</h2>
          <p className="text-xs text-slate-500">3 bulan terakhir, jumlah trip per minggu (mulai Senin)</p>
          <div className="mt-2 h-[180px] w-full">
            {loading ? (
              <p className="text-sm text-slate-500">Memuat…</p>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={lineData} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="weekLabel" tick={AXIS_TICK} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis tick={AXIS_TICK} allowDecimals={false} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 4px 14px rgba(15,23,42,.12)" }} />
                  <Line type="monotone" dataKey="pengiriman" name="Trip" stroke={ACCENT} strokeWidth={2.5} dot={{ r: 3, fill: ACCENT }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className={card}>
          <h2 className="text-sm font-bold text-slate-900">Top 5 toko</h2>
          <p className="text-xs text-slate-500">Jumlah pengiriman per toko</p>
          {loading ? (
            <p className="py-3 text-sm text-slate-500">Memuat…</p>
          ) : topToko.length === 0 ? (
            <p className="py-3 text-sm text-slate-500">Tidak ada data.</p>
          ) : (
            <ul className="mt-2.5 space-y-2.5">
              {topToko.map((t) => (
                <li key={t.name}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-slate-700">{t.name}</span>
                    <span className="shrink-0 font-bold tabular-nums text-slate-900">{t.value} trip</span>
                  </div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#35548a]"
                      style={{ width: `${Math.max(4, (t.value / maxToko) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">Tabel rekap</h2>
            <div role="tablist" className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              {(["harian", "mingguan"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tableTab === t}
                  onClick={() => setTableTab(t)}
                  className={cn(
                    "h-8 rounded-lg px-3 capitalize",
                    tableTab === t ? "bg-white text-[#24395c] shadow-sm" : "text-slate-500"
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2.5 grid grid-cols-[1fr_44px_52px_44px] gap-x-2 border-b border-slate-100 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <span>Periode</span>
            <span className="text-right">Trip</span>
            <span className="text-right">Unit</span>
            <span className="text-right">Toko</span>
          </div>
          {loading ? (
            <p className="py-3 text-sm text-slate-500">Memuat…</p>
          ) : tableRows.length === 0 ? (
            <p className="py-3 text-sm text-slate-500">Tidak ada data.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {tableRows.map((r) => (
                <li
                  key={r.key}
                  className="grid grid-cols-[1fr_44px_52px_44px] gap-x-2 py-2 text-sm tabular-nums"
                >
                  <span className="truncate font-medium text-slate-700">{r.periode}</span>
                  <span className="text-right text-slate-700">{r.trip}</span>
                  <span className="text-right font-bold text-slate-900">{r.unit}</span>
                  <span className="text-right text-slate-700">{r.toko}</span>
                </li>
              ))}
            </ul>
          )}
          {tableTab === "mingguan" && (dateFrom || dateTo) ? (
            <p className="mt-2 text-xs text-slate-500">Mingguan selalu memakai satu bulan penuh.</p>
          ) : null}
        </section>
      </div>

      <BottomSheet
        open={exportOpen}
        onOpenChange={setExportOpen}
        title="Export rekap"
        description={`${monthNameId(month)} ${year}${dateFrom || dateTo ? " · rentang tanggal terpilih" : ""}`}
      >
        <div className="space-y-2">
          {(
            [
              {
                key: "xlsx",
                icon: FileSpreadsheet,
                title: "Excel (.xlsx)",
                desc: "Lengkap dengan nomor seri. Satu sheet per tanggal, atau satu sheet REKAP bila rentang dipilih.",
                run: exportExcel,
              },
              {
                key: "pdf",
                icon: FileText,
                title: "PDF ringkasan",
                desc: "Angka ringkasan dan daftar pengiriman, tanpa nomor seri.",
                run: exportPdf,
              },
            ] as const
          ).map((o) => (
            <button
              key={o.key}
              type="button"
              disabled={noData}
              onClick={() => {
                o.run()
                setExportOpen(false)
              }}
              className="flex w-full items-start gap-3 rounded-2xl border border-[#d5dbe5] bg-white p-3.5 text-left active:bg-[#e3e9f3] disabled:opacity-50"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e3e9f3] text-[#24395c]">
                <o.icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900">{o.title}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{o.desc}</span>
              </span>
            </button>
          ))}
          {noData && !loading ? (
            <p className="text-center text-xs text-slate-500">Tidak ada data pada periode ini.</p>
          ) : null}
        </div>
      </BottomSheet>
    </>
  )
}
