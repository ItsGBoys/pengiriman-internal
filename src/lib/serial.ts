// Format nomor seri Panasonic: YY M W L SSSSS (10 karakter)
// YY = tahun, M = bulan 1..9 atau O/N/D, W = minggu 1..5, L = lini, SSSSS = urutan.
const SERIAL_RE = /^\d{2}[1-9OND][1-5]\d\d{5}$/

export function isValidSerial(s: string): boolean {
  return SERIAL_RE.test(s)
}

/** Ambil nomor seri valid dari teks hasil scan; kandidat valid terakhir menang. */
export function extractStrictSerial(raw: string): string | null {
  const compact = raw.toUpperCase().replace(/[^0-9A-Z]/g, "")
  for (let i = compact.length - 10; i >= 0; i--) {
    const candidate = compact.slice(i, i + 10)
    if (isValidSerial(candidate)) return candidate
  }
  return null
}

export function toUpper(s: string): string {
  return s.toUpperCase()
}
