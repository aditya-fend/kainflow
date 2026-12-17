# Skenario Demo KainFlow

Dokumen ini berisi alur demo untuk menunjukkan fitur utama KainFlow, termasuk
background job dan retry. Rekaman layar tersedia di
[`docs/demo-kainflow.gif`](demo-kainflow.gif) dan
[`docs/demo-kainflow.mp4`](demo-kainflow.mp4), direkam memakai Playwright
(Chromium) mengikuti alur di bawah.

## Persiapan

1. Jalankan PostgreSQL dan Redis (lokal atau `docker compose up -d db redis`).
2. Salin `.env.example` ke `.env`, lalu siapkan database:
   ```bash
   pnpm install
   pnpm --filter api db:generate
   pnpm --filter api db:deploy
   pnpm --filter api db:seed
   ```
3. Jalankan tiga proses di terminal terpisah:
   ```bash
   pnpm --filter api start:dev        # API :3001
   pnpm --filter api build && pnpm --filter api start:worker   # worker BullMQ
   pnpm --filter web dev              # web :3000
   ```

## Alur demo (5–7 menit)

1. **Storefront & order**: buka `/`, cari kain, buka detail, tambahkan ecer/roll
   ke cart, checkout di `/checkout`, lalu tunjukkan halaman `/sukses`.
2. **Backoffice**: login sebagai `staff@kainflow.test` /
   `kainflow-staff-demo`, buka `/admin/orders`, ubah status
   `PENDING → CONFIRMED → READY → COMPLETED`, toggle pembayaran, dan batalkan
   order `PENDING` untuk menunjukkan stok kembali.
3. **Stok & audit**: buka `/admin/stock` dan riwayat movement varian; login
   sebagai admin untuk melihat `/admin/audit` (staff mendapat 403).
4. **Panel Jobs**: buka `/admin/jobs`. Tekan **Trigger rekonsiliasi**; tunjukkan
   job `stock-reconciliation` berpindah dari Menunggu/Berjalan ke Selesai
   dengan ringkasan “Semua N varian cocok”.
5. **Demo retry**: tekan **Demo gagal** (flag `simulateFailure`, hanya aktif di
   non-production). Tunggu tiga percobaan (backoff 1s + 2s) hingga status
   Gagal, lalu tekan **Retry** dan tunjukkan job selesai dengan ringkasan
   rekonsiliasi.
6. **Order-confirmed**: buat order baru, lalu kembali ke `/admin/jobs` untuk
   menunjukkan job `order-confirmed` selesai. Notifikasi `ORDER_CONFIRMED`
   dibuat sekali (idempoten).
7. **Health**: buka `/api/health` untuk menunjukkan cek database dan Redis.
