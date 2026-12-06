# Mobile UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle and restructure every page (login, staff input + scanner, manager dashboard/list/detail/recap) to the approved mobile-first "Navy redup" design without changing data logic.

**Architecture:** Keep Next.js 14 App Router + Tailwind + shadcn. Swap theme tokens/font, add a few shared mobile layout components, move input-form rules into a pure, unit-tested module, add an external-scanner hook, then rebuild each page's JSX on top of its existing Supabase queries.

**Tech Stack:** Next.js 14.2, React 18, TypeScript, Tailwind 3, Radix (shadcn), Supabase JS, html5-qrcode, Recharts, xlsx, jsPDF, lucide-react. New dev-only dependency: `vitest` (unit tests for pure logic).

**Spec:** `docs/superpowers/specs/2026-12-06-mobile-ui-redesign-design.md`

## Global Constraints

- No new runtime dependencies. Dev-only: `vitest`.
- Do not change DB schema, the RPC `submit_pengiriman_staff`, `src/middleware.ts`, or `src/app/page.tsx`.
- Keep: RPC save flow, `localStorage` backup key `pending-pengiriman-submit-v1` + retry, dashboard realtime channel `dashboard-pengiriman`, `exportExcel`/`exportPdf` output, fetch limits (list 500, rekap 8000).
- Colors (exact): bg `#f3f5f8`; card `#ffffff` shadow `0 4px 14px rgba(15,23,42,.06)` radius 16px; primary `#24395c`; accent `#35548a`; accent-soft `#e3e9f3`; text `#0f172a`; text-2 `#475569`; text-3 `#64748b`; input border `#d5dbe5` radius 12px; success `#ecfdf5`/`#a7f3d0`/`#065f46`; error `#fef2f2`/`#fecaca`/`#991b1b`.
- Font: Plus Jakarta Sans via `next/font/google` (weights 400–800), replaces Inter. Numbers `tabular-nums`.
- Header: navy block, white text, bottom radius 22px. Bottom sheets: radius top 20px, dim backdrop.
- Touch targets ≥ 44px. Icon buttons have `aria-label`.
- All text inputs: `autoCapitalize="characters"` and value uppercased on change.
- Manager UI shows **no** shipment status (no badge, no status filter, no "Tandai sampai").
- `pengiriman` has a date but no time column: cards show date, not time (spec mentions "jam"; omit it).
- UI copy is Indonesian.

## Review Focus

1. Bluetooth scanner fires while focus is in "Toko tujuan" → characters must stay in that field, not become a serial (Task 3 test `ignores bursts when a text field is focused`).
2. Human typing in the scan box in Alat-scan mode (slow keys + Enter) → still accepted as one serial (Task 3 test `slow typing then Enter in capture box is accepted`).
3. Scanner sends serial with prefix/suffix noise or lowercase → normalized to the 10-char serial (Task 1 tests on `extractStrictSerial`).
4. Target max reached for a type → extra scans rejected with a message, others still added (Task 2 test `stops at target and reports the rest`).
5. Save while offline → backup banner appears and retry works exactly as before (Task 5 manual check step).

---

## File Structure

- Create `src/lib/serial.ts` — serial normalize/validate (shared by camera, scanner, manual).
- Create `src/lib/input-form.ts` — pure form state + rules (add type, add serials, remove, validate, summary).
- Create `src/lib/scanner-burst.ts` — pure keystroke-burst detector.
- Create `src/hooks/use-external-scanner.ts` — wires detector to `window` keydown.
- Create `src/lib/scan-feedback.ts` — `beep(ok)`, `vibrate(ok)`.
- Create `src/components/mobile/app-header.tsx`, `bottom-sheet.tsx`, `stat-tile.tsx`, `shipment-card.tsx`, `manager-nav.tsx`.
- Create `src/components/input/` : `info-section.tsx`, `type-card.tsx`, `type-picker-sheet.tsx`, `confirm-sheet.tsx`, `success-screen.tsx`, `scan-capture.tsx`.
- Create `src/lib/periods.ts` — period chip → date range.
- Modify: `globals.css`, `layout.tsx`, `input/page.tsx`, `input/layout.tsx`, `BarcodeScanner.tsx`, `login/page.tsx`, `dashboard/layout.tsx`, all 4 dashboard pages, `rekap-aggregates.ts`, `pengiriman-display.tsx`, README.
- Delete: `src/components/input/input-header.tsx`, `src/components/dashboard/dashboard-sidebar.tsx` (replaced).
- Tests: `src/lib/__tests__/*.test.ts`.

