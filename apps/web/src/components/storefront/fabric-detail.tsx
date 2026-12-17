"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StockBadge } from "@/components/storefront/stock-badge";
import { useCart } from "@/components/cart/cart-provider";
import { fetchFabric } from "@/lib/api";
import { getSwatchDotStyle, getSwatchStyle } from "@/lib/color-swatch";
import {
  createCartItem,
  getQuantityBounds,
  validateQuantity,
} from "@/lib/cart";
import { formatMeters, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OrderUnit, PublicVariant } from "@/lib/types";

export function FabricDetail({ slug }: { slug: string }) {
  const { addItem } = useCart();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [unit, setUnit] = useState<OrderUnit>("METER");
  const [quantityInput, setQuantityInput] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["fabric", slug],
    queryFn: ({ signal }) => fetchFabric(slug, signal),
  });

  if (query.isPending) {
    return <FabricDetailSkeleton />;
  }

  if (query.isError || !query.data) {
    const notFound =
      query.error instanceof Error && query.error.message.includes("tidak ditemukan");

    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-4 py-24 text-center sm:px-6">
        <p className="font-display text-3xl font-semibold">
          {notFound ? "Kain tidak ditemukan" : "Gagal memuat detail kain"}
        </p>
        <p className="text-sm text-muted-foreground">
          {notFound
            ? "Mungkin kain sudah tidak aktif atau tautannya berubah."
            : query.error instanceof Error
              ? query.error.message
              : "Terjadi kesalahan tak terduga."}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            className="h-10 rounded-full px-5"
          >
            Coba lagi
          </Button>
          <Button asChild className="h-10 rounded-full px-5">
            <Link href="/">Kembali ke katalog</Link>
          </Button>
        </div>
      </div>
    );
  }

  const fabric = query.data;
  const variants = fabric.variants;
  const selectedVariant: PublicVariant =
    variants.find((variant) => variant.id === selectedId) ??
    variants.find((variant) => variant.stockStatus !== "OUT") ??
    variants[0];

  const bounds = getQuantityBounds(selectedVariant, unit);
  const quantity =
    quantityInput === null ? bounds.min : Number(quantityInput);
  const validationError = validateQuantity(selectedVariant, unit, quantity);
  const outOfStock = selectedVariant.stockStatus === "OUT";
  const rollAvailable = bounds.max >= 1;
  const unitPrice =
    unit === "ROLL"
      ? selectedVariant.pricePerRoll
      : selectedVariant.pricePerMeterEcer;
  const lineTotal =
    Number.isFinite(quantity) && quantity > 0 ? unitPrice * quantity : 0;

  function selectVariant(variant: PublicVariant) {
    setSelectedId(variant.id);
    setQuantityInput(null);
    if (
      unit === "ROLL" &&
      Math.floor(variant.stockMeters / variant.metersPerRoll) < 1
    ) {
      setUnit("METER");
    }
  }

  function selectUnit(nextUnit: OrderUnit) {
    setUnit(nextUnit);
    setQuantityInput(null);
  }

  function stepQuantity(direction: -1 | 1) {
    const base = Number.isInteger(quantity) ? quantity : bounds.min;
    const next = Math.min(Math.max(base + direction, bounds.min), bounds.max);
    setQuantityInput(String(next));
  }

  function handleAddToCart() {
    if (validationError || outOfStock) {
      return;
    }

    const item = createCartItem(fabric, selectedVariant, unit, quantity);
    const result = addItem(item);

    if (result.capped) {
      toast.info("Jumlah disesuaikan dengan stok tersedia.", {
        description: `${fabric.name} · ${selectedVariant.colorName} — total di keranjang ${result.quantity} ${unit === "METER" ? "meter" : "roll"}.`,
      });
      return;
    }

    toast.success(`${fabric.name} masuk keranjang.`, {
      description: `${selectedVariant.colorName} · ${result.quantity} ${unit === "METER" ? "meter" : "roll"} · ${formatRupiah(lineTotal)}`,
    });
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          Kembali ke katalog
        </Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div>
          <div className="relative overflow-hidden rounded-3xl border border-border/80 shadow-sm">
            <div
              style={getSwatchStyle(
                selectedVariant.colorName,
                selectedVariant.motifName,
              )}
              className="aspect-[4/3] w-full"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/5"
            />
            <div className="absolute left-4 top-4 flex flex-wrap gap-2">
              <span className="rounded-full border border-white/30 bg-background/90 px-3 py-1 text-xs font-semibold text-foreground backdrop-blur">
                {fabric.category}
              </span>
              <StockBadge
                status={selectedVariant.stockStatus}
                className="shadow-sm backdrop-blur"
              />
            </div>
            <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 text-white">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-white/80">
                  Varian dipilih
                </p>
                <p className="mt-0.5 font-display text-2xl font-semibold">
                  {selectedVariant.colorName}
                </p>
              </div>
              <p className="rounded-full bg-black/35 px-3 py-1 text-xs font-medium backdrop-blur">
                {selectedVariant.sku}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {variants.map((variant) => {
              const active = variant.id === selectedVariant.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectVariant(variant)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  <span
                    aria-hidden="true"
                    style={getSwatchDotStyle(variant.colorName)}
                    className="size-4 rounded-full border border-black/10"
                  />
                  {variant.colorName}
                  {variant.stockStatus === "OUT" ? (
                    <span className="text-[11px] text-destructive">habis</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="mt-8 rounded-2xl border border-border/80 bg-card p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold tracking-tight">
              Tentang kain
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              {fabric.description}
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border/70 pt-5 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Kategori
                </dt>
                <dd className="mt-1 font-medium">{fabric.category}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Isi per roll
                </dt>
                <dd className="mt-1 font-medium">
                  {formatMeters(selectedVariant.metersPerRoll)}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  MoQ ecer
                </dt>
                <dd className="mt-1 font-medium">
                  {selectedVariant.minEcerMeters} meter
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  SKU varian
                </dt>
                <dd className="mt-1 font-medium">{selectedVariant.sku}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Stok tersedia
                </dt>
                <dd className="mt-1 font-medium">
                  {formatMeters(selectedVariant.stockMeters)}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Roll utuh
                </dt>
                <dd className="mt-1 font-medium">
                  {selectedVariant.rollsAvailable} roll
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              {fabric.category}
            </p>
            <h1 className="mt-2 font-display text-4xl font-semibold leading-[1.1] tracking-tight">
              {fabric.name}
            </h1>

            <div className="mt-6 space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Varian warna
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {variants.map((variant) => {
                    const active = variant.id === selectedVariant.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => selectVariant(variant)}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                          active
                            ? "border-primary bg-primary/10"
                            : "border-border bg-background hover:border-primary/40",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          style={getSwatchDotStyle(variant.colorName)}
                          className="size-4 rounded-full border border-black/10"
                        />
                        {variant.colorName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div role="group" aria-label="Pilih satuan pembelian">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Satuan
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={unit === "METER"}
                    onClick={() => selectUnit("METER")}
                    className={cn(
                      "rounded-xl border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                      unit === "METER"
                        ? "border-primary bg-primary/10"
                        : "border-border bg-background hover:border-primary/40",
                    )}
                  >
                    <span className="block text-sm font-semibold">Ecer</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {formatRupiah(selectedVariant.pricePerMeterEcer)}/m · min{" "}
                      {selectedVariant.minEcerMeters} m
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={unit === "ROLL"}
                    disabled={!rollAvailable}
                    onClick={() => selectUnit("ROLL")}
                    className={cn(
                      "rounded-xl border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-50",
                      unit === "ROLL"
                        ? "border-primary bg-primary/10"
                        : "border-border bg-background hover:border-primary/40",
                    )}
                  >
                    <span className="block text-sm font-semibold">Roll</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {formatRupiah(selectedVariant.pricePerRoll)}/roll ·{" "}
                      {selectedVariant.metersPerRoll} m
                    </span>
                  </button>
                </div>
                {!rollAvailable && !outOfStock ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Stok tersisa {formatMeters(selectedVariant.stockMeters)} —
                    belum mencapai satu roll penuh ({selectedVariant.metersPerRoll} m).
                  </p>
                ) : null}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="quantity"
                    className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Jumlah ({unit === "METER" ? "meter" : "roll"})
                  </label>
                  <span className="text-xs text-muted-foreground">
                    {unit === "METER"
                      ? `Min ${bounds.min} · Maks ${bounds.max} m`
                      : `Min 1 · Maks ${bounds.max} roll`}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Kurangi jumlah"
                    disabled={outOfStock || quantity <= bounds.min}
                    onClick={() => stepQuantity(-1)}
                    className="size-11 rounded-xl"
                  >
                    <Minus className="size-4" aria-hidden="true" />
                  </Button>
                  <input
                    id="quantity"
                    type="number"
                    inputMode="numeric"
                    min={bounds.min}
                    max={Math.max(bounds.max, bounds.min)}
                    step={1}
                    disabled={outOfStock}
                    value={Number.isNaN(quantity) ? "" : quantity}
                    onChange={(event) =>
                      setQuantityInput(event.target.value)
                    }
                    onBlur={() => {
                      if (quantityInput === null) {
                        return;
                      }
                      const parsed = Number(quantityInput);
                      if (
                        !Number.isInteger(parsed) ||
                        validateQuantity(selectedVariant, unit, parsed)
                      ) {
                        setQuantityInput(null);
                      }
                    }}
                    aria-invalid={Boolean(validationError)}
                    aria-describedby={
                      validationError ? "quantity-error" : undefined
                    }
                    className="h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-center text-base font-semibold tabular-nums outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Tambah jumlah"
                    disabled={outOfStock || quantity >= bounds.max}
                    onClick={() => stepQuantity(1)}
                    className="size-11 rounded-xl"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                  </Button>
                </div>
                {validationError ? (
                  <p
                    id="quantity-error"
                    role="alert"
                    className="mt-2 text-xs font-medium text-destructive"
                  >
                    {validationError}
                  </p>
                ) : null}
              </div>

              <div className="rounded-2xl bg-muted/70 p-4">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">
                    Harga {unit === "METER" ? "per meter" : "per roll"}
                  </span>
                  <span className="font-medium">{formatRupiah(unitPrice)}</span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-border/70 pt-3">
                  <span className="text-sm font-medium">Estimasi total</span>
                  <span className="font-display text-2xl font-semibold tabular-nums">
                    {formatRupiah(lineTotal)}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                size="lg"
                disabled={Boolean(validationError) || outOfStock}
                onClick={handleAddToCart}
                className="h-12 w-full rounded-xl text-sm font-semibold"
              >
                <ShoppingBag className="size-4" aria-hidden="true" />
                {outOfStock ? "Stok habis" : "Tambah ke keranjang"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Harga dan ketersediaan final dihitung ulang oleh server saat
                pesanan dibuat.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function FabricDetailSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <Skeleton className="h-5 w-36 rounded-full" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div>
          <Skeleton className="aspect-[4/3] w-full rounded-3xl" />
          <div className="mt-5 flex gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-28 rounded-full" />
          </div>
          <Skeleton className="mt-8 h-44 w-full rounded-2xl" />
        </div>
        <div className="rounded-3xl border border-border/80 bg-card p-7">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="mt-3 h-10 w-3/4" />
          <div className="mt-6 space-y-4">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
