"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChannelBadge,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/order-badges";
import { fetchAdminOrders } from "@/lib/api";
import { formatDateTime, formatRupiah } from "@/lib/format";
import type { OrderChannel, OrderStatus } from "@/lib/types";

const STATUS_OPTIONS: Array<{ value: OrderStatus | ""; label: string }> = [
  { value: "", label: "Semua status" },
  { value: "PENDING", label: "Menunggu" },
  { value: "CONFIRMED", label: "Dikonfirmasi" },
  { value: "READY", label: "Siap" },
  { value: "COMPLETED", label: "Selesai" },
  { value: "CANCELLED", label: "Dibatalkan" },
];

const CHANNEL_OPTIONS: Array<{ value: OrderChannel | ""; label: string }> = [
  { value: "", label: "Semua channel" },
  { value: "STOREFRONT", label: "Storefront" },
  { value: "POS", label: "POS" },
];

export function OrdersView() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [channel, setChannel] = useState<OrderChannel | "">("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = searchInput.trim();
      setSearch((current) => {
        if (current !== next) {
          setPage(1);
          return next;
        }
        return current;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const query = useQuery({
    queryKey: ["admin", "orders", { status, channel, search, page }],
    queryFn: ({ signal }) =>
      fetchAdminOrders({ status, channel, search, page }, signal),
    placeholderData: keepPreviousData,
  });

  const orders = query.data?.items ?? [];
  const meta = query.data?.meta;
  const isFiltered = Boolean(search || status || channel);

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setChannel("");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Penjualan
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Daftar order
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Order storefront dan POS, lengkap dengan status pembayaran dan
            progres pemenuhan.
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
            <Link href="/admin/pos">Buat order POS</Link>
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto_auto] lg:items-end">
          <div>
            <label htmlFor="orders-search" className="sr-only">
              Cari kode order, nama, atau telepon
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="orders-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Cari kode, nama, atau nomor telepon…"
                className="h-10 rounded-full bg-background pl-9 pr-9 text-sm"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <div>
            <label
              htmlFor="orders-status"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Status
            </label>
            <select
              id="orders-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as OrderStatus | "");
                setPage(1);
              }}
              className="h-10 w-full rounded-full border border-input bg-background px-3.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 lg:w-44"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="orders-channel"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Channel
            </label>
            <select
              id="orders-channel"
              value={channel}
              onChange={(event) => {
                setChannel(event.target.value as OrderChannel | "");
                setPage(1);
              }}
              className="h-10 w-full rounded-full border border-input bg-background px-3.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 lg:w-40"
            >
              {CHANNEL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {isFiltered ? (
            <Button
              type="button"
              variant="ghost"
              onClick={resetFilters}
              className="h-10 rounded-full px-4 text-sm"
            >
              Reset filter
            </Button>
          ) : (
            <span className="hidden lg:block" />
          )}
        </div>
      </div>

      {query.isPending ? (
        <div className="space-y-2 rounded-3xl border border-border/80 bg-card p-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      ) : query.isError ? (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/25 bg-card p-8 text-center"
        >
          <p className="font-display text-2xl font-semibold">
            Gagal memuat daftar order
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
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <p className="font-display text-xl font-semibold">
            {isFiltered ? "Tidak ada order yang cocok" : "Belum ada order"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isFiltered
              ? "Ubah filter status, channel, atau kata kunci pencarian."
              : "Order dari storefront atau POS akan muncul di sini."}
          </p>
          {isFiltered ? (
            <Button
              type="button"
              variant="outline"
              onClick={resetFilters}
              className="mt-4 h-9 rounded-full px-4"
            >
              Reset filter
            </Button>
          ) : (
            <Button asChild className="mt-4 h-9 rounded-full px-4">
              <Link href="/admin/pos">Buat order POS pertama</Link>
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-4">Kode</TableHead>
                  <TableHead className="px-4">Channel</TableHead>
                  <TableHead className="px-4">Pelanggan</TableHead>
                  <TableHead className="px-4 text-right">Item</TableHead>
                  <TableHead className="px-4 text-right">Total</TableHead>
                  <TableHead className="px-4">Status</TableHead>
                  <TableHead className="px-4">Pembayaran</TableHead>
                  <TableHead className="px-4">Waktu</TableHead>
                  <TableHead className="px-4 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="px-4 py-3">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                      >
                        {order.code}
                      </Link>
                    </TableCell>
                    <TableCell className="px-4">
                      <ChannelBadge channel={order.channel} />
                    </TableCell>
                    <TableCell className="px-4 whitespace-normal">
                      <p className="font-medium">{order.customerName}</p>
                      <p className="text-xs text-muted-foreground">
                        {order.customerPhone}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 text-right tabular-nums">
                      {order.itemCount}
                    </TableCell>
                    <TableCell className="px-4 text-right font-medium tabular-nums">
                      {formatRupiah(order.totalAmount)}
                    </TableCell>
                    <TableCell className="px-4">
                      <OrderStatusBadge status={order.status} />
                    </TableCell>
                    <TableCell className="px-4">
                      <PaymentStatusBadge status={order.paymentStatus} />
                    </TableCell>
                    <TableCell className="px-4 text-xs text-muted-foreground">
                      {formatDateTime(order.createdAt)}
                    </TableCell>
                    <TableCell className="px-4 text-right">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                      >
                        <Link href={`/admin/orders/${order.id}`}>
                          Detail
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {meta ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Halaman {meta.page} dari {Math.max(meta.totalPages, 1)} ·{" "}
                {meta.total} order
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || query.isFetching}
                  onClick={() => setPage((current) => Math.max(current - 1, 1))}
                  className="rounded-full"
                >
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                  Sebelumnya
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= meta.totalPages || query.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                  className="rounded-full"
                >
                  Berikutnya
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
