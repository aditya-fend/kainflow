"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FabricCard } from "@/components/storefront/fabric-card";
import { fetchCatalog } from "@/lib/api";
import { cn } from "@/lib/utils";

export function CatalogBrowser() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const query = useQuery({
    queryKey: ["catalog", { search, category }],
    queryFn: ({ signal }) => fetchCatalog({ search, category }, signal),
    placeholderData: keepPreviousData,
  });

  const categories = query.data?.meta.categories ?? [];
  const fabrics = query.data?.items ?? [];
  const isFiltered = Boolean(search || category);

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setCategory("");
  }

  return (
    <section
      id="katalog"
      aria-labelledby="katalog-heading"
      className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6"
    >
      <div className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card/80 p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="katalog-heading"
              className="font-display text-2xl font-semibold tracking-tight"
            >
              Koleksi kain
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Harga ecer per meter dan harga roll sudah tertera. Stok
              diperbarui dari gudang.
            </p>
          </div>
          {query.data ? (
            <p
              className="text-sm text-muted-foreground sm:text-right"
              aria-live="polite"
            >
              {fabrics.length} kain ditemukan
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <label htmlFor="catalog-search" className="sr-only">
              Cari nama kain, warna, atau kategori
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="catalog-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Cari kain, warna, atau motif…"
              className="h-11 rounded-full bg-background pl-9 pr-9 text-sm"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Hapus kata kunci pencarian"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Filter kategori kain"
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={category === ""}
              onClick={() => setCategory("")}
              className={cn(
                "h-9 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                category === ""
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              Semua
            </button>
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
                className={cn(
                  "h-9 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                  category === item
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8">
        {query.isPending ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-2xl border border-border/80 bg-card"
              >
                <Skeleton className="h-44 w-full rounded-none" />
                <div className="space-y-3 p-5">
                  <Skeleton className="h-6 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="h-16 w-full rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/25 bg-card px-6 py-14 text-center"
          >
            <p className="font-display text-xl font-semibold">
              Katalog gagal dimuat
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              {query.error instanceof Error
                ? query.error.message
                : "Terjadi kesalahan tak terduga. Coba lagi."}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void query.refetch()}
              className="mt-2 h-10 rounded-full px-5"
            >
              Coba lagi
            </Button>
          </div>
        ) : fabrics.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card/70 px-6 py-14 text-center">
            <p className="font-display text-xl font-semibold">
              Kain tidak ditemukan
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              Coba kata kunci lain atau hapus filter kategori untuk melihat
              semua koleksi.
            </p>
            {isFiltered ? (
              <Button
                type="button"
                variant="outline"
                onClick={resetFilters}
                className="mt-2 h-10 rounded-full px-5"
              >
                Reset filter
              </Button>
            ) : null}
          </div>
        ) : (
          <div
            className={cn(
              "grid gap-5 sm:grid-cols-2 lg:grid-cols-3",
              query.isFetching && "opacity-80 transition-opacity",
            )}
          >
            {fabrics.map((fabric) => (
              <FabricCard key={fabric.id} fabric={fabric} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
