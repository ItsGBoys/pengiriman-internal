export type Period = "today" | "7d" | "month" | "custom"

function ymd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

/** Rentang tanggal (YYYY-MM-DD, inklusif) untuk chip periode, menurut zona waktu lokal. */
export function periodRange(
  p: Period,
  today: Date,
  custom?: { from: string; to: string }
): { from: string; to: string } {
  const to = ymd(today)
  if (p === "today") return { from: to, to }
  if (p === "7d") {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)
    return { from: ymd(start), to }
  }
  if (p === "month") return { from: ymd(new Date(today.getFullYear(), today.getMonth(), 1)), to }
  return { from: custom?.from ?? "", to: custom?.to ?? "" }
}
