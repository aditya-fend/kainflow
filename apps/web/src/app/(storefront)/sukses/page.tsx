"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/order-badges";
import { formatDateTime, formatRupiah } from "@/lib/format";
import {
  getLastOrderServerSnapshot,
  readLastOrder,
  subscribeLastOrder,
} from "@/lib/order-success";

export default function SuccessPage() {
  const snapshot = useSyncExternalStore(
    subscribeLastOrder,
    readLastOrder,
    getLastOrderServerSnapshot,
  );

  if (snapshot === undefined) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-16 sm:px-6">
        <Skeleton className="h-64 w-full rounded-3xl" />
      </div>
    );
  }

  if (snapshot === null) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-20 text-center sm:px-6">
        <span className="inline-flex size-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <ReceiptText className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight">
          Belum ada pesanan terbaru
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          Halaman ini menampilkan kode pesanan dari checkout terakhir di
          browser ini. Jika Anda sudah memesan, simpan kode order dari layar
          sukses atau hubungi admin.
        </p>
        <Button asChild size="lg" className="mt-6 h-11 rounded-full px-6">
          <Link href="/">
            Kembali ke katalog
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="rounded-3xl border border-border/80 bg-card p-6 text-center shadow-sm sm:p-10">
        <span className="inline-flex size-16 items-center justify-center rounded-full bg-emerald-600/10 text-emerald-700">
          <CheckCircle2 className="size-8" aria-hidden="true" />
        </span>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
          Pesanan diterima
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Terima kasih, {snapshot.customerName}!
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          Pesanan Anda sudah tercatat dan stok sudah direservasi. Admin akan
          menghubungi nomor yang Anda berikan untuk konfirmasi pembayaran dan
          pengiriman.
        </p>

        <dl className="mt-8 space-y-4 rounded-2xl border border-border/70 bg-muted/40 p-5 text-left text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <dt className="text-muted-foreground">Kode order</dt>
            <dd className="font-display text-xl font-semibold tracking-tight">
              {snapshot.code}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
            <dt className="text-muted-foreground">Status pesanan</dt>
            <dd>
              <OrderStatusBadge status={snapshot.status} />
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <dt className="text-muted-foreground">Pembayaran</dt>
            <dd>
              <PaymentStatusBadge status={snapshot.paymentStatus} />
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <dt className="text-muted-foreground">Jumlah item</dt>
            <dd className="font-medium">{snapshot.itemCount} baris item</dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <dt className="text-muted-foreground">Waktu order</dt>
            <dd className="font-medium">{formatDateTime(snapshot.createdAt)}</dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border/60 pt-4">
            <dt className="font-medium">Total pesanan</dt>
            <dd className="font-display text-2xl font-semibold tabular-nums">
              {formatRupiah(snapshot.totalAmount)}
            </dd>
          </div>
        </dl>

        <p className="mt-5 text-xs text-muted-foreground">
          Simpan kode order <span className="font-medium">{snapshot.code}</span>{" "}
          untuk menanyakan status pesanan Anda.
        </p>

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="h-11 rounded-full px-6">
            <Link href="/">
              Kembali ke katalog
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
