# Sistem Manajemen Pengiriman Produk Elektronik

Aplikasi web internal untuk mendukung proses distribusi mesin cuci merek Panasonic: pencatatan nomor seri terdigitalisasi, pemindaian barcode di lapangan, dan pemantauan agregat oleh manajemen di kantor. Dokumen ini disusun sebagai **outliner** materi skripsi dan sekaligus panduan teknis proyek.

---

## 1. Deskripsi Proyek

### 1.1 Latar belakang masalah yang diselesaikan

Perusahaan bergerak dalam distribusi produk elektronik khususnya mesin cuci Panasonic. Secara historis, **pencatatan nomor seri dilakukan secara manual** (misalnya lembar kerja Excel) di lingkungan gudang atau di samping kendaraan pengiriman. Dalam praktik operasional, **satu unit mobil pengangkut dapat memuat sekitar 150 unit** mesin cuci dengan **berbagai tipe**, sementara **volume harian dapat mencapai 20 mobil atau lebih**, sehingga **estimasi beban entri mencapai ribuan pemindaian atau pencatatan per hari** (orde **±3000**). Pola kerja tersebut rentan terhadap **kesalahan manusia** (salah ketik, duplikasi, kelalaian), **keterlambatan visibilitas data** di kantor pusat, serta **sulitnya audit** ketika data tersebar di berkas lokal.

### 1.2 Tujuan sistem

1. **Mengotomatisasi** pencatatan nomor seri melalui pemindaian barcode pada stiker kemasan.  
2. **Memvalidasi format** nomor seri sesuai aturan bisnis (10 karakter: tahun 2 digit, bulan 1 karakter, minggu, lini, dan 5 digit urutan).  
3. **Menyentralikan data** pada basis data terstruktur dengan autentikasi dan pemisahan hak akses.  
4. **Menyediakan dasbor dan rekap** agar manajer dapat memantau aktivitas pengiriman secara **kontinyu** (termasuk pembaruan **realtime** pada dasbor utama).

### 1.3 Manfaat sistem

| Aspek | Manfaat |
|--------|---------|
| Operasional | Mengurangi waktu entri manual dan beban kognitif staf di lapangan. |
| Kualitas data | Validasi format dan pengecekan duplikasi pada sisi aplikasi menekan human error. |
| Manajemen | Agregasi harian/mingguan/bulanan, visualisasi grafik, serta ekspor PDF/Excel untuk pelaporan. |
| Keamanan | Akses berbasis peran (staf vs. manajer) melalui middleware Next.js dan kebijakan Supabase. |

---

## 2. Arsitektur Sistem

### 2.1 Gambaran umum

Sistem dirancang sebagai **aplikasi web** berbasis **Next.js 14 (App Router)**. Lapisan klien menangani antarmuka dan pemindaian kamera. Barcode dibaca langsung di peramban oleh **html5-qrcode** (decoder berbasis ZXing, memakai `BarcodeDetector` bawaan peramban bila tersedia) pada **seluruh frame** kamera. Lapisan backend bersifat **Backend-as-a-Service** dengan **Supabase** (PostgreSQL, autentikasi, Realtime).

### 2.2 Diagram arsitektur (ASCII)

```
                    ┌─────────────────────────────────────────┐
                    │              Pengguna                    │
                    │   Staf (gudang/truk)  │  Manajer (kantor) │
                    └───────────┬─────────────┬────────────────┘
                                │             │
                                ▼             ▼
                    ┌───────────────────────────────────────────┐
                    │     Next.js 14 — App Router (Vercel)      │
                    │  ┌─────────────┐    ┌──────────────────┐   │
                    │  │ /input      │    │ /dashboard/*     │   │
                    │  │ Kamera +    │    │ Realtime + Rekap │   │
                    │  │ html5-qrcode│    │ Recharts, PDF/XLS│   │
                    │  └──────┬──────┘    └────────┬─────────┘   │
                    └─────────┼─────────────────────┼────────────┘
                              │  HTTPS (REST/RT)    │
                              ▼                     ▼
                    ┌───────────────────────────────────────────┐
                    │              Supabase                        │
                    │  • Auth (sesi, JWT)                        │
                    │  • PostgreSQL (pengiriman, detail, NS)      │
                    │  • Realtime (channel dashboard)             │
                    │  • RPC: submit_pengiriman_staff           │
                    └───────────────────────────────────────────┘
```

