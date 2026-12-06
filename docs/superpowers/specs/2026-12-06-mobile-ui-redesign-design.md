# Desain ulang UI/UX untuk HP — Pengiriman Internal

Tanggal: 2026-12-06
Status: menunggu persetujuan
Prototipe acuan (private): https://claude.ai/artifact/UuQDuZLLzQNiwn92kRXBLh
— artboard `Prototipe` (staf), `PrototipeManajer` (manajer), `GayaBiruNavy` (gaya warna).

## 1. Maksud dan alasan

Staf (lapangan) dan manajer sama-sama memakai aplikasi lewat **browser HP**. Tampilan sekarang
"berantakan" di HP: halaman panjang, tombol penting tersebar (Simpan di paling bawah, pesan di
paling atas, tombol Scan tersembunyi), tabel terpotong. Pemilik ingin tampilan **compact** dan
**tidak perlu mencari-cari**: semua yang penting terlihat di satu tempat.

## 2. Tujuan, bukan tujuan, anti-tujuan

**Tujuan**
- Halaman input staf muat di satu layar HP: bagian atas dan bawah diam, hanya daftar tipe yang di-scroll.
- Scan bisa dengan **kamera HP** atau **alat scan eksternal** (Bluetooth, bekerja seperti keyboard),
  dan nomor yang discan selalu terlihat.
- Manajer bisa memantau hari ini, mencari pengiriman (termasuk lewat nomor seri), melihat detail,
  dan membuka rekap + export dari HP.
- Satu gaya visual seragam: **Navy redup**.
- Semua isian teks otomatis **HURUF BESAR**.

**Bukan tujuan**
- Mengubah skema database, fungsi `submit_pengiriman_staff`, atau aturan bisnis penyimpanan.
- Pengecekan duplikat lintas pengiriman (barang yang discan langsung berangkat; tidak ada kasus
  nomor seri yang sama dikirim dua kali).
- Aplikasi native / PWA.

**Anti-tujuan** (gagal walau "jalan")
- Logika yang sudah teruji rusak: simpan via RPC, backup offline + kirim ulang, realtime dashboard,
  export Excel/PDF.
- Alat scan eksternal mengetik nyasar ke kolom lain (mis. nama toko) atau keyboard HP terus muncul
  menutupi layar saat mode alat scan.
- Manajer melihat atau mengurus **status pengiriman** — di perusahaan ini itu bukan tugas manajer.

## 3. Batasan

- Next.js 14 App Router, Tailwind 3, komponen shadcn (Radix) yang sudah ada, Supabase. Tidak
  menambah library UI baru.
- Target utama layar HP lebar 360–430 px; harus tetap layak di laptop.
- Tombol/area sentuh minimal 44 px.
- Data nyata bisa besar (rekap mengambil sampai 8000 baris, daftar 500).

## 4. Pendekatan

| Opsi | Inti | Kenapa |
|------|------|--------|
| **1. Rombak di atas fondasi yang ada (dipilih)** | Ganti token tema, tambah beberapa komponen layout, susun ulang halaman; logika data dipertahankan | Risiko terkecil, tanpa dependensi baru, logika teruji tidak disentuh |
| 2. Ganti library UI (Mantine/NextUI) | Tulis ulang semua komponen | Mahal, bundle membesar, belum tentu sesuai prototipe |
| 3. Halaman HP terpisah (`/m/...`) | Tampilan lama tetap untuk laptop | Semua fitur dirawat dua kali; semua pengguna memakai HP |

Pemilik menyerahkan pilihan ke builder dengan syarat "rapih, cepat, aman" → **Opsi 1**.

## 5. Gaya visual (diputuskan pemilik: "Navy redup")

Token (ganti nilai variabel CSS di `src/app/globals.css`, mode terang; mode gelap tidak dipakai):

| Peran | Nilai |
|-------|-------|
| Latar halaman | `#f3f5f8` |
| Kartu | `#ffffff`, tanpa garis tepi, `box-shadow: 0 4px 14px rgba(15,23,42,.06)`, radius 16 px |
| Primer (header, tombol utama, chip aktif) | `#24395c` |
| Aksen (grafik, ikon, garis tipe aktif) | `#35548a`; latar aksen lembut `#e3e9f3` |
| Teks | `#0f172a`; teks sekunder `#475569`; redup `#64748b` |
| Garis/kolom isian | `#d5dbe5`, radius 12 px |
| Sukses | latar `#ecfdf5`, garis `#a7f3d0`, teks `#065f46` |
| Error | latar `#fef2f2`, garis `#fecaca`, teks `#991b1b` |

