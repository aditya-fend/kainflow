# KainFlow

Mini **Order-to-Stock OS** untuk bisnis kain: katalog kain, order storefront & POS backoffice, reservasi stok transaksional, dan background job (notifikasi & rekonsiliasi stok).

> Proyek portofolio yang terinspirasi alur bisnis toko kain (harga ecer vs roll, MoQ, varian warna/motif, stok meter). Semua data bersifat sintetis dan tidak berafiliasi dengan perusahaan mana pun.

## Stack

- **API**: NestJS (modular monolith) + Prisma + PostgreSQL + Redis/BullMQ
- **Web**: Next.js 16 App Router + React 19 + TypeScript + Tailwind CSS + shadcn/ui
- **Form & data**: React Hook Form + Zod + TanStack Query
- **Test**: Jest + Supertest (API), Vitest (web)
- **Infra**: pnpm workspace, Docker Compose, CI

## Struktur

```
apps/
  api/   NestJS API + worker BullMQ
  web/   Next.js App Router (storefront + backoffice)
```

Dokumen perencanaan ada di repo induk (`../documents/project-idea.md`).

## Menjalankan lokal

Prasyarat: Node 24+, pnpm 12+, PostgreSQL 16 (database `kainflow`), serta file `.env` dari `.env.example`. Worker BullMQ/Redis akan ditambahkan di increment berikutnya.

```bash
pnpm install

# API
pnpm --filter api db:generate
pnpm --filter api db:deploy   # atau db:migrate saat pertama kali
pnpm --filter api db:seed
pnpm --filter api start:dev   # http://localhost:3001/api

# Web
pnpm --filter web dev         # http://localhost:3000
```

Seed membuat 10 kain sintetis (22 varian), pergerakan stok `INITIAL`, dan akun demo:

| Email | Password | Role |
|---|---|---|
| `admin@kainflow.test` | `kainflow-admin-demo` | ADMIN |
| `staff@kainflow.test` | `kainflow-staff-demo` | STAFF |

Nilai di atas hanya untuk demo lokal (lihat `.env.example`).

## Verifikasi

```bash
pnpm --filter api lint
pnpm --filter api test
DATABASE_URL=postgresql://kainflow:kainflow@localhost:5432/kainflow_test?schema=public pnpm --filter api test:e2e
pnpm --filter api build

pnpm --filter web lint
pnpm --filter web build
```

Test e2e membutuhkan database terpisah (mis. `kainflow_test`) yang sudah dimigrasi dan di-seed.

## Endpoint API

**Publik**

- `GET /api/health`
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

**Khusus ADMIN**

- `GET /api/admin/audit-logs?action=&entityType=&limit=`

Semua request mutasi dari browser divalidasi terhadap `WEB_ORIGIN`. Harga, MoQ, dan stok dihitung ulang di server; stok direservasi secara transaksional dan setiap perubahan tercatat di ledger `stock_movements` serta `audit_logs`.

Storefront (Next.js) melakukan rewrite `/api/*` ke API NestJS, jadi browser memanggil origin yang sama.

## Halaman Web

- **Storefront**: `/`, `/kain/[slug]`, `/cart`, `/checkout`, `/sukses`
- **Backoffice**: `/admin/login`, `/admin` (dashboard), `/admin/stock`, `/admin/stock/[id]` (riwayat stok), `/admin/pos`, `/admin/orders`, `/admin/orders/[id]`, `/admin/audit` (hanya ADMIN)

## Status

- [x] Inisialisasi monorepo & repo GitHub
- [x] Fondasi API + Web + health check
- [x] Prisma schema, migration, seed
- [x] Catalog API + storefront katalog/detail/cart
- [x] Orders transaksional + idempotensi + POS + auth/RBAC/audit
- [ ] BullMQ worker + panel Jobs
- [ ] Test lengkap, CI, Docker Compose, demo