### 2.3 Tech stack dan justifikasi

| Teknologi | Peran | Justifikasi |
|-----------|--------|-------------|
| **Next.js 14 (App Router)** | Framework full-stack React, routing, middleware | SSR/CSR fleksibel, proteksi rute server-side, ekosistem matang untuk produksi. |
| **Supabase (PostgreSQL + Auth + Realtime)** | Basis data, autentikasi, langganan perubahan data | Mengurangi beban operasi DB sendiri; RLS dapat dikonfigurasi di proyek; Realtime mendukung dasbor “hidup”. |
| **html5-qrcode + ZXing** | Dekode barcode (Code 128, EAN, UPC, Code 39/93, ITF, Codabar, QR) langsung dari kamera | Perpustakaan stabil untuk berbagai format; berjalan sepenuhnya di klien tanpa model tambahan, dan memakai `BarcodeDetector` bawaan peramban bila didukung. |
| **Tailwind CSS + shadcn/ui (Radix)** | Styling dan komponen UI | Pengembangan UI konsisten, aksesibilitas dasar melalui primitif Radix. |
| **Vercel** | Hosting dan CI/CD untuk Next.js | Integrasi native dengan Next.js; HTTPS dan penyebaran global. |

---

## 3. Fitur Sistem

### 3.1 Role-based access control (Staf & Manajer)

- Autentikasi melalui **Supabase Auth**.  
- Tabel **`profiles`** menyimpan **`role`**: `staff` atau `manager`.  
- **Middleware** Next.js (`src/middleware.ts`): rute `/input` hanya untuk **staf**; rute `/dashboard` dan anaknya hanya untuk **manajer**. Pengguna tanpa profil atau peran tidak valid diarahkan ke halaman login atau root.

### 3.2 Modul input pengiriman (tampilan HP)

- Satu layar setinggi layar HP: header, info pengiriman (toko, DO, kendaraan, supir, catatan opsional), lalu daftar **tipe barang** — hanya daftar tipe yang bisa di-scroll; tombol **Simpan pengiriman** selalu terlihat di bawah.
- Info yang sudah lengkap bisa dilipat menjadi satu baris ringkasan.
- Form dimulai tanpa tipe; **+ Tipe** membuka daftar tipe (Front load / Top load). Tiap tipe punya target opsional (mis. `18/20` + bar progres) dan daftar nomor seri dengan nomor terbaru di atas dan disorot.
- Semua kolom teks otomatis HURUF BESAR (kecuali email dan kata sandi di halaman login).
- Penyimpanan melalui **RPC** `submit_pengiriman_staff` agar header, detail, dan nomor seri tersimpan dalam **satu transaksi**. Bila gagal (mis. sinyal hilang), data dibackup di perangkat dan bisa **Kirim ulang**.

### 3.3 Sistem scan barcode

- Dua mode, dipilih lewat pengalih **Kamera / Alat** di header (diingat per perangkat):
  - **Kamera** — layar penuh (`src/components/input/BarcodeScanner.tsx`, **html5-qrcode**), membaca dari **seluruh frame** kamera belakang; bingkai bidik hanya panduan visual. Banyak nomor per sesi, lalu **Selesai · masukkan N**. Tombol senter muncul bila kamera mendukung.
  - **Alat scan** — alat scan eksternal (Bluetooth/USB) yang bekerja seperti keyboard. Nomor masuk ke tipe yang sedang menjadi **tujuan scan**; keyboard HP tidak muncul. Tembakan alat (ketikan sangat cepat diakhiri Enter) juga terdeteksi otomatis dan memindah mode ke Alat scan.
- Semua jalur (kamera, alat, ketik manual) memakai validasi yang sama: format nomor seri Panasonic (10 karakter: tahun, bulan, minggu, lini, urutan) dan tolak duplikat dalam satu pengiriman. Tiap scan memberi getar + bunyi beep (bunyi berbeda bila ditolak).

