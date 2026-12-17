"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { ArrowLeft, Loader2, Send, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/components/cart/cart-provider";
import { createStorefrontOrder } from "@/lib/api";
import { lineTotal } from "@/lib/cart";
import { getSwatchDotStyle } from "@/lib/color-swatch";
import { formatRupiah } from "@/lib/format";
import { saveLastOrder } from "@/lib/order-success";
import { checkoutSchema, type CheckoutFormValues } from "@/lib/schemas";

function createIdempotencyKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function CheckoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { items, hydrated, total, clearCart } = useCart();
  const [idempotencyKey] = useState(createIdempotencyKey);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      customerAddress: "",
      note: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (values: CheckoutFormValues) =>
      createStorefrontOrder(
        {
          customerName: values.customerName,
          customerPhone: values.customerPhone,
          customerAddress: values.customerAddress,
          note: values.note ? values.note : undefined,
          items: items.map((item) => ({
            variantId: item.variantId,
            unit: item.unit,
            quantity: item.quantity,
          })),
        },
        idempotencyKey,
      ),
    onSuccess: (order) => {
      saveLastOrder(order);
      clearCart();
      toast.success(`Pesanan ${order.code} berhasil dibuat.`);
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
      void queryClient.invalidateQueries({ queryKey: ["fabric"] });
      router.push("/sukses");
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (items.length === 0) {
      return;
    }
    mutation.mutate(values);
  });

  if (!hydrated) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <Skeleton className="h-10 w-56" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <Skeleton className="h-96 w-full rounded-3xl" />
          <Skeleton className="h-72 w-full rounded-3xl" />
        </div>
      </div>
    );
  }

  if (mutation.isSuccess) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-24 text-center sm:px-6">
        <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
        <p className="mt-4 text-sm text-muted-foreground">
          Mengarahkan ke halaman sukses…
        </p>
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
          Tidak ada item untuk di-checkout
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
          Keranjang Anda kosong. Pilih kain terlebih dahulu sebelum mengisi
          form pengiriman.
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
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link
          href="/cart"
          className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke keranjang
        </Link>
      </nav>

      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
          Data pengiriman
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">
          Checkout
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Lengkapi data berikut. Tim kami akan mengonfirmasi pesanan dan
          pengiriman lewat kontak yang Anda cantumkan.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <form
          onSubmit={onSubmit}
          noValidate
          className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm sm:p-7"
        >
          <div className="space-y-5">
            <div>
              <Label htmlFor="customerName" className="text-sm font-medium">
                Nama pelanggan <span className="text-destructive">*</span>
              </Label>
              <Input
                id="customerName"
                autoComplete="name"
                placeholder="Contoh: Rina Wijaya"
                aria-invalid={Boolean(errors.customerName)}
                aria-describedby={
                  errors.customerName ? "customerName-error" : undefined
                }
                className="mt-1.5 h-11 rounded-xl bg-background px-3"
                {...register("customerName")}
              />
              {errors.customerName ? (
                <p
                  id="customerName-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-destructive"
                >
                  {errors.customerName.message}
                </p>
              ) : null}
            </div>

            <div>
              <Label htmlFor="customerPhone" className="text-sm font-medium">
                Nomor WhatsApp / telepon{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Input
                id="customerPhone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0812-3456-7890"
                aria-invalid={Boolean(errors.customerPhone)}
                aria-describedby={
                  errors.customerPhone ? "customerPhone-error" : undefined
                }
                className="mt-1.5 h-11 rounded-xl bg-background px-3"
                {...register("customerPhone")}
              />
              {errors.customerPhone ? (
                <p
                  id="customerPhone-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-destructive"
                >
                  {errors.customerPhone.message}
                </p>
              ) : null}
            </div>

            <div>
              <Label htmlFor="customerAddress" className="text-sm font-medium">
                Alamat pengiriman <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="customerAddress"
                autoComplete="street-address"
                rows={3}
                placeholder="Jalan, nomor, kelurahan, kota, kode pos"
                aria-invalid={Boolean(errors.customerAddress)}
                aria-describedby={
                  errors.customerAddress
                    ? "customerAddress-error"
                    : "customerAddress-hint"
                }
                className="mt-1.5 min-h-24 rounded-xl bg-background px-3 py-2.5"
                {...register("customerAddress")}
              />
              <p
                id="customerAddress-hint"
                className="mt-1 text-xs text-muted-foreground"
              >
                Untuk order storefront, alamat pengiriman wajib diisi.
              </p>
              {errors.customerAddress ? (
                <p
                  id="customerAddress-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-destructive"
                >
                  {errors.customerAddress.message}
                </p>
              ) : null}
            </div>

            <div>
              <Label htmlFor="note" className="text-sm font-medium">
                Catatan (opsional)
              </Label>
              <Textarea
                id="note"
                rows={2}
                placeholder="Mis. jam kirim yang diinginkan atau catatan pemotongan"
                aria-invalid={Boolean(errors.note)}
                aria-describedby={errors.note ? "note-error" : undefined}
                className="mt-1.5 min-h-20 rounded-xl bg-background px-3 py-2.5"
                {...register("note")}
              />
              {errors.note ? (
                <p
                  id="note-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-destructive"
                >
                  {errors.note.message}
                </p>
              ) : null}
            </div>
          </div>

          {mutation.isError ? (
            <div
              role="alert"
              className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/5 p-4 text-sm"
            >
              <p className="font-medium text-destructive">
                Pesanan belum berhasil dibuat
              </p>
              <p className="mt-1 leading-6 text-foreground/80">
                {mutation.error instanceof Error
                  ? mutation.error.message
                  : "Terjadi kesalahan tak terduga. Silakan coba lagi."}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Anda bisa mengulang dengan tombol yang sama — sistem memakai
                kunci idempotensi yang sama sehingga tidak membuat order ganda.
                Jika stok berubah, sesuaikan jumlah di keranjang.
              </p>
            </div>
          ) : null}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              type="submit"
              size="lg"
              disabled={mutation.isPending}
              className="h-12 flex-1 rounded-xl text-sm font-semibold"
            >
              {mutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-4" aria-hidden="true" />
              )}
              {mutation.isPending
                ? "Mengirim pesanan…"
                : mutation.isError
                  ? "Coba kirim ulang"
                  : "Kirim pesanan"}
            </Button>
            <Button
              asChild
              variant="ghost"
              className="h-12 rounded-xl px-5 text-sm"
            >
              <Link href="/cart">Ubah keranjang</Link>
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Harga dan ketersediaan stok dihitung ulang oleh server saat pesanan
            dibuat. Stok langsung direservasi setelah pesanan tersimpan.
          </p>
        </form>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-sm">
            <h2 className="font-display text-2xl font-semibold tracking-tight">
              Ringkasan pesanan
            </h2>
            <ul className="mt-5 space-y-4">
              {items.map((item) => (
                <li key={item.key} className="flex gap-3 text-sm">
                  <span
                    aria-hidden="true"
                    style={getSwatchDotStyle(item.colorName)}
                    className="mt-0.5 size-5 shrink-0 rounded-full border border-black/10"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug">
                      {item.fabricName}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.colorName} · {item.quantity}{" "}
                      {item.unit === "METER" ? "m" : "roll"}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium tabular-nums">
                    {formatRupiah(lineTotal(item))}
                  </span>
                </li>
              ))}
            </ul>
            <Separator className="my-5" />
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium">Total estimasi</span>
              <span className="font-display text-2xl font-semibold tabular-nums">
                {formatRupiah(total)}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Ongkos kirim dikonfirmasi admin setelah pesanan dibuat.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
