"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StockBadge } from "@/components/storefront/stock-badge";
import { fetchVariantMovements } from "@/lib/api";
import { formatDateTime, formatMeters, formatRupiah, formatSignedMeters } from "@/lib/format";
import type { StockMovementType } from "@/lib/types";
import { cn } from "@/lib/utils";

const MOVEMENT_LABEL: Record<StockMovementType, string> = {
  INITIAL: "Stok awal",
  ORDER_RESERVE: "Reservasi order",
  ORDER_CANCEL_RELEASE: "Pelepasan cancel",
  MANUAL_ADJUSTMENT: "Penyesuaian manual",
};

export function VariantMovementsView({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["admin", "variant-movements", id],
    queryFn: ({ signal }) => fetchVariantMovements(id, signal),
  });

  if (query.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-3xl" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    const notFound =
      query.error instanceof Error &&
      query.error.message.includes("tidak ditemukan");
    return (
      <div className="space-y-4">
        <Link
          href="/admin/stock"
          className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke stok
        </Link>
        <div
          role="alert"
          className="rounded-2xl border border-destructive/25 bg-card p-8 text-center"
        >
          <p className="font-display text-2xl font-semibold">
            {notFound ? "Varian tidak ditemukan" : "Gagal memuat riwayat stok"}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {query.error instanceof Error
              ? query.error.message
              : "Terjadi kesalahan tak terduga."}
          </p>
          {!notFound ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => void query.refetch()}
              className="mt-4 h-10 rounded-full px-5"
            >
              Coba lagi
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  const { variant, items, meta } = query.data;

  return (
    <div className="space-y-6">
      <Link
        href="/admin/stock"
        className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke stok
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Riwayat pergerakan stok
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {variant.fabricName}
            <span className="text-muted-foreground"> · {variant.colorName}</span>
          </h1>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {variant.sku}
          </p>
        </div>
        <StockBadge status={variant.stockStatus} className="mt-1" />
      </div>

      <dl className="grid gap-4 rounded-2xl border border-border/80 bg-card p-5 text-sm shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">
            Stok saat ini
          </dt>
          <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">
            {formatMeters(variant.stockMeters)}
          </dd>
          <dd className="text-xs text-muted-foreground">
            {variant.rollsAvailable} roll utuh · {variant.metersPerRoll} m/roll
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">
            Harga ecer
          </dt>
          <dd className="mt-1 font-medium tabular-nums">
            {formatRupiah(variant.pricePerMeterEcer)}/m
          </dd>
          <dd className="text-xs text-muted-foreground">
            MoQ {variant.minEcerMeters} m
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">
            Harga roll
          </dt>
          <dd className="mt-1 font-medium tabular-nums">
            {formatRupiah(variant.pricePerRoll)}/roll
          </dd>
          <dd className="text-xs text-muted-foreground">
            Isi {variant.metersPerRoll} m
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">
            Total pergerakan
          </dt>
          <dd className="mt-1 font-medium tabular-nums">{meta.total} baris</dd>
          <dd className="text-xs text-muted-foreground">
            Ledger tidak bisa diubah dari UI
          </dd>
        </div>
      </dl>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <History className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="font-display text-xl font-semibold">
            Belum ada pergerakan stok
          </p>
          <p className="text-sm text-muted-foreground">
            Pergerakan akan tercatat saat order dibuat atau dibatalkan.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">Waktu</TableHead>
                <TableHead className="px-4">Tipe</TableHead>
                <TableHead className="px-4 text-right">Perubahan</TableHead>
                <TableHead className="px-4 text-right">Saldo</TableHead>
                <TableHead className="px-4">Referensi</TableHead>
                <TableHead className="px-4">Aktor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((movement) => (
                <TableRow key={movement.id}>
                  <TableCell className="px-4 py-3">
                    {formatDateTime(movement.createdAt)}
                  </TableCell>
                  <TableCell className="px-4">
                    <p className="font-medium">
                      {MOVEMENT_LABEL[movement.type]}
                    </p>
                    {movement.note ? (
                      <p className="text-xs text-muted-foreground">
                        {movement.note}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "px-4 text-right font-semibold tabular-nums",
                      movement.deltaMeters < 0
                        ? "text-destructive"
                        : "text-emerald-700",
                    )}
                  >
                    {formatSignedMeters(movement.deltaMeters)}
                  </TableCell>
                  <TableCell className="px-4 text-right tabular-nums">
                    {formatMeters(movement.balanceAfter)}
                  </TableCell>
                  <TableCell className="px-4">
                    {movement.orderId ? (
                      <Link
                        href={`/admin/orders/${movement.orderId}`}
                        className="font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                      >
                        {movement.orderCode ?? "Lihat order"}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="px-4">
                    {movement.actor ? (
                      movement.actor.name
                    ) : (
                      <span className="text-muted-foreground">Storefront</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {meta.total > items.length ? (
        <p className="text-xs text-muted-foreground">
          Menampilkan {items.length} pergerakan terbaru dari {meta.total}{" "}
          total.
        </p>
      ) : null}
    </div>
  );
}
