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

## Menjalankan lokal (sebagian)

Prasyarat: Node 24+, pnpm 12+, PostgreSQL 16 (database `kainflow`), serta file `.env` dari `.env.example`.

```bash
pnpm install

# API
pnpm --filter api db:generate
pnpm --filter api db:migrate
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

## Endpoint publik yang tersedia

- `GET /api/health`
- `GET /api/catalog/fabrics?search=&category=`
- `GET /api/catalog/fabrics/:slug`

Storefront (Next.js) melakukan rewrite `/api/*` ke API NestJS, jadi browser memanggil origin yang sama.

## Status

- [x] Inisialisasi monorepo & repo GitHub
- [x] Fondasi API + Web + health check
- [x] Prisma schema, migration, seed
- [x] Catalog API + storefront katalog/detail/cart
- [ ] Orders transaksional + idempotensi + POS + auth/RBAC/audit
- [ ] BullMQ worker + panel Jobs
- [ ] Test lengkap, CI, Docker Compose, demo
