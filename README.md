# KainFlow

Mini **Order-to-Stock OS** untuk bisnis kain: katalog kain, order storefront & POS backoffice, reservasi stok transaksional, dan background job (notifikasi & rekonsiliasi stok).

> Proyek portofolio yang terinspirasi alur bisnis toko kain (harga ecer vs roll, MoQ, varian warna/motif, stok meter). Semua data bersifat sintetis dan tidak berafiliasi dengan perusahaan mana pun.

## Stack

- **API**: NestJS (modular monolith) + Prisma + PostgreSQL + Redis/BullMQ
- **Web**: Next.js 16 App Router + React 19 + TypeScript + Tailwind CSS + shadcn/ui
- **Form & data**: React Hook Form + Zod + TanStack Query
- **Test**: Jest + Supertest (API), Vitest (web)
- **Infra**: pnpm workspace, Docker Compose, GitHub Actions / CI

## Struktur

```
apps/
  api/   NestJS API + worker BullMQ
  web/   Next.js App Router (storefront + backoffice)
```

Dokumen perencanaan ada di repo induk (`../documents/project-idea.md`).

## Status

- [x] Inisialisasi monorepo & repo GitHub
- [ ] Fondasi API + Web + health check
- [ ] Prisma schema, migration, seed
- [ ] Catalog API + storefront katalog/detail/cart
- [ ] Orders transaksional + idempotensi + POS + auth/RBAC/audit
- [ ] BullMQ worker + panel Jobs
- [ ] Test lengkap, CI, Docker Compose, demo
