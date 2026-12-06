"use client"

import { useParams, useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useState } from "react"
import { ChevronDown, Search, X } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { AppHeader } from "@/components/mobile/app-header"
import { formatTanggalPengiriman } from "@/components/dashboard/pengiriman-display"
import { tipeKeterangan } from "@/lib/tipe-mesin"
import { cn } from "@/lib/utils"

type DetailBarangRow = {
  id: string
  tipe_mesin: string | null
  jumlah: number | null
  nomor_seri: { nomor_seri: string | null }[] | null
}

type PengirimanDetail = {
  id: string
  tanggal_pengiriman: string
  toko_tujuan: string | null
  nomor_do: string | null
  nomor_kendaraan: string | null
  nama_supir_vendor: string | null
  catatan: string | null
  detail_pengiriman: DetailBarangRow[] | null
}

const LIST_PATH = "/dashboard/daftar-pengiriman"

export default function DetailPengirimanPage() {
  const params = useParams()
  const router = useRouter()
  const id = typeof params.id === "string" ? params.id : params.id?.[0] ?? ""

  const [data, setData] = useState<PengirimanDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [openIds, setOpenIds] = useState<Set<string> | null>(null)

  const load = useCallback(async () => {
    if (!id) {
      setLoading(false)
      setError("ID tidak valid.")
      return
    }
    setLoading(true)
    setError(null)
    const { data: row, error: qErr } = await createClient()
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
        detail_pengiriman (
          id,
          tipe_mesin,
          jumlah,
          nomor_seri ( nomor_seri )
        )
      `
      )
      .eq("id", id)
      .maybeSingle()
    setLoading(false)
    if (qErr) {
      setError(qErr.message)
      setData(null)
      return
    }
    if (!row) {
      setError("Pengiriman tidak ditemukan.")
      setData(null)
      return
    }
    setData(row as PengirimanDetail)
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  function goBack() {
    if (window.history.length > 1) router.back()
    else router.push(LIST_PATH)
  }

  const details = useMemo(() => data?.detail_pengiriman ?? [], [data])
  const totalUnit = details.reduce((a, d) => a + (Number(d.jumlah) || 0), 0)
  const q = query.trim()

  const visible = useMemo(
    () =>
      details.map((d) => {
        const serials = (d.nomor_seri ?? [])
          .map((s) => s.nomor_seri ?? "")
          .filter(Boolean)
        return {
          ...d,
          serials,
          shown: q ? serials.filter((s) => s.toUpperCase().includes(q)) : serials,
        }
      }),
    [details, q]
  )
  const matchCount = visible.reduce((a, d) => a + (q ? d.shown.length : 0), 0)

  // Tipe pertama terbuka secara bawaan.
  const isOpen = (detailId: string, index: number) =>
    q ? true : openIds ? openIds.has(detailId) : index === 0

  function toggle(detailId: string, index: number) {
    setOpenIds((prev) => {
      const base = prev ?? new Set(details[0] ? [details[0].id] : [])
      const next = new Set(base)
      if (isOpen(detailId, index)) next.delete(detailId)
      else next.add(detailId)
      return next
    })
  }

  const facts: [string, string][] = data
    ? [
        ["Tanggal", formatTanggalPengiriman(data.tanggal_pengiriman)],
        ["Nomor DO", data.nomor_do ?? "—"],
        ["Kendaraan", data.nomor_kendaraan ?? "—"],
        ["Supir / vendor", data.nama_supir_vendor ?? "—"],
        ["Total unit", String(totalUnit)],
        ["Jumlah tipe", String(details.length)],
      ]
    : []

  return (
    <>
      <AppHeader
        title={data?.toko_tujuan ?? (loading ? "Memuat…" : "Detail pengiriman")}
        subtitle={data?.nomor_do ? `DO ${data.nomor_do}` : undefined}
        onBack={goBack}
      />

      <div className="space-y-3 px-3 py-3">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Memuat…</p>
        ) : error && !data ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </div>
        ) : data ? (
          <>
            <section className="rounded-2xl bg-white p-3.5 shadow-[0_4px_14px_rgba(15,23,42,.06)]">
              <dl className="grid grid-cols-2 gap-x-3 gap-y-3">
                {facts.map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
                    <dd className="mt-0.5 truncate text-sm font-bold text-slate-900">{v}</dd>
                  </div>
                ))}
                {data.catatan?.trim() ? (
                  <div className="col-span-2">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Catatan</dt>
                    <dd className="mt-0.5 whitespace-pre-wrap text-sm font-medium text-slate-800">
                      {data.catatan}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </section>

            <label className="flex h-11 items-center gap-2 rounded-xl border border-[#d5dbe5] bg-white px-3">
              <Search className="size-4 shrink-0 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value.toUpperCase())}
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="CARI NOMOR SERI DI PENGIRIMAN INI"
                aria-label="Cari nomor seri"
                className="min-w-0 flex-1 bg-transparent font-mono text-base tracking-wide outline-none placeholder:font-sans placeholder:text-sm placeholder:tracking-normal placeholder:text-slate-400"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Hapus pencarian"
                  className="grid size-7 place-items-center rounded-lg text-slate-400 active:bg-slate-100"
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </label>

            {q && matchCount === 0 ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
                Nomor seri tidak ada di pengiriman ini.
              </p>
            ) : null}

            <div className="space-y-2">
              {visible.map((d, i) => {
                if (q && d.shown.length === 0) return null
                const open = isOpen(d.id, i)
                return (
                  <section
                    key={d.id}
                    className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,23,42,.06)]"
                  >
                    <button
                      type="button"
                      onClick={() => toggle(d.id, i)}
                      aria-expanded={open}
                      disabled={Boolean(q)}
                      className="flex w-full items-center gap-3 p-3.5 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-bold text-slate-900">{d.tipe_mesin ?? "—"}</p>
                        {d.tipe_mesin ? (
                          <p className="text-xs text-slate-500">{tipeKeterangan(d.tipe_mesin)}</p>
                        ) : null}
                      </div>
                      <span className="rounded-xl bg-[#e3e9f3] px-2.5 py-1 text-sm font-extrabold tabular-nums text-[#24395c]">
                        {Number(d.jumlah) || 0}
                      </span>
                      {!q ? (
                        <ChevronDown
                          className={cn("size-4 shrink-0 text-slate-400 transition-transform", open && "rotate-180")}
                        />
                      ) : null}
                    </button>
                    {open ? (
                      d.shown.length === 0 ? (
                        <p className="px-3.5 pb-3.5 text-sm text-slate-500">Tidak ada nomor seri.</p>
                      ) : (
                        <ul className="grid grid-cols-2 gap-1.5 px-3.5 pb-3.5">
                          {d.shown.map((sn) => (
                            <li
                              key={sn}
                              className={cn(
                                "rounded-lg px-2.5 py-1.5 text-center font-mono text-[13px] font-semibold tracking-wider",
                                q ? "bg-[#ecfdf5] text-emerald-800 ring-1 ring-emerald-200" : "bg-slate-50 text-slate-800"
                              )}
                            >
                              {sn}
                            </li>
                          ))}
                        </ul>
                      )
                    ) : null}
                  </section>
                )
              })}
            </div>
          </>
        ) : null}
      </div>
    </>
  )
}