---

### Task 1: Test runner + serial module

**Files:**
- Create: `src/lib/serial.ts`, `src/lib/__tests__/serial.test.ts`, `vitest.config.ts`
- Modify: `package.json` (devDependency `vitest`, script `"test": "vitest run"`), `src/components/input/BarcodeScanner.tsx` (import from `serial.ts`, delete local copies)

**Interfaces:**
- Produces: `isValidSerial(s: string): boolean`, `extractStrictSerial(raw: string): string | null`, `toUpper(s: string): string` (uppercases, no trim).

- [ ] **Step 1: Install vitest, add script and `vitest.config.ts`** (`resolve.alias` `@` → `./src`, environment `node`).
- [ ] **Step 2: Write failing tests** in `serial.test.ts`:
  - `isValidSerial("26N3100418") === true`; `"26D5912345"` true; `"26A3100418"` false (bad month); `"26N6100418"` false (week 6); `"26N310041"` false (9 chars).
  - `extractStrictSerial("26n3100418") === "26N3100418"`; `"PN-26N3100418-X"` → `"26N3100418"`; `"]C126N3100418"` → `"26N3100418"`; `"HELLO"` → `null`.
  - `toUpper("b 12 kj") === "B 12 KJ"`.
- [ ] **Step 3: Run `npm test`** — FAIL (module missing).
- [ ] **Step 4: Implement `serial.ts`** by moving `isValidSerialCandidate`/`extractStrictSerial` from `BarcodeScanner.tsx` (same rules: `YY` digits, month `1-9|O|N|D`, week `1-5`, line digit, 5-digit sequence; last valid 10-char window wins). Update `BarcodeScanner.tsx` imports.
- [ ] **Step 5: `npm test` PASS; `npx tsc --noEmit` clean.**
- [ ] **Step 6: Commit** `test: tambah vitest dan modul serial bersama`.

### Task 2: Pure input-form rules

**Files:**
- Create: `src/lib/input-form.ts`, `src/lib/__tests__/input-form.test.ts`

**Interfaces:**
- Consumes: `isValidSerial`, `extractStrictSerial` (Task 1).
- Produces:
  ```ts
  export type TypeRow = { id: string; kode: string; serials: string[]; target: number | null; open: boolean }
  export type Info = { toko: string; nomorDo: string; kendaraan: string; supir: string; catatan: string }
  export type AddResult = { rows: TypeRow[]; added: string[]; duplicates: { sn: string; kode: string }[]; invalid: string[]; overTarget: string[] }
  export function kategoriOf(kode: string): "front-load" | "top-load"
  export function addType(rows: TypeRow[], kode: string, id: string): TypeRow[]
  export function removeType(rows: TypeRow[], id: string): TypeRow[]
  export function addSerials(rows: TypeRow[], rowId: string, raws: string[]): AddResult   // newest first in row.serials
  export function removeSerial(rows: TypeRow[], rowId: string, sn: string): TypeRow[]
  export function setTarget(rows: TypeRow[], rowId: string, target: number | null): TypeRow[]
  export function infoFilledCount(info: Info): number           // 0..4, catatan excluded
  export function validateForSave(info: Info, rows: TypeRow[]): string | null
  export function totalUnits(rows: TypeRow[]): number
  ```

- [ ] **Step 1: Write failing tests:**
  - `addSerials` adds valid raw `"26n3100418"` as `"26N3100418"` at index 0.
  - duplicate within other row → in `duplicates` with that row's `kode`, not added.
  - `"ABC123"` → in `invalid`.
  - `stops at target and reports the rest`: target 2, existing 1, raws 3 valid → `added.length===1`, `overTarget.length===2`.
  - duplicates inside the same `raws` batch added once.
  - `validateForSave`: empty toko → `"Toko tujuan wajib diisi."`; no rows → `"Minimal ada satu tipe barang."`; row with 0 serials → `` `Tipe "NA-F90JSZ1": minimal tambahkan satu nomor seri.` ``; serials over target → existing message text from `input/page.tsx` `validate()`; all good → `null`.
  - `infoFilledCount` ignores whitespace-only and `catatan`.