### 3.4 Dasbor realtime manajer

- Navigasi manajer: menu bawah di HP (Dashboard · Pengiriman · Rekap), sidebar di layar lebar.
- Halaman **`/dashboard`**: angka **hari ini** (pengiriman, unit, toko), unit per tipe hari ini, dan daftar pengiriman hari ini.
- **Supabase Realtime**: kanal `dashboard-pengiriman` memicu **refresh** saat ada perubahan (lencana **Live**).

### 3.5 Manajemen data pengiriman

- **`/dashboard/daftar-pengiriman`**: cari toko, DO, kendaraan, supir, atau **nomor seri** (≥ 5 karakter), filter periode Hari ini / 7 hari / Bulan ini / Pilih tanggal.
- **`/dashboard/daftar-pengiriman/[id]`**: detail per pengiriman, nomor seri per tipe, dan pencarian nomor seri di dalam pengiriman (traceability).
- Status pengiriman tidak ditampilkan di UI manajer (kolom database tidak diubah).

### 3.6 Rekap & analitik

- **`/dashboard/rekap`**: pilih bulan/tahun dan rentang tanggal opsional; grafik unit per hari dan tren mingguan (**Recharts**), Top 5 toko, tabel Harian/Mingguan, serta tombol **Export** ke **Excel** (SheetJS / xlsx) dan **PDF** (jsPDF).

---

## 4. Struktur Database

> **Catatan:** Migrasi repositori (`supabase/migrations/`) mengasumsikan keberadaan tabel inti **`pengiriman`** dan **`detail_pengiriman`**. Skrip menambahkan kolom, membuat **`nomor_seri`**, dan fungsi **`submit_pengiriman_staff`**. Definisi lengkap tabel induk dapat disesuaikan dengan kebijakan RLS di proyek Supabase Anda.

### 4.1 Tabel `profiles`

| Field (konseptual) | Penjelasan |
|--------------------|------------|
| `id` | UUID, mengacu pada pengguna Supabase Auth (`auth.users`). |
| `role` | Teks: `staff` atau `manager`; menentukan akses rute aplikasi. |

### 4.2 Tabel `pengiriman`

| Field (digunakan RPC) | Penjelasan |
|------------------------|------------|
| `id` | UUID, primary key header pengiriman. |
| `toko_tujuan` | Nama/cabang toko penerima. |
| `nomor_kendaraan` | Identitas armada pengiriman. |
| `tanggal_pengiriman` | Tanggal kejadian (tipe `date`). |
| `catatan` | Teks opsional (ditambahkan migrasi jika belum ada). |
| `status` | Misalnya `dalam_perjalanan` (nilai default saat insert RPC). |

### 4.3 Tabel `detail_pengiriman`

| Field | Penjelasan |
|-------|------------|
| `id` | UUID, primary key baris detail. |
| `pengiriman_id` | Foreign key ke `pengiriman.id`. |
| `tipe_mesin` | Kode tipe mesin cuci (kolom ditambahkan migrasi bila perlu). |
| `jumlah` | Jumlah unit pada baris tersebut (diset RPC sesuai panjang array serial). |

### 4.4 Tabel `nomor_seri`

| Field | Penjelasan |
|-------|------------|
| `id` | UUID. |
| `detail_pengiriman_id` | Foreign key ke `detail_pengiriman.id`, **ON DELETE CASCADE**. |
| `nomor_seri` | Teks 10 karakter (setelah normalisasi/validasi di aplikasi). |

### 4.5 Relasi antar tabel

```
pengiriman (1) ──< (N) detail_pengiriman (1) ──< (N) nomor_seri
      ▲
      │ (profil pengguna terpisah)
profiles.id → auth.users
```

### 4.6 Field penting lainnya

- **`submit_pengiriman_staff`**: parameter `p_details` berbentuk **JSON array** `{ "tipe": string, "serials": string[] }[]`; fungsi melakukan validasi, insert bertingkat, dan mengembalikan **`uuid`** header pengiriman.