- Font: **Plus Jakarta Sans** (via `next/font/google`, menggantikan Inter); angka memakai `tabular-nums`.
- Header: blok navy, teks putih, sudut bawah melengkung 22 px.
- Menu bawah manajer: ikon + label, item aktif berlatar kapsul `#e3e9f3`.
- Bottom sheet (konfirmasi, pilih tipe, export): latar gelap transparan, panel putih radius atas 20 px.

## 6. Staf — halaman `/input`

Mengikuti artboard `Prototipe`.

**Struktur layar (tinggi penuh `100dvh`, tidak ada scroll halaman):**
1. **Header navy** (diam): judul "Input pengiriman", nama + peran, pengalih **Kamera / Alat scan**,
   dan tombol ikon **logout** di paling kanan (konfirmasi dulu jika form berisi data).
2. **Banner backup** (jika ada pengiriman tertunda di `localStorage`): pesan + tombol "Kirim ulang".
3. **Info pengiriman** (diam):
   - Terbuka saat ada yang kosong: Toko, Nomor DO, No. kendaraan, Supir/vendor, Catatan (opsional, bisa dilipat).
   - Setelah 4 kolom wajib terisi muncul tombol "Info lengkap, lipat"; terlipat → satu baris ringkasan + tombol **Ubah**.
4. **Kotak scan alat** (diam, hanya di mode Alat scan): label "Siap menerima scan → TIPE AKTIF".
5. **Pesan** sukses/error (diam, tepat di bawah info/kotak scan).
6. Judul "BARANG · N TIPE" + tombol **+ Tipe** (diam).
7. **Daftar kartu tipe** (satu-satunya area scroll). Tiap kartu: kode, keterangan (front/top load +
   posisi stiker), jumlah unit, target opsional (`18/20` + bar progres), tombol **Scan pakai kamera**
   (mode kamera) atau **Jadikan tujuan scan** (mode alat, kartu tidak aktif), tautan
   "Lihat N nomor seri" → daftar dengan nomor urut, yang terbaru di atas dan disorot, tombol hapus per nomor.
   Tombol × hapus tipe. Target maksimal diatur lewat kolom kecil "Target (opsional)" di kartu.
8. **Footer** (diam): Total unit + tombol **Simpan pengiriman**.

**Alur simpan:** Simpan → validasi (pesan error spesifik, info dibuka otomatis jika kurang) →
bottom sheet ringkasan (toko, DO, kendaraan, supir, unit per tipe, total) → "Ya, simpan" →
RPC seperti sekarang → layar sukses ("Pengiriman tersimpan", ringkasan, tombol "Input pengiriman baru").
Gagal jaringan → perilaku backup yang ada sekarang dipertahankan.

**Tambah tipe:** bottom sheet daftar tipe (dikelompokkan Front load / Top load), tipe yang sudah
dipakai disembunyikan; tipe baru otomatis jadi tipe aktif. Form baru dimulai **tanpa tipe**, dengan
ajakan "Ketuk + Tipe untuk mulai". Daftar tipe = konstanta `TIPE_MESIN` yang ada.

**Scanner kamera** (`BarcodeScanner.tsx`, logika baca tetap): layar penuh, tombol Tutup, label
tipe + posisi stiker, bingkai bidik visual (pemindaian tetap seluruh frame), toast "✓ nomor terbaca",
panel bawah: jumlah sesi ini + chip nomor + tombol "Selesai · masukkan N". Tombol senter hanya
ditampilkan jika kamera mendukung `torch`.

**Alat scan eksternal:**
- Mode dipilih manual lewat pengalih (diingat per perangkat di `localStorage`) **atau** otomatis:
  rangkaian ketikan sangat cepat (jeda antar karakter < ~35 ms, ≥ 8 karakter) diakhiri Enter, saat
  fokus **tidak** berada di kolom teks lain → dianggap tembakan alat; mode pindah ke Alat scan dan
  nomor masuk ke tipe aktif.
- Kotak scan memakai `inputMode="none"` di mode alat agar keyboard HP tidak muncul; fokus
  dikembalikan ke kotak scan setelah tiap scan / setelah memilih tipe.
- Jika fokus sedang di kolom info/catatan, ketikan cepat **tidak** dibelokkan.
- Tiap scan: validasi format + duplikat dalam form + batas target → pesan hijau/merah, nomor
  muncul paling atas dengan sorotan, **getar** (`navigator.vibrate`) dan **bunyi beep** pendek (Web Audio);
  bunyi beda untuk error.
- Belum ada tipe → pesan "Pilih tipe dulu sebelum scan".

**Validasi nomor seri** (satu fungsi bersama untuk kamera, alat, dan ketik manual): format
`YY M W L SSSSS` seperti `extractStrictSerial` di `BarcodeScanner.tsx`. Ketik manual sekarang juga
divalidasi format (sebelumnya tidak).

**Huruf besar:** semua kolom teks memakai `autoCapitalize="characters"` dan nilainya di-`toUpperCase()`
saat diketik (sesuai yang disimpan RPC).

