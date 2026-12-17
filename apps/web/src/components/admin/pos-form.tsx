"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Controller,
  get,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { OrderStatusBadge } from "@/components/orders/order-badges";
import { createPosOrder, fetchAdminVariants } from "@/lib/api";
import { getQuantityBounds } from "@/lib/cart";
import { formatMeters, formatRolls, formatRupiah } from "@/lib/format";
import {
  posSchema,
  type PosFormValues,
} from "@/lib/schemas";
import type { AdminVariant, Order, OrderUnit } from "@/lib/types";
import { cn } from "@/lib/utils";

function createIdempotencyKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `pos-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function defaultPosValues(): PosFormValues {
  return {
    customerName: "Walk-in",
    customerPhone: "",
    customerAddress: "",
    note: "",
    items: [{ variantId: "", unit: "METER", quantity: 1 }],
  };
}

export function PosForm() {
  const queryClient = useQueryClient();
  const keyRef = useRef(createIdempotencyKey());
  const [lastOrder, setLastOrder] = useState<Order | null>(null);

  const variantsQuery = useQuery({
    queryKey: ["admin", "variants", { search: "" }],
    queryFn: ({ signal }) => fetchAdminVariants("", signal),
  });

  const variants = variantsQuery.data?.items ?? [];
  const variantMap = new Map(variants.map((variant) => [variant.id, variant]));

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<PosFormValues>({
    resolver: zodResolver(posSchema),
    defaultValues: defaultPosValues(),
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  const watchedItems =
    useWatch({ control, name: "items" }) ?? [];

  const mutation = useMutation({
    mutationFn: (values: PosFormValues) =>
      createPosOrder(
        {
          customerName: values.customerName,
          customerPhone: values.customerPhone,
          customerAddress: values.customerAddress
            ? values.customerAddress
            : undefined,
          note: values.note ? values.note : undefined,
          items: values.items.map((item) => ({
            variantId: item.variantId,
            unit: item.unit,
            quantity: item.quantity,
          })),
        },
        keyRef.current,
      ),
    onSuccess: (order) => {
      toast.success(`Order POS ${order.code} berhasil dibuat.`);
      setLastOrder(order);
      keyRef.current = createIdempotencyKey();
      reset(defaultPosValues());
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
      void queryClient.invalidateQueries({ queryKey: ["fabric"] });
    },
  });

  const estimatedTotal = watchedItems.reduce((sum, item) => {
    if (!item || typeof item.quantity !== "number") {
      return sum;
    }
    const variant = variantMap.get(item.variantId);
    if (!variant || !Number.isFinite(item.quantity) || item.quantity <= 0) {
      return sum;
    }
    const unitPrice =
      item.unit === "ROLL"
        ? variant.pricePerRoll
        : variant.pricePerMeterEcer;
    return sum + unitPrice * item.quantity;
  }, 0);

  const onSubmit = handleSubmit((values) => {
    let hasRowError = false;
    values.items.forEach((item, index) => {
      const variant = variantMap.get(item.variantId);
      if (!variant) {
        setError(`items.${index}.variantId`, {
          type: "manual",
          message: "Varian kain tidak ditemukan.",
        });
        hasRowError = true;
        return;
      }

      const { min, max } = getQuantityBounds(variant, item.unit);
      if (item.unit === "ROLL" && max < 1) {
        setError(`items.${index}.quantity`, {
          type: "manual",
          message: `Stok ${variant.sku} belum mencapai satu roll penuh (${variant.metersPerRoll} m).`,
        });
        hasRowError = true;
        return;
      }
      if (item.quantity < min) {
        setError(`items.${index}.quantity`, {
          type: "manual",
          message:
            item.unit === "METER"
              ? `MoQ ecer ${variant.sku} adalah ${min} meter.`
              : "Minimal pembelian 1 roll.",
        });
        hasRowError = true;
        return;
      }
      if (item.quantity > max) {
        setError(`items.${index}.quantity`, {
          type: "manual",
          message:
            item.unit === "METER"
              ? `Stok tersisa ${max} meter.`
              : `Stok tersisa ${max} roll.`,
        });
        hasRowError = true;
      }
    });

    if (hasRowError) {
      toast.error("Periksa kembali item order sebelum mengirim.");
      return;
    }

    mutation.mutate(values);
  });

  if (variantsQuery.isPending) {
    return (
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Skeleton className="h-[32rem] w-full rounded-3xl" />
        <Skeleton className="h-72 w-full rounded-3xl" />
      </div>
    );
  }

  if (variantsQuery.isError) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-destructive/25 bg-card p-8 text-center"
      >
        <p className="font-display text-2xl font-semibold">
          Gagal memuat daftar varian
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {variantsQuery.error instanceof Error
            ? variantsQuery.error.message
            : "Terjadi kesalahan tak terduga."}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void variantsQuery.refetch()}
          className="mt-4 h-10 rounded-full px-5"
        >
          Coba lagi
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Point of sale
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Order POS
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Buat order atas nama pelanggan toko atau walk-in. Harga dan stok
            dihitung ulang oleh server.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="rounded-full">
          <Link href="/admin/orders">
            Lihat semua order
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {lastOrder ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-700/25 bg-emerald-600/5 p-4"
        >
          <div>
            <p className="text-sm font-medium">
              Order POS {lastOrder.code} berhasil dibuat.
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {lastOrder.customerName} · {formatRupiah(lastOrder.totalAmount)} ·{" "}
              {lastOrder.items.length} item
            </p>
          </div>
          <div className="flex items-center gap-2">
            <OrderStatusBadge status={lastOrder.status} />
            <Button asChild size="sm" className="rounded-full">
              <Link href={`/admin/orders/${lastOrder.id}`}>
                Buka detail
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      ) : null}

      <form onSubmit={onSubmit} noValidate className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
            <h2 className="font-display text-xl font-semibold tracking-tight">
              Data pelanggan
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="pos-customerName" className="text-sm font-medium">
                  Nama pelanggan <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="pos-customerName"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.customerName)}
                  aria-describedby={
                    errors.customerName ? "pos-customerName-error" : undefined
                  }
                  className="mt-1.5 h-10 rounded-xl bg-background px-3"
                  {...register("customerName")}
                />
                {errors.customerName ? (
                  <p
                    id="pos-customerName-error"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-destructive"
                  >
                    {errors.customerName.message}
                  </p>
                ) : null}
              </div>
              <div>
                <Label htmlFor="pos-customerPhone" className="text-sm font-medium">
                  Nomor telepon <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="pos-customerPhone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  placeholder="0812-3456-7890"
                  aria-invalid={Boolean(errors.customerPhone)}
                  aria-describedby={
                    errors.customerPhone ? "pos-customerPhone-error" : undefined
                  }
                  className="mt-1.5 h-10 rounded-xl bg-background px-3"
                  {...register("customerPhone")}
                />
                {errors.customerPhone ? (
                  <p
                    id="pos-customerPhone-error"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-destructive"
                  >
                    {errors.customerPhone.message}
                  </p>
                ) : null}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="pos-customerAddress" className="text-sm font-medium">
                  Alamat (opsional)
                </Label>
                <Textarea
                  id="pos-customerAddress"
                  rows={2}
                  placeholder="Kosongkan untuk pembelian langsung di toko"
                  aria-invalid={Boolean(errors.customerAddress)}
                  className="mt-1.5 min-h-16 rounded-xl bg-background px-3 py-2.5"
                  {...register("customerAddress")}
                />
                {errors.customerAddress ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">
                    {errors.customerAddress.message}
                  </p>
                ) : null}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="pos-note" className="text-sm font-medium">
                  Catatan (opsional)
                </Label>
                <Textarea
                  id="pos-note"
                  rows={2}
                  placeholder="Mis. permintaan potong atau catatan pembayaran"
                  aria-invalid={Boolean(errors.note)}
                  className="mt-1.5 min-h-16 rounded-xl bg-background px-3 py-2.5"
                  {...register("note")}
                />
                {errors.note ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">
                    {errors.note.message}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold tracking-tight">
                  Item order
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Boleh mencampur ecer (meter) dan roll, termasuk varian sama.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({ variantId: "", unit: "METER", quantity: 1 })
                }
                disabled={fields.length >= 30}
                className="rounded-full"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Tambah item
              </Button>
            </div>

            {errors.items?.message ? (
              <p role="alert" className="mt-3 text-xs font-medium text-destructive">
                {errors.items.message}
              </p>
            ) : null}

            <div className="mt-4 space-y-4">
              {fields.map((field, index) => (
                <PosItemRow
                  key={field.id}
                  index={index}
                  control={control}
                  register={register}
                  setValue={setValue}
                  errors={errors}
                  variants={variants}
                  variantMap={variantMap}
                  canRemove={fields.length > 1}
                  onRemove={() => remove(index)}
                />
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <div className="rounded-3xl border border-border/80 bg-card p-6 shadow-sm">
            <h2 className="font-display text-xl font-semibold tracking-tight">
              Ringkasan POS
            </h2>
            <ul className="mt-4 space-y-3 text-sm">
              {watchedItems.length === 0 ? (
                <li className="text-muted-foreground">Belum ada item.</li>
              ) : (
                watchedItems.map((item, index) => {
                  const variant = item ? variantMap.get(item.variantId) : undefined;
                  if (!item || !variant) {
                    return (
                      <li
                        key={index}
                        className="rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground"
                      >
                        Item {index + 1}: pilih varian
                      </li>
                    );
                  }
                  const quantity =
                    typeof item.quantity === "number" &&
                    Number.isFinite(item.quantity)
                      ? item.quantity
                      : 0;
                  const unitPrice =
                    item.unit === "ROLL"
                      ? variant.pricePerRoll
                      : variant.pricePerMeterEcer;
                  return (
                    <li key={index} className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium leading-snug">
                          {variant.fabricName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {variant.colorName} · {quantity}{" "}
                          {item.unit === "ROLL" ? "roll" : "m"}
                        </p>
                      </div>
                      <span className="shrink-0 font-medium tabular-nums">
                        {formatRupiah(unitPrice * quantity)}
                      </span>
                    </li>
                  );
                })
              )}
            </ul>
            <Separator className="my-4" />
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium">Estimasi total</span>
              <span className="font-display text-2xl font-semibold tabular-nums">
                {formatRupiah(estimatedTotal)}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Total final dihitung server saat order disimpan.
            </p>

            {mutation.isError ? (
              <div
                role="alert"
                className="mt-4 rounded-2xl border border-destructive/25 bg-destructive/5 p-3.5 text-sm"
              >
                <p className="font-medium text-destructive">
                  Order belum tersimpan
                </p>
                <p className="mt-1 leading-6 text-foreground/80">
                  {mutation.error instanceof Error
                    ? mutation.error.message
                    : "Terjadi kesalahan tak terduga."}
                </p>
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              disabled={mutation.isPending}
              className="mt-5 h-11 w-full rounded-xl text-sm font-semibold"
            >
              {mutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShoppingCart className="size-4" aria-hidden="true" />
              )}
              {mutation.isPending
                ? "Menyimpan order…"
                : mutation.isError
                  ? "Coba kirim ulang"
                  : "Buat order POS"}
            </Button>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Retry memakai kunci idempotensi yang sama sehingga tidak membuat
              order ganda.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}

function PosItemRow({
  index,
  control,
  register,
  setValue,
  errors,
  variants,
  variantMap,
  canRemove,
  onRemove,
}: {
  index: number;
  control: Control<PosFormValues>;
  register: UseFormRegister<PosFormValues>;
  setValue: UseFormSetValue<PosFormValues>;
  errors: FieldErrors<PosFormValues>;
  variants: AdminVariant[];
  variantMap: Map<string, AdminVariant>;
  canRemove: boolean;
  onRemove: () => void;
}) {
  const variantId =
    useWatch({ control, name: `items.${index}.variantId` }) ?? "";
  const unit =
    useWatch({ control, name: `items.${index}.unit` }) ?? "METER";
  const quantity = useWatch({ control, name: `items.${index}.quantity` });
  const variant = variantMap.get(variantId);

  const variantError = (
    get(errors, `items.${index}.variantId`) as { message?: string } | undefined
  )?.message;
  const quantityError = (
    get(errors, `items.${index}.quantity`) as { message?: string } | undefined
  )?.message;

  const bounds = variant
    ? getQuantityBounds(variant, unit)
    : { min: 1, max: 0 };
  const rollAvailable = variant ? bounds.max >= 1 : false;
  const numericQuantity =
    typeof quantity === "number" && Number.isFinite(quantity) ? quantity : 0;
  const unitPrice = variant
    ? unit === "ROLL"
      ? variant.pricePerRoll
      : variant.pricePerMeterEcer
    : 0;
  const lineEstimate =
    variant && numericQuantity > 0 ? unitPrice * numericQuantity : 0;

  function changeVariant(nextId: string, onChange: (value: string) => void) {
    onChange(nextId);
    const nextVariant = variantMap.get(nextId);
    if (!nextVariant) {
      return;
    }
    const nextRollAvailable =
      Math.floor(nextVariant.stockMeters / nextVariant.metersPerRoll) >= 1;
    if (unit === "ROLL" && !nextRollAvailable) {
      setValue(`items.${index}.unit`, "METER", { shouldValidate: true });
      setValue(`items.${index}.quantity`, nextVariant.minEcerMeters, {
        shouldValidate: true,
      });
      return;
    }
    const nextMin =
      unit === "ROLL" ? 1 : nextVariant.minEcerMeters;
    setValue(`items.${index}.quantity`, nextMin, { shouldValidate: true });
  }

  function changeUnit(nextUnit: OrderUnit, onChange: (value: OrderUnit) => void) {
    onChange(nextUnit);
    if (!variant) {
      return;
    }
    setValue(
      `items.${index}.quantity`,
      nextUnit === "ROLL" ? 1 : variant.minEcerMeters,
      { shouldValidate: true },
    );
  }

  return (
    <div className="rounded-2xl border border-border/70 bg-background/50 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Item {index + 1}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onRemove}
          disabled={!canRemove}
          aria-label={`Hapus item ${index + 1}`}
          className="rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </Button>
      </div>

      <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_auto_auto] lg:items-start">
        <div>
          <Label htmlFor={`pos-item-${index}-variant`} className="text-xs font-medium">
            Varian kain <span className="text-destructive">*</span>
          </Label>
          <Controller
            control={control}
            name={`items.${index}.variantId`}
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(value) =>
                  changeVariant(value, field.onChange)
                }
              >
                <SelectTrigger
                  id={`pos-item-${index}-variant`}
                  aria-invalid={Boolean(variantError)}
                  aria-describedby={
                    variantError ? `pos-item-${index}-variant-error` : undefined
                  }
                  className="mt-1.5 h-10 w-full rounded-xl bg-background"
                >
                  <SelectValue placeholder="Pilih varian kain" />
                </SelectTrigger>
                <SelectContent>
                  {variants.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.fabricName} · {item.colorName} ({item.sku}) —{" "}
                      {formatMeters(item.stockMeters)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {variantError ? (
            <p
              id={`pos-item-${index}-variant-error`}
              role="alert"
              className="mt-1.5 text-xs font-medium text-destructive"
            >
              {variantError}
            </p>
          ) : null}
          {variant ? (
            <p className="mt-1.5 text-xs text-muted-foreground">
              Stok {formatMeters(variant.stockMeters)} ·{" "}
              {formatRolls(variant.rollsAvailable)} utuh · MoQ ecer{" "}
              {variant.minEcerMeters} m
            </p>
          ) : null}
        </div>

        <div>
          <p className="text-xs font-medium">Satuan</p>
          <Controller
            control={control}
            name={`items.${index}.unit`}
            render={({ field }) => (
              <div
                role="group"
                aria-label={`Satuan item ${index + 1}`}
                className="mt-1.5 flex rounded-xl border border-border bg-background p-1"
              >
                <button
                  type="button"
                  aria-pressed={field.value === "METER"}
                  onClick={() => changeUnit("METER", field.onChange)}
                  className={cn(
                    "h-8 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                    field.value === "METER"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Ecer
                </button>
                <button
                  type="button"
                  aria-pressed={field.value === "ROLL"}
                  disabled={!variant || !rollAvailable}
                  onClick={() => changeUnit("ROLL", field.onChange)}
                  className={cn(
                    "h-8 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-40",
                    field.value === "ROLL"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Roll
                </button>
              </div>
            )}
          />
          {variant ? (
            <p className="mt-1.5 text-xs text-muted-foreground">
              {unit === "ROLL"
                ? `${formatRupiah(variant.pricePerRoll)}/roll`
                : `${formatRupiah(variant.pricePerMeterEcer)}/m`}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor={`pos-item-${index}-quantity`} className="text-xs font-medium">
            {unit === "ROLL" ? "Jumlah roll" : "Jumlah meter"}{" "}
            <span className="text-destructive">*</span>
          </Label>
          <Input
            id={`pos-item-${index}-quantity`}
            type="number"
            inputMode="numeric"
            min={variant ? bounds.min : 1}
            max={variant && bounds.max > 0 ? bounds.max : undefined}
            step={1}
            aria-invalid={Boolean(quantityError)}
            aria-describedby={
              quantityError ? `pos-item-${index}-quantity-error` : undefined
            }
            className="mt-1.5 h-10 w-28 rounded-xl bg-background px-3 text-right tabular-nums lg:w-24"
            {...register(`items.${index}.quantity`, { valueAsNumber: true })}
          />
          {quantityError ? (
            <p
              id={`pos-item-${index}-quantity-error`}
              role="alert"
              className="mt-1.5 max-w-48 text-xs font-medium text-destructive"
            >
              {quantityError}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-sm">
        {variant ? (
          <p className="text-xs text-muted-foreground">
            {unit === "ROLL"
              ? `Maks. ${bounds.max} roll · ${variant.metersPerRoll} m/roll`
              : `Min ${bounds.min} · Maks ${bounds.max} m`}
          </p>
        ) : (
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <AlertCircle className="size-3.5" aria-hidden="true" />
            Pilih varian untuk melihat batas jumlah.
          </p>
        )}
        <p className="font-medium tabular-nums">
          Subtotal: {formatRupiah(lineEstimate)}
        </p>
      </div>
    </div>
  );
}