---

## 5. Alur Sistem (Flow)

### 5.1 Login & autentikasi

1. Pengguna mengakses aplikasi → tanpa sesi diarahkan ke **`/login`**.  
2. Setelah login sukses, halaman **`/`** membaca **`profiles.role`**: manajer ke **`/dashboard`**, staf ke **`/input`**.  
3. Middleware memvalidasi sesi dan peran pada setiap akses ke `/dashboard` dan `/input`.

### 5.2 Input pengiriman & scan barcode

1. Staf mengisi info pengiriman dan menambah **tipe mesin** lewat **+ Tipe**.  
2. Nomor seri masuk lewat **kamera**, **alat scan eksternal**, atau ketik manual.  
3. Aplikasi memvalidasi format, duplikasi lintas tipe, dan target per tipe pada setiap scan.  
4. **Simpan pengiriman** → ringkasan untuk dicek → **Ya, simpan** memanggil RPC **`submit_pengiriman_staff`** → layar "Pengiriman tersimpan" dengan tombol **Input pengiriman baru**.

### 5.3 Monitoring manajer

1. Manajer membuka **`/dashboard`**; data diambil dari Supabase dan diperbarui saat ada event Realtime.  
2. Drill-down ke daftar dan detail pengiriman sesuai kebutuhan operasional.

### 5.4 Ekspor data

1. Pada **`/dashboard/rekap`**, manajer memilih periode (tahun/bulan).  
2. Sistem menghitung agregat di klien dari dataset yang diambil (dengan batas fetch yang dikonfigurasi di kode).  
3. Pengguna dapat mengunduh **PDF** atau **Excel** hasil ringkasan/analitik.

---

## 6. Implementasi Pemindaian Barcode

### 6.1 Dekode barcode

`BarcodeScanner` membuka kamera belakang melalui **html5-qrcode** (12 fps, seluruh frame) dengan format Code 128, EAN-13/8, UPC-A/E, Code 39/93, ITF, Codabar, dan QR. Bila peramban mendukung, `BarcodeDetector` bawaan dipakai untuk dekode yang lebih cepat; selain itu dipakai ZXing.

### 6.2 Validasi nomor seri

Teks hasil baca dibersihkan dari karakter non-alfanumerik, lalu dicari kandidat 10 karakter dengan format `YY M W L SSSSS`:

| Bagian | Aturan |
|--------|--------|
| `YY` | 2 digit tahun |
| `M` | bulan `1`–`9` atau `O`/`N`/`D` |
| `W` | minggu `1`–`5` |
| `L` | 1 digit lini produksi |
| `SSSSS` | 5 digit urutan |

Kandidat valid terakhir yang dipilih, agar prefix/suffix tambahan pada barcode diabaikan. Nomor seri yang sudah ada di sesi scan tidak ditambahkan dua kali.

### 6.3 Catatan riwayat

Versi awal memakai detektor **YOLOv8** (ONNX Runtime Web) untuk mencari area stiker sebelum dekode. Pendekatan ini sudah dihapus: pemindaian seluruh frame dengan validasi format yang ketat lebih cepat dan cukup akurat di lapangan, tanpa perlu mengunduh model.

---

## 7. Cara Instalasi & Setup

### 7.1 Prerequisites

- **Node.js** (disarankan LTS) dan **npm**.  
- Akun **Supabase** dengan proyek PostgreSQL.  
- Akun **Vercel** (opsional, untuk deployment).

### 7.2 Clone & instal dependensi

```bash
git clone <url-repositori>
cd pengiriman-internal
npm install
```

### 7.3 Setup Supabase (skema SQL)

1. Buat tabel **`profiles`** (minimal kolom `id`, `role`) terhubung ke pengguna.  
2. Pastikan tabel **`pengiriman`** dan **`detail_pengiriman`** memenuhi kebutuhan RPC (lihat migrasi).  
3. Jalankan isi berkas **`supabase/migrations/20260404140000_submit_pengiriman_staff.sql`** di **SQL Editor** Supabase (atau `supabase db push`).  
4. Konfigurasi **Row Level Security** dan kebijakan sesuai kebijakan perusahaan.  
5. Aktifkan **Realtime** pada tabel yang dilanggan di dasbor (mis. `pengiriman` / terkait).