## 7. Manajer — `/dashboard/*`

Mengikuti artboard `PrototipeManajer`. Layout bersama: header navy (judul, subjudul, aksi kanan),
konten scroll, **menu bawah** 3 tab: Dashboard · Pengiriman · Rekap. Di layar ≥ `md` menu pindah
ke sidebar kiri, konten dibatasi lebar ~ 720 px di tengah.

**Status pengiriman dihapus dari UI manajer**: badge status, filter status, tombol "Tandai sampai"
(daftar & detail). Kolom DB tidak diubah.

- **Logout manajer**: tombol ikon di header halaman Dashboard (sebelah lencana Live); di laptop juga di bagian bawah sidebar.
- **Dashboard** (`/dashboard`): subjudul tanggal hari ini, lencana "Live" (realtime yang ada tetap).
  3 angka hari ini (pengiriman, unit, toko), kartu **Unit per tipe hari ini** (bar horizontal),
  daftar pengiriman hari ini (kartu: toko, DO · kendaraan · jam, total unit) → detail. "Lihat semua" → Pengiriman.
- **Pengiriman** (`/dashboard/daftar-pengiriman`): kotak cari (toko, DO, kendaraan, supir, **nomor seri**),
  chip periode Hari ini / 7 hari / Bulan ini / Pilih tanggal (memunculkan dua input tanggal).
  Ringkasan "N pengiriman · X unit". Kartu seperti dashboard; hasil cari nomor seri menampilkan
  baris hijau "No. seri … · TIPE". Cari nomor seri (≥ 5 karakter) = query `nomor_seri` (ilike) →
  `detail_pengiriman` → `pengiriman`, digabung dengan hasil cari teks biasa. Batas ambil data tetap seperti sekarang.
- **Detail** (`/dashboard/daftar-pengiriman/[id]`): header dengan tombol kembali, judul toko, subjudul DO.
  Grid info (tanggal+jam, DO, kendaraan, supir, total unit, jumlah tipe, catatan jika ada).
  Kotak cari nomor seri di pengiriman ini. Per tipe: kartu yang bisa dibuka/tutup, nomor seri dalam
  2 kolom; saat mencari, hanya yang cocok yang tampil dan disorot.
- **Rekap** (`/dashboard/rekap`): tombol **Export** di header → bottom sheet Excel / PDF (fungsi export
  yang ada dipakai apa adanya). Pemilih periode: chip bulan + tahun (pakai select bulan/tahun yang ada,
  ditata ulang) dan rentang tanggal opsional. 4 angka (grid 2×2), grafik Unit per hari (bar),
  Tren per minggu (garis), Top 5 toko (bar horizontal, menggantikan pie agar terbaca di HP),
  tabel ringkas Harian/Mingguan (tab) dengan kolom Periode · Trip · Unit · Toko. Grafik tetap Recharts.

## 8. Lain-lain

- **Login** (`/login`): ditata ulang dengan gaya yang sama (logo/judul di blok navy, kartu form).
- **Halaman akar dan middleware**: tidak berubah.
- **Aksesibilitas**: tombol ikon punya `aria-label`; kontras teks ≥ 4.5:1 sesuai token di atas.
- README bagian fitur disesuaikan seperlunya.

## 9. Yang diserahkan ke builder

- Pembagian komponen (mis. `MobileHeader`, `BottomNav`, `BottomSheet`, `TypeCard`, `SerialList`,
  hook `useExternalScanner`, util `serial.ts`) dan pemecahan `input/page.tsx` yang 800 baris.
- Detail angka ambang deteksi alat scan (diuji dengan ketikan manual vs. simulasi).
- Ikon memakai `lucide-react` yang sudah terpasang.
- Penanganan state kosong / loading / error di tiap halaman, mengikuti gaya kartu.

## 10. Keputusan yang diambil builder (bukan dari pemilik) — mohon dicek

1. Opsi 1 (rombak di fondasi yang ada).
2. Tampilan laptop: konten di tengah, menu manajer jadi sidebar.
3. **Catatan**, **target maksimal per tipe**, dan **banner kirim ulang backup** dipertahankan walau tidak ada di prototipe.
4. Form input dimulai tanpa tipe (bukan satu kartu kosong).
5. Ketik manual nomor seri kini divalidasi format yang sama dengan scanner.
6. Pie chart Top toko diganti bar horizontal.
7. Tambahan dari Claude yang sudah dilihat pemilik di prototipe: grafik unit per tipe di dashboard, cari pakai nomor seri.
8. Simpan tetap navy (bukan hijau); hijau hanya untuk pesan sukses.
9. Logout staf: ikon di header (dengan konfirmasi bila form berisi). Logout manajer: ikon di header Dashboard.
