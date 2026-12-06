"use client"

import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { AlertTriangle, Camera, CheckCircle2, LogOut, Plus, ScanLine, XCircle } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { AppHeader, HeaderIconButton } from "@/components/mobile/app-header"
import { Button } from "@/components/ui/button"
import { InfoSection } from "@/components/input/info-section"
import { TypeCard, type ScanMode } from "@/components/input/type-card"
import { TypePickerSheet } from "@/components/input/type-picker-sheet"
import { ConfirmSheet } from "@/components/input/confirm-sheet"
import { SuccessScreen } from "@/components/input/success-screen"
import { ScanCapture } from "@/components/input/scan-capture"
import { useExternalScanner } from "@/hooks/use-external-scanner"
import { scanFeedback } from "@/lib/scan-feedback"
import { displayNameOf } from "@/lib/user-display"
import {
  addSerials,
  addType,
  infoFilledCount,
  kategoriOf,
  removeSerial,
  removeType,
  setTarget,
  totalUnits,
  validateForSave,
  type AddResult,
  type Info,
  type TypeRow,
} from "@/lib/input-form"
import { cn } from "@/lib/utils"

const BarcodeScanner = dynamic(() => import("@/components/input/BarcodeScanner"), { ssr: false })

const BACKUP_KEY = "pending-pengiriman-submit-v1"
const MODE_KEY = "scan-mode-v1"

const EMPTY_INFO: Info = { toko: "", nomorDo: "", kendaraan: "", supir: "", catatan: "" }

type PendingSubmitPayload = {
  toko_tujuan: string
  nomor_do: string
  nomor_kendaraan: string
  nama_supir_vendor: string
  tanggal_pengiriman: string
  catatan: string | null
  details: Array<{ tipe: string; serials: string[] }>
}

type Message = { kind: "ok" | "err"; text: string } | null

