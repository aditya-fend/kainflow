"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { History, RefreshCw, Search, X } from "lucide-react";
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
import { StockBadge } from "@/components/storefront/stock-badge";
import { fetchAdminVariants } from "@/lib/api";
import { getSwatchDotStyle } from "@/lib/color-swatch";
import { formatMeters, formatRupiah } from "@/lib/format";

export function StockView() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const query = useQuery({
    queryKey: ["admin", "variants", { search }],
    queryFn: ({ signal }) => fetchAdminVariants(search, signal),
    placeholderData: keepPreviousData,
  });

  const variants = query.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Inventori
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Stok kain
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Stok disimpan dalam meter. Setiap perubahan tercatat di riwayat
            pergerakan.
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <label htmlFor="stock-search" className="sr-only">
              Cari kain, SKU, warna, atau kategori
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="stock-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Cari kain, SKU, warna, kategori…"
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
          {query.data ? (
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {query.data.meta.total} varian
            </p>
          ) : null}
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
            Gagal memuat stok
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
      ) : variants.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <p className="font-display text-xl font-semibold">
            Tidak ada varian ditemukan
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Coba kata kunci lain atau hapus filter pencarian.
          </p>
          {search ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSearchInput("");
                setSearch("");
              }}
              className="mt-4 h-9 rounded-full px-4"
            >
              Reset pencarian
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">Kain &amp; varian</TableHead>
                <TableHead className="px-4">SKU</TableHead>
                <TableHead className="px-4 text-right">Stok</TableHead>
                <TableHead className="px-4 text-right">Ecer / Roll</TableHead>
                <TableHead className="px-4">Status</TableHead>
                <TableHead className="px-4 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {variants.map((variant) => (
                <TableRow key={variant.id}>
                  <TableCell className="px-4 py-3 whitespace-normal">
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        style={getSwatchDotStyle(variant.colorName)}
                        className="size-5 shrink-0 rounded-full border border-black/10"
                      />
                      <div className="min-w-0">
                        <p className="font-medium leading-snug">
                          {variant.fabricName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {variant.colorName}
                          {variant.motifName &&
                          !variant.colorName
                            .toLowerCase()
                            .includes(variant.motifName.toLowerCase())
                            ? ` · ${variant.motifName}`
                            : ""}{" "}
                          · {variant.fabricCategory}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 font-mono text-xs">
                    {variant.sku}
                  </TableCell>
                  <TableCell className="px-4 text-right">
                    <p className="font-semibold tabular-nums">
                      {formatMeters(variant.stockMeters)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {variant.rollsAvailable} roll utuh ·{" "}
                      {variant.metersPerRoll} m/roll
                    </p>
                  </TableCell>
                  <TableCell className="px-4 text-right">
                    <p className="tabular-nums">
                      {formatRupiah(variant.pricePerMeterEcer)}/m
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatRupiah(variant.pricePerRoll)}/roll
                    </p>
                  </TableCell>
                  <TableCell className="px-4">
                    <StockBadge status={variant.stockStatus} />
                  </TableCell>
                  <TableCell className="px-4 text-right">
                    <Button asChild variant="outline" size="sm" className="rounded-full">
                      <Link href={`/admin/stock/${variant.id}`}>
                        <History className="size-3.5" aria-hidden="true" />
                        Riwayat
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