- [ ] **Step 2: `npm test`** — FAIL.
- [ ] **Step 3: Implement** (reuse message strings from current `validate()` in `src/app/input/page.tsx:196-245`; duplicate check case-insensitive).
- [ ] **Step 4: `npm test`** PASS.
- [ ] **Step 5: Commit** `feat: aturan form input sebagai modul murni`.

### Task 3: External scanner detection

**Files:**
- Create: `src/lib/scanner-burst.ts`, `src/lib/__tests__/scanner-burst.test.ts`, `src/hooks/use-external-scanner.ts`, `src/lib/scan-feedback.ts`

**Interfaces:**
- Produces:
  ```ts
  export type KeyEvt = { key: string; time: number; inTextField: boolean; inCaptureBox: boolean }
  export function createBurstDetector(opts?: { maxGapMs?: number; minLength?: number }): (e: KeyEvt) => { kind: "none" } | { kind: "scan"; value: string; viaBurst: boolean }
  // defaults maxGapMs 35, minLength 8
  export function useExternalScanner(opts: { enabled: boolean; onScan: (value: string, viaBurst: boolean) => void; captureRef: React.RefObject<HTMLInputElement> }): void
  export function scanFeedback(ok: boolean): void   // vibrate(ok ? 40 : [80,60,80]) + short WebAudio beep (ok 1200Hz/80ms, error 300Hz/200ms); no-throw when unsupported
  ```

- [ ] **Step 1: Write failing tests** for `createBurstDetector`:
  - 10 chars 10 ms apart then `Enter`, not in text field → `{kind:"scan", value, viaBurst:true}`.
  - `ignores bursts when a text field is focused`: same sequence with `inTextField:true` → only `none`.
  - `slow typing then Enter in capture box is accepted`: chars 200 ms apart with `inCaptureBox:true` + Enter → `{kind:"scan", viaBurst:false}`.
  - slow typing outside capture box + Enter → `none`.
  - 5 fast chars + Enter (below minLength, not capture box) → `none`.
  - gap > maxGapMs resets the buffer.
- [ ] **Step 2: `npm test`** FAIL → **Step 3: implement** → **Step 4: PASS.**
- [ ] **Step 5: Implement `useExternalScanner`**: one `keydown` listener on `window` when `enabled`; derive `inTextField` from `document.activeElement` (input/textarea/contenteditable that is not `captureRef.current`); when a burst is detected outside any field call `preventDefault()` on its Enter. Capture-box Enter handled by the same detector (no separate onKeyDown).
- [ ] **Step 6: `npx tsc --noEmit`; commit** `feat: deteksi alat scan eksternal + umpan balik bunyi/getar`.

### Task 4: Theme, font, shared mobile components

**Files:**
- Modify: `src/app/globals.css` (`:root` vars → Global Constraints colors; `--radius: 0.75rem`; remove `.dark` block usage), `src/app/layout.tsx` (Plus Jakarta Sans as `--font-sans`, drop Inter/Geist, `<html lang="id">`, `viewport` export with `themeColor: "#24395c"`)
- Create: `src/components/mobile/app-header.tsx`, `bottom-sheet.tsx`, `stat-tile.tsx`, `shipment-card.tsx`
- Modify: `src/components/ui/button.tsx` (default size h-11, rounded-xl; variants keep names), `input.tsx` (h-11, rounded-xl, border `#d5dbe5`), `card.tsx` (no border, shadow per constraints, rounded-2xl)

**Interfaces:**
- Produces:
  ```tsx
  AppHeader({ title, subtitle?, onBack?, right?: ReactNode })            // navy, rounded-b-[22px]
  BottomSheet({ open, onOpenChange, title, children })                  // Radix Dialog anchored bottom
  StatTile({ label, value, icon?: LucideIcon })
  ShipmentCard({ href, toko, meta, units, hint?: string })              // hint renders green line
  ```
- [ ] **Step 1: Apply tokens + font; `npm run build` passes.**
- [ ] **Step 2: Create the 4 components** (Tailwind classes, lucide icons).
- [ ] **Step 3: `npx tsc --noEmit && npm run lint`** clean.
- [ ] **Step 4: Commit** `style: tema Navy redup dan komponen mobile bersama`.

