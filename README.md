# KainFlow

Mini **Order-to-Stock OS** untuk bisnis kain: katalog kain, order storefront & POS backoffice, reservasi stok transaksional, dan background job (notifikasi & rekonsiliasi stok).

> Proyek portofolio yang terinspirasi alur bisnis toko kain (harga ecer vs roll, MoQ, varian warna/motif, stok meter). Semua data bersifat sintetis dan tidak berafiliasi dengan perusahaan mana pun.

## Stack

- **API**: NestJS (modular monolith) + Prisma + PostgreSQL + Redis/BullMQ
- **Web**: Next.js 16 App Router + React 19 + TypeScript + Tailwind CSS + shadcn/ui
- **Form & data**: React Hook Form + Zod + TanStack Query
- **Test**: Jest + Supertest (API), Vitest (web)
- **Infra**: pnpm workspace, Docker Compose, GitHub Actions (hijau) + GitLab CI (YAML valid; pipeline menunggu verifikasi identitas akun)

## Struktur

```
apps/
  api/   NestJS API + worker BullMQ (src/worker.ts)
  web/   Next.js App Router (storefront + backoffice)
docs/
  DEMO.md  skrip demo manual + tempat menautkan GIF/video
```

Dokumen perencanaan ada di repo induk (`../documents/project-idea.md`).

## Menjalankan lokal

Prasyarat: Node 24+, pnpm 12+, PostgreSQL 16 (database `kainflow`), Redis 7, serta file `.env` dari `.env.example`.

```bash
pnpm install

# API
pnpm --filter api db:generate
pnpm --filter api db:deploy   # atau db:migrate saat pertama kali
pnpm --filter api db:seed
pnpm --filter api start:dev   # http://localhost:3001/api

# Worker BullMQ (terminal terpisah; proses terpisah dari API)
pnpm --filter api build
pnpm --filter api start:worker

# Web
pnpm --filter web dev         # http://localhost:3000
```

Tanpa worker yang berjalan, order dan job rekonsiliasi tetap tercatat di
`JobRun` berstatus `QUEUED`/`ACTIVE` (atau `FAILED` bila Redis tidak bisa
dihubungi), tetapi belum diproses.

Seed membuat 10 kain sintetis (22 varian), pergerakan stok `INITIAL`, dan akun demo:

| Email | Password | Role |
|---|---|---|
| `admin@kainflow.test` | `kainflow-admin-demo` | ADMIN |
| `staff@kainflow.test` | `kainflow-staff-demo` | STAFF |

Nilai di atas hanya untuk demo lokal (lihat `.env.example`).

## Menjalankan dengan Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Service: `db` (postgres:16), `redis` (redis:7), `api` (menjalankan migrasi +
seed lalu API :3001), `worker` (image yang sama dengan command
`node dist/worker.js`), dan `web` (:3000, rewrite `/api/*` ke `api:3001`).
Volume `pgdata` dan `redisdata` menyimpan data lokal.

## Verifikasi

```bash
pnpm --filter api lint
pnpm --filter api test
DATABASE_URL=postgresql://kainflow:kainflow@localhost:5432/kainflow_test?schema=public \
REDIS_URL=redis://localhost:6379/1 \
pnpm --filter api test:e2e
pnpm --filter api build

pnpm --filter web lint
pnpm --filter web test
pnpm --filter web build
```

Test e2e membutuhkan database terpisah (mis. `kainflow_test`) yang sudah
dimigrasi dan di-seed, serta Redis yang berjalan. Test e2e job menjalankan
worker in-process untuk memverifikasi antrean BullMQ, retry, rekonsiliasi, dan
notifikasi `order-confirmed`.

## Endpoint API

**Publik**

- `GET /api/health` — cek API + database + Redis (`status: ok|degraded`, 503 bila database mati)
- `GET /api/catalog/fabrics?search=&category=`
- `GET /api/catalog/fabrics/:slug`
- `POST /api/orders` — order storefront; wajib header `Idempotency-Key`

**Auth**

- `POST /api/auth/login` — set cookie `kainflow_session` (httpOnly, 8 jam)
- `POST /api/auth/logout`
- `GET /api/auth/me`

**Backoffice (cookie sesi, role ADMIN/STAFF)**

- `GET /api/admin/dashboard/summary`
- `GET /api/admin/variants?search=`
- `GET /api/admin/variants/:id/movements`
- `GET /api/admin/orders?status=&channel=&search=&page=`
- `GET /api/admin/orders/:id` — termasuk audit log terkait order
- `POST /api/admin/orders` — order POS; wajib header `Idempotency-Key`
- `PATCH /api/admin/orders/:id/status` — transisi `PENDING → CONFIRMED → READY → COMPLETED`
- `PATCH /api/admin/orders/:id/payment` — toggle `UNPAID`/`PAID`
- `POST /api/admin/orders/:id/cancel` — hanya dari `PENDING`/`CONFIRMED`, mengembalikan stok
- `GET /api/admin/jobs?status=&name=` — daftar `JobRun` (maksimal 100 terbaru)
- `POST /api/admin/jobs/reconciliation` — trigger `stock-reconciliation`; body opsional `{ "simulateFailure": true }` (hanya non-production); audit `RECONCILIATION_TRIGGERED`
- `POST /api/admin/jobs/:id/retry` — retry job `FAILED`; audit `JOB_RETRIED`

