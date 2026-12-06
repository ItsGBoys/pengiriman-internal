export type KeyEvt = {
  key: string
  time: number
  inTextField: boolean
  inCaptureBox: boolean
}

export type BurstResult =
  | { kind: "none" }
  | { kind: "scan"; value: string; viaBurst: boolean }

/**
 * Alat scan Bluetooth/USB "mengetik" sangat cepat lalu menekan Enter.
 * Ketikan cepat di luar kolom teks = tembakan alat. Di kotak scan, Enter selalu diterima.
 */
export function createBurstDetector(opts?: { maxGapMs?: number; minLength?: number }) {
  const maxGapMs = opts?.maxGapMs ?? 35
  const minLength = opts?.minLength ?? 8
  let buffer = ""
  let lastTime = -Infinity
  let allFast = true

  const reset = () => {
    buffer = ""
    allFast = true
  }

  return function detect(e: KeyEvt): BurstResult {
    if (e.inTextField) {
      reset()
      lastTime = e.time
      return { kind: "none" }
    }
    const gap = e.time - lastTime
    lastTime = e.time

    if (e.key === "Enter") {
      const value = buffer
      const fast = allFast && value.length >= minLength
      reset()
      if (!value) return { kind: "none" }
      if (e.inCaptureBox) return { kind: "scan", value, viaBurst: fast }
      if (fast) return { kind: "scan", value, viaBurst: true }
      return { kind: "none" }
    }
    if (e.key.length !== 1) return { kind: "none" }

    if (buffer && gap > maxGapMs) {
      if (e.inCaptureBox) allFast = false
      else reset()
    }
    buffer += e.key
    return { kind: "none" }
  }
}