### Task 5: Staff input page

**Files:**
- Modify: `src/app/input/page.tsx` (rewrite UI; keep `handleConfirmSave`, backup/retry, `TIPE_MESIN`), `src/app/input/layout.tsx` (full-height shell, no header)
- Create: `src/components/input/info-section.tsx`, `type-card.tsx`, `type-picker-sheet.tsx`, `confirm-sheet.tsx`, `success-screen.tsx`, `scan-capture.tsx`
- Delete: `src/components/input/input-header.tsx`

**Interfaces:**
- Consumes: Task 2 functions/types, Task 3 `useExternalScanner`/`scanFeedback`, Task 4 components.
- Produces (props):
  ```tsx
  InfoSection({ info, onChange(patch: Partial<Info>), open, onOpenChange })
  TypeCard({ row, active, mode: "kamera"|"alat", onPick, onScanCamera, onToggle, onRemoveSerial(sn), onRemoveType, onTarget(n|null), lastSn })
  TypePickerSheet({ open, onOpenChange, usedKodes: string[], onPick(kode) })   // grouped Front/Top load
  ConfirmSheet({ open, onOpenChange, info, rows, saving, onConfirm })
  SuccessScreen({ summary: string, onNew })
  ScanCapture({ inputRef, activeKode, value, onChange })                       // inputMode="none"
  ```
- Behavior per spec §6: page is `h-[100dvh] flex flex-col`; only type list scrolls; info auto-shows "Info lengkap, lipat" at 4/4; mode stored in `localStorage` key `scan-mode-v1`; burst switches mode to `alat`; start with zero rows; feedback message area under info; logout icon in header asks `confirm()` when form has data; success screen replaces form after save; at ≥ md the page is centered `max-w-md`.
- [ ] **Step 1: Build components and rewire page; `npx tsc --noEmit && npm run lint && npm run build`.**
- [ ] **Step 2: Manual check** in `npm run dev` at 390×844 when Supabase env is available; list each spec §6 behavior as checked or not checkable in the commit message body.
- [ ] **Step 3: Offline check:** with DevTools offline, save → backup banner shows; online → "Kirim ulang" saves and clears banner.
- [ ] **Step 4: Commit** `feat(input): tampilan HP baru + mode alat scan`.

### Task 6: Camera scanner screen

**Files:** Modify `src/components/input/BarcodeScanner.tsx`

**Interfaces:** props unchanged (`isOpen, onClose, onResult, kategori`) plus `kode: string` for the label.
- [ ] **Step 1: Restyle per spec §6** (full screen, Tutup, label `KODE · stiker di SAMPING|DEPAN dus`, visual frame, toast, bottom panel chips + "Selesai · masukkan N"); call `scanFeedback(true)` on each new serial; torch button only if `track.getCapabilities().torch`.
- [ ] **Step 2: tsc/lint/build; commit** `feat(scanner): tampilan kamera baru`.

### Task 7: Login page

**Files:** Modify `src/app/login/page.tsx` (UI only; keep auth logic).
- [ ] **Step 1: Navy top block with app name, white card form, inputs h-11; email input NOT uppercased (exception to all-caps: email/password).**
- [ ] **Step 2: build; commit** `style(login): gaya Navy redup`.

### Task 8: Manager shell + dashboard

**Files:**
- Create: `src/components/mobile/manager-nav.tsx` (bottom nav < md, sidebar ≥ md; tabs Dashboard `/dashboard`, Pengiriman `/dashboard/daftar-pengiriman`, Rekap `/dashboard/rekap`; icons LayoutDashboard/Truck/LineChart; active pill `#e3e9f3`; sidebar footer logout)
- Modify: `src/app/dashboard/layout.tsx`, `src/app/dashboard/page.tsx`, `src/lib/rekap-aggregates.ts`, `src/components/dashboard/pengiriman-display.tsx` (remove `StatusBadge`, `statusLabel`, `status` from type)
- Delete: `src/components/dashboard/dashboard-sidebar.tsx`
- Test: `src/lib/__tests__/rekap-aggregates.test.ts`