### 7.4 Environment variables

Buat berkas **`.env.local`** di root proyek:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

> Jangan mengunggah kunci rahasia ke repositori publik.

### 7.5 Menjalankan lingkungan pengembangan

```bash
npm run dev
```

Buka `http://localhost:3000`. Akses kamera untuk pemindaian memerlukan HTTPS atau `localhost`.

Tes unit (validasi nomor seri, logika form, deteksi alat scan, periode, agregasi rekap):

```bash
npm test
```

### 7.6 Deployment ke Vercel

1. Hubungkan repositori ke **Vercel**.  
2. Set environment variables yang sama seperti `.env.local`.  
3. Deploy.

---

## 8. Rencana Pengembangan

1. **Peningkatan keterbacaan** pada kondisi ekstrim (malam, silau, stiker rusak).  
2. **Notifikasi realtime** (push atau email) ketika volume harian melampaui ambang atau terjadi anomaly.  
3. **Aplikasi mobile native** atau PWA teroptimal untuk kamera dan performa di lapangan.  
4. **Integrasi ERP** perusahaan untuk sinkronisasi stok, faktur, dan master toko.

---

## 9. Referensi Teknologi

Versi mengacu pada **`package.json`** proyek (rentang semver ditulis sebagaimana di berkas).

### 9.1 Dependencies

| Paket | Versi |
|-------|--------|
| @radix-ui/react-avatar | ^1.1.11 |
| @radix-ui/react-dialog | ^1.1.15 |
| @radix-ui/react-dropdown-menu | ^1.1.16 |
| @radix-ui/react-label | ^1.1.8 |
| @radix-ui/react-select | ^2.2.6 |
| @radix-ui/react-separator | ^1.1.8 |
| @radix-ui/react-slot | ^1.2.4 |
| @radix-ui/react-tabs | ^1.1.13 |
| @supabase/ssr | ^0.10.0 |
| @supabase/supabase-js | ^2.101.1 |
| class-variance-authority | ^0.7.1 |
| clsx | ^2.1.1 |
| html5-qrcode | ^2.3.8 |
| jspdf | ^4.2.1 |
| lucide-react | ^1.7.0 |
| next | 14.2.35 |
| radix-ui | ^1.4.3 |
| react | ^18 |
| react-dom | ^18 |
| recharts | ^3.8.1 |
| shadcn | ^4.1.2 |
| tailwind-merge | ^3.5.0 |
| tw-animate-css | ^1.4.0 |
| xlsx | ^0.18.5 |

### 9.2 DevDependencies

| Paket | Versi |
|-------|--------|
| @types/node | ^20 |
| @types/react | ^18 |
| @types/react-dom | ^18 |
| eslint | ^8 |
| eslint-config-next | 14.2.35 |
| postcss | ^8 |
| tailwindcss | ^3.4.1 |
| typescript | ^5 |

### 9.3 Dependensi transitif relevan

| Paket | Peran |
|-------|--------|
| zxing (melalui html5-qrcode) | Dekode barcode pada lapisan html5-qrcode. |

---

## Konteks bisnis (ringkas)

- **Produk:** mesin cuci Panasonic; **barcode** Code 128 pada stiker putih.  
- **Front load:** stiker di **samping** dus; **top load:** stiker di **depan** dus — diarahkan dalam UI input pemindaian.  
- **Format nomor seri:** 2 digit tahun + 1 karakter bulan (`1`–`9` atau `O`/`N`/`D`) + 1 digit minggu (`1`–`5`) + 1 digit lini + 5 digit urutan (**10 karakter**).  
- **Pengguna:** staf di **gudang/truk**; manajer di **kantor** untuk monitoring dan rekap.

---

*Dokumen ini dapat dikembangkan menjadi bab metodologi, analisis kebutuhan, perancangan basis data, dan evaluasi pada naskah skripsi.*
