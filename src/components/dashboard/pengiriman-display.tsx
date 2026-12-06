export type DetailJumlahRow = { jumlah: number | null }

export type PengirimanListRow = {
  id: string
  tanggal_pengiriman: string
  toko_tujuan: string | null
  nomor_do: string | null
  nomor_kendaraan: string | null
  nama_supir_vendor: string | null
  detail_pengiriman: DetailJumlahRow[] | null
}

export function formatTanggalPengiriman(isoOrDate: string) {
  const d = new Date(
    isoOrDate.includes("T") ? isoOrDate : `${isoOrDate}T12:00:00`
  )
  if (Number.isNaN(d.getTime())) return isoOrDate
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

export function sumDetailJumlah(row: { detail_pengiriman: DetailJumlahRow[] | null }) {
  const details = row.detail_pengiriman
  if (!details?.length) return 0
  return details.reduce((acc, d) => acc + (Number(d.jumlah) || 0), 0)
}