**Interfaces:**
- Produces: `unitsPerType(rows: { detail_pengiriman: { tipe_mesin: string | null; jumlah: number | null }[] | null }[]): { kode: string; units: number }[]` sorted desc.
- [ ] **Step 1: Failing test** for `unitsPerType` (two rows sharing a kode sum; null jumlah = 0; sorted desc).
- [ ] **Step 2: Implement → PASS.**
- [ ] **Step 3: Dashboard UI** per spec §7 (AppHeader with date subtitle, Live chip, logout icon; 3 StatTiles; "Unit per tipe hari ini" bars; today's ShipmentCards, meta `DO · kendaraan · tanggal`); keep realtime channel; add `tipe_mesin` to today's select.
- [ ] **Step 4: tsc/lint/build; commit** `feat(dashboard): shell manajer + dashboard HP`.

### Task 9: Shipment list

**Files:** Modify `src/app/dashboard/daftar-pengiriman/page.tsx`; Create `src/lib/periods.ts`, `src/lib/__tests__/periods.test.ts`

**Interfaces:**
- Produces: `type Period = "today" | "7d" | "month" | "custom"`; `periodRange(p: Period, today: Date, custom?: { from: string; to: string }): { from: string; to: string }` (YYYY-MM-DD, inclusive; `7d` = today-6..today; `month` = 1st..today).
- [ ] **Step 1: Failing tests** for each period with `today = 2026-12-06` (`7d` → `2026-11-30..2026-12-06`; `month` → `2026-12-01..2026-12-06`; custom echoes input).
- [ ] **Step 2: Implement → PASS.**
- [ ] **Step 3: UI:** uppercase search, period chips (+ two date inputs for custom), summary line `N pengiriman · X unit`, ShipmentCards; remove status filter/column/"Tandai sampai". Serial search when query ≥ 5 chars: `nomor_seri` `ilike %q%` (limit 50) selecting `nomor_seri, detail_pengiriman(tipe_mesin, pengiriman_id)` → fetch those `pengiriman` ids, merge with text results (dedupe by id), set card `hint` = `No. seri {sn} · {tipe}`. Keep 400 ms debounce and `escapeIlikePattern`.
- [ ] **Step 4: tsc/lint/build; commit** `feat(daftar): filter periode, cari nomor seri, kartu HP`.

### Task 10: Shipment detail

**Files:** Modify `src/app/dashboard/daftar-pengiriman/[id]/page.tsx`
- [ ] **Step 1: UI per spec §7:** AppHeader with back to list, title toko, subtitle DO; info grid (Tanggal, Nomor DO, Kendaraan, Supir/vendor, Total unit, Jumlah tipe, Catatan if any); uppercase serial search; per-type collapsible card, serials in 2 columns, first type open; when searching show only matches highlighted `#ecfdf5`, "Nomor seri tidak ada di pengiriman ini." when none. Remove status UI/update.
- [ ] **Step 2: tsc/lint/build; commit** `feat(detail): tampilan detail HP`.

### Task 11: Recap

**Files:** Modify `src/app/dashboard/rekap/page.tsx`
- [ ] **Step 1: UI per spec §7:** AppHeader right = "Export" → BottomSheet with Excel (`exportExcel`) and PDF (`exportPdf`) options described as in prototype; month/year selects + optional date range in one compact card; 4 StatTiles in 2×2; Recharts bar (unit per day), line (per week), Top 5 toko as horizontal bars (replace pie); Harian/Mingguan tabs as compact 4-column list (Periode · Trip · Unit · Toko). Charts use `#35548a`, grid `#e3e8ef`, `ResponsiveContainer` width 100% height 180.
- [ ] **Step 2: Check exported files still open** (generate both with sample month in dev if env available; else note not checkable).
- [ ] **Step 3: tsc/lint/build; commit** `feat(rekap): rekap HP + sheet export`.

### Task 12: Docs + final verification

**Files:** Modify `README.md` (§3 features: scanner modes, manager pages without status; mention `npm test`).
- [ ] **Step 1: `npm test && npx tsc --noEmit && npm run lint && npm run build`** — all pass.
- [ ] **Step 2: `grep -rn "StatusBadge\|Tandai sampai\|dashboard-sidebar\|input-header" src`** → no results.
- [ ] **Step 3: Commit and push** `docs: perbarui README untuk tampilan HP`.
