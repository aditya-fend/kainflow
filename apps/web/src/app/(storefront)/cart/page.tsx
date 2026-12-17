"use client";

import Link from "next/link";
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useCart } from "@/components/cart/cart-provider";
import { getSwatchStyle } from "@/lib/color-swatch";
import { formatMeters, formatRupiah } from "@/lib/format";
import { lineTotal, type CartItem } from "@/lib/cart";

export default function CartPage() {
  const {
    items,
    hydrated,
    total,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  function decrease(item: CartItem) {
    if (item.quantity <= item.minQuantity) {
      return;
    }
    updateQuantity(item.key, item.quantity - 1);
  }

  function increase(item: CartItem) {
    if (item.quantity >= item.maxQuantity) {
      toast.info(
        `Stok tersisa ${item.maxQuantity} ${item.unit === "METER" ? "meter" : "roll"}.`,
      );
      return;
    }
    updateQuantity(item.key, item.quantity + 1);
  }

  function handleRemove(item: CartItem) {
    removeItem(item.key);
    toast.success(`${item.fabricName} dihapus dari keranjang.`);
  }

  if (!hydrated) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <Skeleton className="h-10 w-48" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-64 w-full rounded-3xl" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-20 text-center sm:px-6">
        <span className="inline-flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ShoppingBag className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Keranjang masih kosong
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          Pilih kain dari katalog, tentukan varian serta satuan ecer atau roll,
          lalu kembalikan ke sini untuk mengirim pesanan.
        </p>
        <Button asChild size="lg" className="mt-6 h-11 rounded-full px-6">
          <Link href="/">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Lihat koleksi kain
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Ringkasan pesanan
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">
            Keranjang
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {items.length} jenis kain · tersimpan di browser ini
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Kosongkan seluruh keranjang?")) {
              clearCart();
              toast.success("Keranjang dikosongkan.");
            }
          }}
          className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          Hapus semua
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="space-y-4">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:p-5"
            >
              <div
                style={getSwatchStyle(item.colorName, item.motifName)}
                className="h-24 w-full shrink-0 rounded-xl border border-border/60 sm:h-24 sm:w-24"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/kain/${item.fabricSlug}`}
                      className="font-display text-xl font-semibold leading-tight tracking-tight hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                    >
                      {item.fabricName}
                    </Link>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.colorName} · {item.variantSku}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(item)}
                    aria-label={`Hapus ${item.fabricName} ${item.colorName} dari keranjang`}
                    className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">
                      {item.unit === "METER"
                        ? `Ecer · ${formatRupiah(item.unitPrice)}/m`
                        : `Roll · ${formatRupiah(item.unitPrice)}/roll (${formatMeters(item.metersPerUnit)})`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Maks. {item.maxQuantity}{" "}
                      {item.unit === "METER" ? "meter" : "roll"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label={`Kurangi jumlah ${item.fabricName}`}
                      disabled={item.quantity <= item.minQuantity}
                      onClick={() => decrease(item)}
                      className="rounded-lg"
                    >
                      <Minus className="size-3.5" aria-hidden="true" />
                    </Button>
                    <span
                      className="min-w-14 text-center text-sm font-semibold tabular-nums"
                      aria-label={`Jumlah ${item.quantity} ${item.unit === "METER" ? "meter" : "roll"}`}
                    >
                      {item.quantity}{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        {item.unit === "METER" ? "m" : "roll"}
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label={`Tambah jumlah ${item.fabricName}`}
                      disabled={item.quantity >= item.maxQuantity}
                      onClick={() => increase(item)}
                      className="rounded-lg"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border/70 pt-3 sm:w-28 sm:shrink-0 sm:flex-col sm:items-end sm:justify-center sm:border-0 sm:pt-0">
                <span className="text-xs text-muted-foreground sm:hidden">
                  Subtotal
                </span>
                <span className="font-display text-xl font-semibold tabular-nums">
                  {formatRupiah(lineTotal(item))}
                </span>
              </div>
            </li>
          ))}
        </ul>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-sm">
            <h2 className="font-display text-2xl font-semibold tracking-tight">
              Ringkasan
            </h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="font-medium tabular-nums">
                  {formatRupiah(total)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Pengiriman</dt>
                <dd className="text-right text-xs text-muted-foreground">
                  Dikonfirmasi admin
                </dd>
              </div>
              <Separator />
              <div className="flex items-baseline justify-between gap-2">
                <dt className="font-medium">Total estimasi</dt>
                <dd className="font-display text-2xl font-semibold tabular-nums">
                  {formatRupiah(total)}
                </dd>
              </div>
            </dl>

            <Button
              type="button"
              size="lg"
              disabled
              className="mt-6 h-12 w-full rounded-xl text-sm font-semibold"
            >
              Lanjut ke checkout
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Checkout storefront tersedia di increment berikutnya (orders &
              reservasi stok).
            </p>

            <Button
              asChild
              variant="ghost"
              className="mt-3 h-10 w-full rounded-full text-sm"
            >
              <Link href="/">
                <ArrowLeft className="size-4" aria-hidden="true" />
                Lanjut pilih kain
              </Link>
            </Button>
          </div>
          <p className="mt-3 px-2 text-center text-xs leading-5 text-muted-foreground">
            Harga dan stok akan divalidasi ulang oleh server saat pesanan dibuat.
          </p>
        </aside>
      </div>
    </div>
  );
}
