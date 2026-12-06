"use client"

import { useEffect, useRef, useState } from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { CheckCircle2, Flashlight, FlashlightOff, X } from "lucide-react"
import type { Html5Qrcode } from "html5-qrcode"

import { Button } from "@/components/ui/button"
import { scanFeedback as playScanFeedback } from "@/lib/scan-feedback"
import { extractStrictSerial } from "@/lib/serial"
import { cn } from "@/lib/utils"

const scannerId = "barcode-scanner-container"
const FEEDBACK_CLEAR_MS = 2000

export interface BarcodeScannerProps {
  isOpen: boolean
  onClose: () => void
  onResult: (serialNumbers: string[]) => void
  kategori: "front-load" | "top-load"
  /** Kode tipe untuk label di layar scanner. */
  kode?: string
}

export default function BarcodeScanner({
  isOpen,
  onClose,
  onResult,
  kategori,
  kode,
}: BarcodeScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const scannedListRef = useRef<string[]>([])
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [cameraError, setCameraError] = useState<string | null>(null)
  const [scannedList, setScannedList] = useState<string[]>([])
  const [scanFeedback, setScanFeedback] = useState<string | null>(null)
  const [showList, setShowList] = useState(false)
  const [torchSupported, setTorchSupported] = useState(false)
  const [torchOn, setTorchOn] = useState(false)


  useEffect(() => {
    if (!isOpen) {
      setShowList(false)
      return
    }
    setScannedList([])
    scannedListRef.current = []
    setShowList(false)
    setScanFeedback(null)
    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current)
      feedbackTimeoutRef.current = null
    }
  }, [isOpen])

  useEffect(() => {
    scannedListRef.current = scannedList
  }, [scannedList])

  useEffect(() => {
    if (scannedList.length === 0) {
      setShowList(false)
    }
  }, [scannedList.length])

  useEffect(() => {
    if (!isOpen) {
      scannerRef.current?.stop().catch(() => {})
      scannerRef.current = null
      setCameraError(null)
      setTorchSupported(false)
      setTorchOn(false)
      return
    }

    let cancelled = false

    const run = async () => {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
          "html5-qrcode"
        )

        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        })
        if (cancelled) return

        if (!document.getElementById(scannerId)) return

        const html5QrCode = new Html5Qrcode(scannerId, {
          verbose: false,
          formatsToSupport: [
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.CODE_93,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.CODABAR,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          experimentalFeatures: {
            useBarCodeDetectorIfSupported: true,
          },
        })
        scannerRef.current = html5QrCode

        await html5QrCode.start(
          { facingMode: "environment" },
          {
            fps: 12,
            // Full frame: biar area scan tidak kekunci kotak kecil.
            // Filter serial di bawah ditangani via pola serial number yang ketat.
            qrbox: undefined,
          },
          (decodedText) => {
            if (cancelled) return

            const sn = extractStrictSerial(decodedText)
            if (!sn) return
            const key = sn.toLowerCase()
            if (scannedListRef.current.some((s) => s.toLowerCase() === key)) return

            const next = [...scannedListRef.current, sn]
            scannedListRef.current = next
            setScannedList(next)
            setScanFeedback(`${sn} terbaca`)
            playScanFeedback(true)

            if (feedbackTimeoutRef.current) {
              clearTimeout(feedbackTimeoutRef.current)
            }
            feedbackTimeoutRef.current = setTimeout(() => {
              setScanFeedback(null)
              feedbackTimeoutRef.current = null
            }, FEEDBACK_CLEAR_MS)
          },
          undefined
        )
        try {
          const caps = html5QrCode.getRunningTrackCapabilities() as MediaTrackCapabilities & {
            torch?: boolean
          }
          if (!cancelled && caps.torch) setTorchSupported(true)
        } catch {
          // kamera tanpa info kemampuan: tombol senter tidak ditampilkan
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            "Tidak dapat mengakses kamera. Periksa izin peramban Anda."
          )
        }
      }
    }

    void run()

    return () => {
      cancelled = true
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current)
        feedbackTimeoutRef.current = null
      }
      scannerRef.current?.stop().catch(() => {})
      scannerRef.current = null
    }
  }, [isOpen, kategori])

  const posisi = kategori === "front-load" ? "SAMPING" : "DEPAN"

  async function toggleTorch() {
    const next = !torchOn
    try {
      await scannerRef.current?.applyVideoConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      })
      setTorchOn(next)
    } catch {
      setTorchSupported(false)
    }
  }

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setShowList(false)
      scannerRef.current?.stop().catch(() => {})
      scannerRef.current = null
      onClose()
    }
  }

  function removeScannedAt(index: number) {
    setScannedList((prev) => {
      const next = prev.filter((_, i) => i !== index)
      scannedListRef.current = next
      return next
    })
  }

  function handleSelesai() {
    if (scannedList.length === 0) return
    scannerRef.current?.stop().catch(() => {})
    scannerRef.current = null
    onResult([...scannedList])
    onClose()
  }

  const n = scannedList.length

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          onPointerDownOutside={(e) => e.preventDefault()}
          className="fixed inset-0 z-50 flex flex-col bg-black text-white outline-none"
        >
          <DialogPrimitive.Title className="sr-only">Pindai barcode nomor seri</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Pindai beberapa nomor seri dalam satu sesi, lalu ketuk Selesai untuk menambahkan ke formulir.
          </DialogPrimitive.Description>

          <div className="absolute inset-x-0 top-0 z-20 flex items-center gap-2 bg-gradient-to-b from-black/70 to-transparent px-3 pb-6 pt-[max(env(safe-area-inset-top),12px)]">
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-white/15 px-3 text-sm font-semibold backdrop-blur active:bg-white/25"
            >
              <X className="size-4" />
              Tutup
            </button>
            <div className="min-w-0 flex-1 text-center">
              <p className="truncate text-sm font-bold">{kode ?? "Scan nomor seri"}</p>
              <p className="truncate text-xs text-white/75">Stiker di {posisi} dus</p>
            </div>
            {torchSupported ? (
              <button
                type="button"
                onClick={() => void toggleTorch()}
                aria-label={torchOn ? "Matikan senter" : "Nyalakan senter"}
                className={cn(
                  "grid size-10 place-items-center rounded-xl backdrop-blur",
                  torchOn ? "bg-amber-300 text-slate-900" : "bg-white/15"
                )}
              >
                {torchOn ? <FlashlightOff className="size-4" /> : <Flashlight className="size-4" />}
              </button>
            ) : (
              <div className="w-[76px]" aria-hidden />
            )}
          </div>

          {cameraError ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center text-sm">
              <p>{cameraError}</p>
              <Button type="button" variant="secondary" onClick={onClose}>
                Tutup
              </Button>
            </div>
          ) : (
            <>
              <div className="relative min-h-0 flex-1 overflow-hidden">
                {/* html5-qrcode memberi container ini style inline position:relative. */}
                <div className="absolute inset-0">
                  <div
                    id={scannerId}
                    className="h-full w-full [&_video]:!h-full [&_video]:!w-full [&_video]:!object-cover"
                  />
                </div>
                {/* Bingkai bidik hanya visual; pemindaian tetap seluruh frame. */}
                <div className="pointer-events-none absolute inset-0 grid place-items-center">
                  <div className="relative h-[28%] w-[78%] max-w-sm rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,.35)]">
                    {["left-0 top-0 border-l-4 border-t-4 rounded-tl-2xl", "right-0 top-0 border-r-4 border-t-4 rounded-tr-2xl", "left-0 bottom-0 border-l-4 border-b-4 rounded-bl-2xl", "right-0 bottom-0 border-r-4 border-b-4 rounded-br-2xl"].map((c) => (
                      <span key={c} className={cn("absolute size-7 border-white", c)} />
                    ))}
                  </div>
                </div>
                {scanFeedback ? (
                  <div className="absolute inset-x-0 top-24 z-10 flex justify-center px-4">
                    <div className="flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold shadow-lg">
                      <CheckCircle2 className="size-4" />
                      {scanFeedback}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="shrink-0 rounded-t-[20px] bg-white px-4 pt-3 text-slate-900 pb-[max(env(safe-area-inset-bottom),14px)]">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Sesi ini · <span className="text-slate-900">{n} nomor</span>
                  </p>
                  {n > 0 ? (
                    <button
                      type="button"
                      onClick={() => setShowList((v) => !v)}
                      className="text-xs font-semibold text-[#35548a]"
                    >
                      {showList ? "Ringkas" : "Lihat semua"}
                    </button>
                  ) : null}
                </div>
                {n === 0 ? (
                  <p className="py-2 text-sm text-slate-500">Arahkan kamera ke barcode nomor seri…</p>
                ) : (
                  <div
                    className={cn(
                      "mt-2 flex gap-1.5",
                      showList ? "max-h-40 flex-wrap overflow-y-auto" : "overflow-x-auto"
                    )}
                  >
                    {[...scannedList].reverse().map((sn, ri) => {
                      const i = scannedList.length - 1 - ri
                      return (
                        <span
                          key={sn}
                          className={cn(
                            "flex shrink-0 items-center gap-1 rounded-lg py-1 pl-2.5 pr-1 font-mono text-xs font-semibold",
                            ri === 0 ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200" : "bg-slate-100 text-slate-700"
                          )}
                        >
                          {sn}
                          <button
                            type="button"
                            aria-label={`Hapus ${sn}`}
                            onClick={() => removeScannedAt(i)}
                            className="grid size-5 place-items-center rounded text-slate-400 active:bg-slate-200"
                          >
                            <X className="size-3" />
                          </button>
                        </span>
                      )
                    })}
                  </div>
                )}
                <Button
                  type="button"
                  size="lg"
                  className="mt-3 w-full"
                  disabled={n === 0}
                  onClick={handleSelesai}
                >
                  {n > 0 ? `Selesai · masukkan ${n}` : "Selesai"}
                </Button>
              </div>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