function getLocalDateString(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function formatRpcError(message: string) {
  const marker = "INVALID_INPUT:"
  const idx = message.indexOf(marker)
  return idx !== -1 ? message.slice(idx + marker.length).trim() : message
}

function describeAdd(res: AddResult, kode: string): Message {
  const errs: string[] = []
  if (res.duplicates.length) {
    errs.push(
      res.duplicates.map((d) => `${d.sn} sudah discan di ${d.kode}`).join(", ") + "."
    )
  }
  if (res.invalid.length) {
    errs.push(`Format nomor seri tidak dikenali: ${res.invalid.join(", ")}.`)
  }
  if (res.overTarget.length) {
    errs.push(`Target ${kode} sudah tercapai, ${res.overTarget.length} nomor tidak ditambahkan.`)
  }
  const ok =
    res.added.length === 1
      ? `${res.added[0]} masuk ke ${kode}.`
      : res.added.length > 1
        ? `${res.added.length} nomor seri masuk ke ${kode}.`
        : ""
  if (errs.length) return { kind: "err", text: [ok, ...errs].filter(Boolean).join(" ") }
  if (ok) return { kind: "ok", text: ok }
  return null
}

export default function InputPengirimanPage() {
  const router = useRouter()
  const [userName, setUserName] = useState("")
  const [info, setInfo] = useState<Info>(EMPTY_INFO)
  const [infoOpen, setInfoOpen] = useState(true)
  const [rows, setRows] = useState<TypeRow[]>([])
  const rowsRef = useRef<TypeRow[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [mode, setMode] = useState<ScanMode>("kamera")
  const [message, setMessage] = useState<Message>(null)
  const [lastSn, setLastSn] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const [backupPending, setBackupPending] = useState(false)
  const [retryingBackup, setRetryingBackup] = useState(false)
  const [scannerRowId, setScannerRowId] = useState<string | null>(null)
  const [captureValue, setCaptureValue] = useState("")
  const captureRef = useRef<HTMLInputElement>(null)

  const commitRows = useCallback((next: TypeRow[]) => {
    rowsRef.current = next
    setRows(next)
  }, [])

  useEffect(() => {
    const saved = localStorage.getItem(MODE_KEY)
    if (saved === "alat" || saved === "kamera") setMode(saved)
    setBackupPending(Boolean(localStorage.getItem(BACKUP_KEY)))
    createClient()
      .auth.getUser()
      .then(({ data }) => setUserName(displayNameOf(data.user)))
      .catch(() => setUserName("Pengguna"))
  }, [])

  const changeMode = useCallback((m: ScanMode) => {
    setMode(m)
    localStorage.setItem(MODE_KEY, m)
  }, [])

  // Di mode alat, kotak scan selalu siap menerima tembakan berikutnya.
  useEffect(() => {
    if (mode === "alat" && !success) captureRef.current?.focus()
  }, [mode, activeId, success])

  const addToRow = useCallback(
    (rowId: string | null, raws: string[]) => {
      const row = rowsRef.current.find((r) => r.id === rowId)
      if (!row) {
        setMessage({ kind: "err", text: "Pilih tipe dulu sebelum scan." })
        scanFeedback(false)
        return false
      }
      const res = addSerials(rowsRef.current, row.id, raws)
      const next = res.added.length
        ? res.rows.map((r) => (r.id === row.id ? { ...r, open: true } : r))
        : res.rows
      commitRows(next)
      if (res.added.length) setLastSn(res.added[res.added.length - 1])
      const msg = describeAdd(res, row.kode)
      setMessage(msg)
      scanFeedback(res.added.length > 0 && msg?.kind === "ok")
      return res.added.length > 0
    },
    [commitRows]
  )

  const scanBlocked = Boolean(success) || pickerOpen || confirmOpen || scannerRowId !== null
  useExternalScanner({
    enabled: !scanBlocked,
    captureRef,
    onScan: (value, viaBurst) => {
      if (viaBurst && mode !== "alat") changeMode("alat")
      setCaptureValue("")
      addToRow(activeId, [value])
      requestAnimationFrame(() => captureRef.current?.focus())
    },
  })

  function updateInfo(patch: Partial<Info>) {
    setInfo((prev) => ({ ...prev, ...patch }))
  }

  function handlePickType(kode: string) {
    const id = crypto.randomUUID()
    commitRows(addType(rowsRef.current, kode, id))
    setActiveId(id)
    setPickerOpen(false)
    setMessage(null)
  }

  function handleRemoveType(id: string) {
    const next = removeType(rowsRef.current, id)
    commitRows(next)
    if (activeId === id) setActiveId(next.at(-1)?.id ?? null)
  }

  function patchRow(id: string, patch: Partial<TypeRow>) {
    commitRows(rowsRef.current.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  function handleOpenConfirm() {
    const err = validateForSave(info, rows)
    if (err) {
      setMessage({ kind: "err", text: err })
      if (infoFilledCount(info) < 4) setInfoOpen(true)
      return
    }
    setMessage(null)
    setConfirmOpen(true)
  }

  async function handleConfirmSave() {
    const err = validateForSave(info, rows)
    if (err) {
      setMessage({ kind: "err", text: err })
      setConfirmOpen(false)
      return
    }
    setSaving(true)
    const payload: PendingSubmitPayload = {
      toko_tujuan: info.toko.trim().toUpperCase(),
      nomor_do: info.nomorDo.trim().toUpperCase(),
      nomor_kendaraan: info.kendaraan.trim().toUpperCase(),
      nama_supir_vendor: info.supir.trim().toUpperCase(),
      tanggal_pengiriman: getLocalDateString(new Date()),
      catatan: info.catatan.trim() ? info.catatan.trim().toUpperCase() : null,
      // Urutan scan (terlama dulu), sama seperti sebelumnya.
      details: rows.map((r) => ({ tipe: r.kode, serials: [...r.serials].reverse() })),
    }
    const { data, error } = await createClient().rpc("submit_pengiriman_staff", {
      p_toko_tujuan: payload.toko_tujuan,
      p_nomor_do: payload.nomor_do,
      p_nomor_kendaraan: payload.nomor_kendaraan,
      p_nama_supir_vendor: payload.nama_supir_vendor,
      p_tanggal_pengiriman: payload.tanggal_pengiriman,
      p_catatan: payload.catatan,
      p_details: payload.details,
    })
    setSaving(false)
    setConfirmOpen(false)
    if (error) {
      localStorage.setItem(BACKUP_KEY, JSON.stringify(payload))
      setBackupPending(true)
      setMessage({ kind: "err", text: formatRpcError(error.message) })
      return
    }
    localStorage.removeItem(BACKUP_KEY)
    setBackupPending(false)
    setSuccess(
      `${payload.toko_tujuan} · DO ${payload.nomor_do} · ${totalUnits(rows)} unit` +
        (data ? ` · ID ${String(data).slice(0, 8)}` : "")
    )
  }

  async function retryBackupSubmission() {
    const raw = localStorage.getItem(BACKUP_KEY)
    let backup: PendingSubmitPayload | null = null
    try {
      backup = raw ? (JSON.parse(raw) as PendingSubmitPayload) : null
    } catch {
      backup = null
    }
    if (!backup) {
      setBackupPending(false)
      return
    }
    setRetryingBackup(true)
    const { data, error } = await createClient().rpc("submit_pengiriman_staff", {
      p_toko_tujuan: backup.toko_tujuan,
      p_nomor_do: backup.nomor_do,
      p_nomor_kendaraan: backup.nomor_kendaraan,
      p_nama_supir_vendor: backup.nama_supir_vendor,
      p_tanggal_pengiriman: backup.tanggal_pengiriman,
      p_catatan: backup.catatan,
      p_details: backup.details,
    })
    setRetryingBackup(false)
    if (error) {
      setMessage({
        kind: "err",
        text: `Kirim ulang gagal: ${formatRpcError(error.message)}. Backup tetap tersimpan.`,
      })
      return
    }
    localStorage.removeItem(BACKUP_KEY)
    setBackupPending(false)
    setMessage({ kind: "ok", text: `Backup pengiriman terkirim (ID: ${data ?? "—"}).` })
  }

  function resetForm() {
    setInfo(EMPTY_INFO)
    setInfoOpen(true)
    commitRows([])
    setActiveId(null)
    setMessage(null)
    setLastSn(null)
    setCaptureValue("")
    setSuccess(null)
  }

  async function handleLogout() {
    const hasData = infoFilledCount(info) > 0 || info.catatan.trim() !== "" || rows.length > 0
    if (hasData && !success && !window.confirm("Form masih berisi data. Tetap keluar? Data akan hilang.")) {
      return
    }
    await createClient().auth.signOut()
    router.refresh()
    router.push("/login")
  }

  const activeRow = rows.find((r) => r.id === activeId) ?? null
  const scannerRow = rows.find((r) => r.id === scannerRowId) ?? null
  const total = totalUnits(rows)

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-md flex-col bg-background md:shadow-xl">
      <AppHeader
        title="Input pengiriman"
        subtitle={userName ? `${userName} · Staf` : "Staf"}
        right={
          <>
            <div
              role="radiogroup"
              aria-label="Cara scan"
              className="flex h-10 rounded-xl bg-white/10 p-1 text-xs font-semibold"
            >
              {(
                [
                  ["kamera", "Kamera", Camera],
                  ["alat", "Alat", ScanLine],
                ] as const
              ).map(([m, label, Icon]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  aria-label={m === "alat" ? "Alat scan" : "Kamera"}
                  onClick={() => changeMode(m)}
                  className={cn(
                    "flex items-center gap-1 rounded-lg px-2.5",
                    mode === m ? "bg-white text-[#24395c]" : "text-white/80"
                  )}
                >
                  <Icon className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <HeaderIconButton label="Keluar" onClick={() => void handleLogout()}>
              <LogOut />
            </HeaderIconButton>
          </>
        }
      />

      {success ? (
        <SuccessScreen summary={success} onNew={resetForm} />
      ) : (
        <>
          <div className="flex min-h-0 flex-1 flex-col gap-2.5 px-3 pt-3">
            {backupPending ? (
              <div className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
                <AlertTriangle className="size-4 shrink-0" />
                <p className="min-w-0 flex-1 text-xs font-medium">
                  Ada pengiriman yang belum terkirim (tersimpan di HP ini).
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="shrink-0 bg-amber-100 text-amber-900 hover:bg-amber-200"
                  disabled={retryingBackup}
                  onClick={() => void retryBackupSubmission()}
                >
                  {retryingBackup ? "Mengirim…" : "Kirim ulang"}
                </Button>
              </div>
            ) : null}

            <div className="shrink-0">
              <InfoSection info={info} onChange={updateInfo} open={infoOpen} onOpenChange={setInfoOpen} />
            </div>

            {mode === "alat" ? (
              <div className="shrink-0">
                <ScanCapture
                  inputRef={captureRef}
                  activeKode={activeRow?.kode ?? null}
                  value={captureValue}
                  onChange={setCaptureValue}
                />
              </div>
            ) : null}

            {message ? (
              <div
                role={message.kind === "err" ? "alert" : "status"}
                className={cn(
                  "flex shrink-0 items-start gap-2 rounded-xl border px-3 py-2 text-sm font-medium",
                  message.kind === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-800"
                )}
              >
                {message.kind === "ok" ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                ) : (
                  <XCircle className="mt-0.5 size-4 shrink-0" />
                )}
                <span className="min-w-0 break-words">{message.text}</span>
              </div>
            ) : null}

            <div className="flex shrink-0 items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Barang · {rows.length} tipe
              </p>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="flex h-9 items-center gap-1 rounded-xl bg-[#e3e9f3] px-3 text-sm font-bold text-[#24395c] active:bg-[#d5deec]"
              >
                <Plus className="size-4" />
                Tipe
              </button>
            </div>

            <div className="-mx-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-3 pb-3 pt-0.5">
              {rows.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-[#d5dbe5] px-4 py-8 text-center"
                >
                  <Plus className="size-6 text-[#35548a]" />
                  <span className="text-sm font-semibold text-slate-700">Ketuk + Tipe untuk mulai</span>
                  <span className="text-xs text-slate-500">Pilih tipe barang, lalu scan nomor serinya.</span>
                </button>
              ) : (
                rows.map((row) => (
                  <TypeCard
                    key={row.id}
                    row={row}
                    active={row.id === activeId}
                    mode={mode}
                    lastSn={lastSn}
                    onPick={() => setActiveId(row.id)}
                    onScanCamera={() => {
                      setActiveId(row.id)
                      setScannerRowId(row.id)
                    }}
                    onToggle={() => patchRow(row.id, { open: !row.open })}
                    onRemoveSerial={(sn) => commitRows(removeSerial(rowsRef.current, row.id, sn))}
                    onRemoveType={() => handleRemoveType(row.id)}
                    onTarget={(n) => commitRows(setTarget(rowsRef.current, row.id, n))}
                    onManual={(sn) => addToRow(row.id, [sn])}
                  />
                ))
              )}
            </div>
          </div>

          <footer className="flex shrink-0 items-center gap-3 border-t border-slate-200/80 bg-white px-4 pt-3 pb-[max(env(safe-area-inset-bottom),12px)]">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total</p>
              <p className="text-xl font-extrabold leading-none tabular-nums text-slate-900">
                {total} <span className="text-sm font-bold text-slate-500">unit</span>
              </p>
            </div>
            <Button type="button" size="lg" className="flex-1" onClick={handleOpenConfirm}>
              Simpan pengiriman
            </Button>
          </footer>
        </>
      )}

      <TypePickerSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        usedKodes={rows.map((r) => r.kode)}
        onPick={handlePickType}
      />
      <ConfirmSheet
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        info={info}
        rows={rows}
        saving={saving}
        onConfirm={() => void handleConfirmSave()}
      />
      <BarcodeScanner
        isOpen={scannerRow !== null}
        kategori={scannerRow ? kategoriOf(scannerRow.kode) : "front-load"}
        kode={scannerRow?.kode}
        onClose={() => setScannerRowId(null)}
        onResult={(list) => addToRow(scannerRowId, list)}
      />
    </div>
  )
}