**Khusus ADMIN**

- `GET /api/admin/audit-logs?action=&entityType=&limit=`

Semua request mutasi dari browser divalidasi terhadap `WEB_ORIGIN`. Harga, MoQ, dan stok dihitung ulang di server; stok direservasi secara transaksional dan setiap perubahan tercatat di ledger `stock_movements` serta `audit_logs`.

Storefront (Next.js) melakukan rewrite `/api/*` ke API NestJS, jadi browser memanggil origin yang sama.

## Background Job (Redis + BullMQ)

- Queue `kainflow-jobs` dengan worker proses terpisah (`apps/api/src/worker.ts`, `pnpm --filter api start:worker`).
- `order-confirmed` — di-enqueue setelah order storefront/POS dibuat. Handler membuat `Notification` `ORDER_CONFIRMED` secara idempoten (cek notifikasi order + tipe sebelum membuat) dan mencatat log adapter mock.
- `stock-reconciliation` — dipicu manual dari panel Jobs atau cron harian 23:00 Asia/Jakarta bila `ENABLE_RECONCILIATION_CRON=true`. Handler membandingkan `FabricVariant.stockMeters` dengan `SUM(StockMovement.deltaMeters)` per varian dan menyimpan ringkasan mismatch/ok di `JobRun.result`.
- Retry: `attempts: 3`, exponential backoff mulai 1000 ms; status/attempt/error/result dicatat di `JobRun` oleh worker.
- `jobId` deterministik: `order-confirmed-<orderId>` dan `stock-reconciliation-<triggerId>` (BullMQ menolak custom job id dengan satu titik dua, sehingga dipakai tanda hubung). Retry manual memakai job id baru dan menghapus flag `simulateFailure`.
- Kegagalan enqueue (mis. Redis mati) dicatat pada `JobRun.lastError` tanpa menggagalkan pembuatan order.
- Demo kegagalan deterministik: `simulateFailure: true` dari tombol **Demo gagal** di `/admin/jobs` (ditolak di production).

## Halaman Web

- **Storefront**: `/`, `/kain/[slug]`, `/cart`, `/checkout`, `/sukses`
- **Backoffice**: `/admin/login`, `/admin` (dashboard), `/admin/stock`, `/admin/stock/[id]` (riwayat stok), `/admin/pos`, `/admin/orders`, `/admin/orders/[id]`, `/admin/jobs`, `/admin/audit` (hanya ADMIN)

## CI

- GitHub Actions: `.github/workflows/ci.yml` — lint, test (Postgres 16 + Redis 7, migrasi + seed, Jest unit, Supertest e2e, Vitest), build. Run terakhir hijau.
- GitLab: `.gitlab-ci.yml` — konfigurasi yang sama dan lolos `glab ci lint`. Pipeline push ditolak GitLab (`Identity verification is required in order to run CI jobs`) sampai verifikasi identitas akun selesai.

## Demo

![Demo KainFlow: storefront checkout, panel Jobs, trigger rekonsiliasi, demo gagal, dan retry](docs/demo-kainflow.gif)

Rekaman layar direkam dengan Playwright (Chromium). Versi video lebih ringan:
[`docs/demo-kainflow.mp4`](docs/demo-kainflow.mp4). Skrip demo langkah demi
langkah ada di [`docs/DEMO.md`](docs/DEMO.md).

## Batasan & Out of Scope

- Payment gateway nyata, ongkos kirim, kode pos/alamat terstruktur.
- Akun/registrasi customer, wishlist, review produk.
- Upload/foto produk nyata, manajemen kategori lanjutan.
- Integrasi nyata dengan SJA Textile; semua data, brand, dan logo bersifat sintetis.
- Multi-tenant, multi-gudang, multi-currency.
- Notifikasi email/WhatsApp nyata (adapter disimulasikan/di-mock, hasil tercatat di tabel `Notification`).
- Live production deployment.

## Future Improvements (di luar MVP)

- Transactional outbox untuk enqueue job yang dijamin konsisten dengan commit order.
- Payment gateway nyata + rekonsiliasi pembayaran.
- Multi-gudang, stok opname, dan penyesuaian stok manual dengan approval.
- Notifikasi email/WhatsApp nyata via adapter (Resend/Fonnte) dengan template.
- Integrasi marketplace (Shopee/TikTok Shop) dan sinkronisasi ERP/POS eksternal.
- OpenAPI/Swagger, rate limiting, observability (OpenTelemetry), audit viewer dengan filter.
- Live staging deployment dengan backup database dan monitoring.

## Status

- [x] Inisialisasi monorepo & repo GitHub
- [x] Fondasi API + Web + health check
- [x] Prisma schema, migration, seed
- [x] Catalog API + storefront katalog/detail/cart
- [x] Orders transaksional + idempotensi + POS + auth/RBAC/audit
- [x] BullMQ worker + panel Jobs + retry + rekonsiliasi + cron opsional
- [x] Test unit/integration/e2e + Vitest
- [x] Docker Compose dari nol (`docker compose up --build`: db, redis, api, worker, web healthy)
- [x] GitHub Actions CI hijau (lint, test, build)
- [ ] GitLab CI: YAML valid, tetapi pipeline ditolak sampai verifikasi identitas akun GitLab selesai
- [x] Rekaman demo GIF/video (`docs/demo-kainflow.gif` + `.mp4`)
