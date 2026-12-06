let ctx: AudioContext | null = null

function beep(ok: boolean) {
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = ok ? 1200 : 300
    gain.gain.value = 0.15
    osc.connect(gain)
    gain.connect(ctx.destination)
    const now = ctx.currentTime
    osc.start(now)
    osc.stop(now + (ok ? 0.08 : 0.2))
  } catch {
    /* audio tidak didukung */
  }
}

/** Bunyi + getar singkat setiap scan; pola berbeda untuk error. */
export function scanFeedback(ok: boolean): void {
  if (typeof window === "undefined") return
  try {
    navigator.vibrate?.(ok ? 40 : [80, 60, 80])
  } catch {
    /* getar tidak didukung */
  }
  beep(ok)
}
