"use client"

import { useEffect, useRef, type RefObject } from "react"
import { createBurstDetector } from "@/lib/scanner-burst"

function isTextField(el: Element | null): boolean {
  if (!el) return false
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true
  if (el instanceof HTMLInputElement) {
    return !["button", "checkbox", "radio", "submit", "reset", "file"].includes(el.type)
  }
  return (el as HTMLElement).isContentEditable === true
}

/**
 * Menangkap tembakan alat scan eksternal (bekerja seperti keyboard).
 * - Di kotak scan (`captureRef`): Enter selalu dianggap satu scan (ketik manual juga boleh).
 * - Di luar kolom teks: hanya rangkaian ketikan sangat cepat yang dianggap scan.
 * - Saat kolom teks lain fokus: tidak dibelokkan.
 */
export function useExternalScanner(opts: {
  enabled: boolean
  onScan: (value: string, viaBurst: boolean) => void
  captureRef: RefObject<HTMLInputElement>
}): void {
  const onScanRef = useRef(opts.onScan)
  onScanRef.current = opts.onScan
  const { enabled, captureRef } = opts

  useEffect(() => {
    if (!enabled) return
    const detect = createBurstDetector()
    function onKeyDown(ev: KeyboardEvent) {
      const active = document.activeElement
      const capture = captureRef.current
      const inCaptureBox = !!capture && active === capture
      const res = detect({
        key: ev.key,
        time: ev.timeStamp || performance.now(),
        inTextField: !inCaptureBox && isTextField(active),
        inCaptureBox,
      })
      if (res.kind !== "scan") return
      ev.preventDefault()
      const value = inCaptureBox && capture ? capture.value || res.value : res.value
      onScanRef.current(value, res.viaBurst)
    }
    window.addEventListener("keydown", onKeyDown, true)
    return () => window.removeEventListener("keydown", onKeyDown, true)
  }, [enabled, captureRef])
}
