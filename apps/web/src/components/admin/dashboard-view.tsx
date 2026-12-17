"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  Layers,
  PackageCheck,
  RefreshCw,
  Workflow,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  OrderStatusBadge,
  ORDER_STATUS_LABEL,
} from "@/components/orders/order-badges";
import { StockBadge } from "@/components/storefront/stock-badge";
import { fetchDashboardSummary } from "@/lib/api";
import { formatDateTime, formatMeters, formatRupiah } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

const STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "READY",
  "COMPLETED",
  "CANCELLED",
];

export function DashboardView() {
  const query = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: ({ signal }) => fetchDashboardSummary(signal),
  });

  if (query.isPending) {
    return <DashboardSkeleton />;
  }

  if (query.isError || !query.data) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-destructive/25 bg-card p-8 text-center"
      >
        <p className="font-display text-2xl font-semibold">
          Gagal memuat ringkasan
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {query.error instanceof Error
            ? query.error.message
            : "Terjadi kesalahan tak terduga."}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void query.refetch()}
          className="mt-4 h-10 rounded-full px-5"
        >
          Coba lagi
        </Button>
      </div>
    );
  }

  const summary = query.data;
  const { stock, orders, jobs } = summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Backoffice
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ringkasan order, stok, dan job. Diperbarui{" "}
            {formatDateTime(summary.generatedAt)}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className="rounded-full"
          >
            <RefreshCw
              className={query.isFetching ? "size-3.5 animate-spin" : "size-3.5"}
              aria-hidden="true"
            />
            Muat ulang
          </Button>
          <Button asChild size="sm" className="rounded-full">
            <Link href="/admin/pos">
              Buat order POS
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={ClipboardList}
          label="Total order"
          value={String(orders.total)}
          hint={`${orders.byStatus.PENDING} menunggu · ${orders.byStatus.READY} siap`}
        />
        <StatCard
          icon={Layers}
          label="Varian aktif"
          value={String(stock.totalVariants)}
          hint={`${formatMeters(stock.totalStockMeters)} total stok`}
        />
        <StatCard
          icon={AlertTriangle}
          label="Perlu perhatian"
          value={String(stock.lowStockCount + stock.outOfStockVariants)}
          hint={`${stock.lowStockCount} menipis · ${stock.outOfStockVariants} habis`}
          tone={stock.lowStockCount + stock.outOfStockVariants > 0 ? "warn" : "ok"}
        />
        <StatCard
          icon={Workflow}
          label="Job gagal"
          value={String(jobs.failed)}
          hint={`${jobs.total} total job · ${jobs.active} aktif/antre`}
          tone={jobs.failed > 0 ? "danger" : "ok"}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <section className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight">
                Order per status
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Distribusi seluruh order storefront dan POS.
              </p>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {STATUSES.map((status) => (
              <div
                key={status}
                className="rounded-2xl border border-border/70 bg-background/60 p-3.5"
              >
                <dt>
                  <OrderStatusBadge status={status} />
                </dt>
                <dd className="mt-2.5 font-display text-3xl font-semibold tabular-nums">
                  {orders.byStatus[status]}
                </dd>
                <dd className="text-xs text-muted-foreground">
                  {ORDER_STATUS_LABEL[status]}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 border-t border-border/70 pt-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">Order terbaru</h3>
              <Link
                href="/admin/orders"
                className="inline-flex items-center gap-1 rounded-full text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                Lihat semua
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
            {orders.recent.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                Belum ada order masuk.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border/60">
                {orders.recent.map((order) => (
                  <li
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-medium hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                      >
                        {order.code}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {order.customerName} · {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <OrderStatusBadge status={order.status} />
                      <span className="min-w-24 text-right font-medium tabular-nums">
                        {formatRupiah(order.totalAmount)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight">
                Stok perlu perhatian
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Varian dengan stok di bawah satu roll penuh.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="rounded-full">
              <Link href="/admin/stock">Semua stok</Link>
            </Button>
          </div>

          {stock.lowStockVariants.length === 0 ? (
            <div className="mt-5 flex items-center gap-3 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
              <PackageCheck className="size-5 shrink-0 text-emerald-700" aria-hidden="true" />
              Semua varian aktif memiliki stok di atas satu roll.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border/60">
              {stock.lowStockVariants.map((variant) => (
                <li
                  key={variant.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/admin/stock/${variant.id}`}
                      className="font-medium hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                    >
                      {variant.fabricName} · {variant.colorName}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {variant.sku} · {formatMeters(variant.stockMeters)} (1 roll{" "}
                      {variant.metersPerRoll} m)
                    </p>
                  </div>
                  <StockBadge status={variant.stockStatus} />
                </li>
              ))}
            </ul>
          )}
          {stock.lowStockVariants.length <
          stock.lowStockCount + stock.outOfStockVariants ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Menampilkan {stock.lowStockVariants.length} dari{" "}
              {stock.lowStockCount + stock.outOfStockVariants} varian yang perlu
              perhatian.
            </p>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  icon: typeof Layers;
  label: string;
  value: string;
  hint: string;
  tone?: "default" | "ok" | "warn" | "danger";
}) {
  return (
    <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
          {label}
        </p>
        <span
          className={
            tone === "warn"
              ? "inline-flex size-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-800"
              : tone === "danger"
                ? "inline-flex size-8 items-center justify-center rounded-xl bg-destructive/10 text-destructive"
                : tone === "ok"
                  ? "inline-flex size-8 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-800"
                  : "inline-flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary"
          }
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 font-display text-3xl font-semibold tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{hint}</p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-2 h-10 w-56" />
        <Skeleton className="mt-2 h-4 w-72" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Skeleton className="h-96 rounded-3xl" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    </div>
  );
}
