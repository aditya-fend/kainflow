"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CreditCard,
  Loader2,
  MapPin,
  PackageCheck,
  Phone,
  ScrollText,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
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
  ORDER_STATUS_LABEL,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/order-badges";
import {
  cancelOrder,
  fetchAdminOrder,
  updateOrderPayment,
  updateOrderStatus,
} from "@/lib/api";
import { formatDateTime, formatRupiah } from "@/lib/format";
import type {
  AuditLogEntry,
  OrderStatus,
  PaymentStatus,
} from "@/lib/types";

type TransitionTarget = "CONFIRMED" | "READY" | "COMPLETED";

const ACTION_LABEL: Record<string, string> = {
  ORDER_CREATED: "Order dibuat",
  ORDER_STATUS_CHANGED: "Status order diubah",
  ORDER_CANCELLED: "Order dibatalkan",
  ORDER_PAYMENT_UPDATED: "Status pembayaran diubah",
};

const NEXT_ACTION: Partial<
  Record<OrderStatus, { target: TransitionTarget; label: string }>
> = {
  PENDING: { target: "CONFIRMED", label: "Konfirmasi order" },
  CONFIRMED: { target: "READY", label: "Tandai siap" },
  READY: { target: "COMPLETED", label: "Selesaikan order" },
};

function describeAudit(log: AuditLogEntry): string | null {
  if (!log.metadata || typeof log.metadata !== "object") {
    return null;
  }
  const meta = log.metadata as Record<string, unknown>;
  switch (log.action) {
    case "ORDER_CREATED":
      return `Channel ${String(meta.channel ?? "-")} · ${String(meta.itemCount ?? 0)} item${meta.code ? ` · ${String(meta.code)}` : ""}`;
    case "ORDER_STATUS_CHANGED":
      return `${String(meta.from ?? "-")} → ${String(meta.to ?? "-")}`;
    case "ORDER_CANCELLED":
      return meta.code ? `Order ${String(meta.code)}` : null;
    case "ORDER_PAYMENT_UPDATED":
      return `${String(meta.from ?? "-")} → ${String(meta.to ?? "-")}`;
    default:
      return null;
  }
}

export function OrderDetailView({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const [cancelOpen, setCancelOpen] = useState(false);

  const query = useQuery({
    queryKey: ["admin", "order", id],
    queryFn: ({ signal }) => fetchAdminOrder(id, signal),
  });

  function invalidateOrder() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "order", id] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "variants"] });
    void queryClient.invalidateQueries({
      queryKey: ["admin", "variant-movements"],
    });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["fabric"] });
  }

  const statusMutation = useMutation({
    mutationFn: (status: TransitionTarget) => updateOrderStatus(id, status),
    onSuccess: (updated) => {
      toast.success(
        `Status order diubah ke ${ORDER_STATUS_LABEL[updated.status]}.`,
      );
      invalidateOrder();
    },
  });

  const paymentMutation = useMutation({
    mutationFn: (paymentStatus: PaymentStatus) =>
      updateOrderPayment(id, paymentStatus),
    onSuccess: (updated) => {
      toast.success(
        updated.paymentStatus === "PAID"
          ? "Order ditandai lunas."
          : "Pembayaran ditandai belum lunas.",
      );
      invalidateOrder();
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrder(id),
    onSuccess: () => {
      setCancelOpen(false);
      toast.success("Order dibatalkan dan stok dikembalikan.");
      invalidateOrder();
    },
  });

  if (query.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Skeleton className="h-96 rounded-3xl" />
          <Skeleton className="h-96 rounded-3xl" />
        </div>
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
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke daftar order
        </Link>
        <div
          role="alert"
          className="rounded-2xl border border-destructive/25 bg-card p-8 text-center"
        >
          <p className="font-display text-2xl font-semibold">
            {notFound ? "Order tidak ditemukan" : "Gagal memuat detail order"}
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

  const order = query.data;
  const nextAction = NEXT_ACTION[order.status];
  const cancellable =
    order.status === "PENDING" || order.status === "CONFIRMED";
  const busy =
    statusMutation.isPending ||
    paymentMutation.isPending ||
    cancelMutation.isPending;
  const actionError =
    statusMutation.error ?? paymentMutation.error ?? cancelMutation.error;
  const nextPayment: PaymentStatus =
    order.paymentStatus === "PAID" ? "UNPAID" : "PAID";

  const timestamps: Array<{ label: string; value: string | null }> = [
    { label: "Dibuat", value: order.createdAt },
    { label: "Dikonfirmasi", value: order.confirmedAt },
    { label: "Siap", value: order.readyAt },
    { label: "Selesai", value: order.completedAt },
    { label: "Dibatalkan", value: order.cancelledAt },
  ];

  return (
    <div className="space-y-6">
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Kembali ke daftar order
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Detail order
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {order.code}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Dibuat {formatDateTime(order.createdAt)} oleh{" "}
            {order.createdBy ? order.createdBy.name : "Storefront (publik)"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ChannelBadge channel={order.channel} className="h-7 px-3" />
          <OrderStatusBadge status={order.status} className="h-7 px-3" />
          <PaymentStatusBadge
            status={order.paymentStatus}
            className="h-7 px-3"
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-sm">
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <h2 className="font-display text-xl font-semibold tracking-tight">
                Item order
              </h2>
              <span className="text-xs text-muted-foreground">
                {order.items.length} baris item
              </span>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-5">Produk</TableHead>
                  <TableHead className="px-4">SKU</TableHead>
                  <TableHead className="px-4 text-right">Satuan</TableHead>
                  <TableHead className="px-4 text-right">Jumlah</TableHead>
                  <TableHead className="px-4 text-right">Harga</TableHead>
                  <TableHead className="px-5 text-right">Subtotal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="px-5 py-3 whitespace-normal">
                      <p className="font-medium">{item.snapshotName}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.snapshotVariantLabel}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 font-mono text-xs">
                      {item.snapshotSku}
                    </TableCell>
                    <TableCell className="px-4 text-right">
                      {item.unit === "ROLL"
                        ? `Roll (${item.metersPerUnitSnapshot} m)`
                        : "Ecer (m)"}
                    </TableCell>
                    <TableCell className="px-4 text-right tabular-nums">
                      {item.quantity}
                    </TableCell>
                    <TableCell className="px-4 text-right tabular-nums">
                      {formatRupiah(item.unitPrice)}
                    </TableCell>
                    <TableCell className="px-5 text-right font-medium tabular-nums">
                      {formatRupiah(item.lineTotal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex items-baseline justify-between gap-3 border-t border-border/70 bg-muted/30 px-5 py-4">
              <span className="text-sm font-medium">Total order</span>
              <span className="font-display text-2xl font-semibold tabular-nums">
                {formatRupiah(order.totalAmount)}
              </span>
            </div>
          </section>

          <section className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <ScrollText
                className="size-4 text-primary"
                aria-hidden="true"
              />
              <h2 className="font-display text-xl font-semibold tracking-tight">
                Audit terkait order
              </h2>
            </div>
            {order.auditLogs.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Belum ada catatan audit untuk order ini.
              </p>
            ) : (
              <ol className="mt-4 space-y-4 border-l border-border/80 pl-4">
                {order.auditLogs.map((log) => {
                  const summary = describeAudit(log);
                  return (
                    <li key={log.id} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-card bg-primary"
                      />
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <p className="text-sm font-medium">
                          {ACTION_LABEL[log.action] ?? log.action}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(log.createdAt)}
                        </p>
                      </div>
                      {summary ? (
                        <p className="mt-0.5 text-xs text-foreground/80">
                          {summary}
                        </p>
                      ) : null}
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Oleh{" "}
                        {log.actor
                          ? `${log.actor.name} (${log.actor.email})`
                          : "Publik / sistem"}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm">
            <h2 className="font-display text-xl font-semibold tracking-tight">
              Pelanggan
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Nama
                </dt>
                <dd className="mt-0.5 font-medium">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Telepon
                </dt>
                <dd className="mt-0.5 flex items-center gap-1.5 font-medium">
                  <Phone className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  {order.customerPhone}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Alamat
                </dt>
                <dd className="mt-0.5 flex items-start gap-1.5 leading-6">
                  <MapPin
                    className="mt-1 size-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  {order.customerAddress ?? (
                    <span className="text-muted-foreground">
                      Tidak diisi (order POS)
                    </span>
                  )}
                </dd>
              </div>
              {order.note ? (
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    Catatan
                  </dt>
                  <dd className="mt-0.5 leading-6">{order.note}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm">
            <h2 className="font-display text-xl font-semibold tracking-tight">
              Aksi order
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Status pesanan
                </p>
                {nextAction ? (
                  <Button
                    type="button"
                    size="lg"
                    onClick={() => statusMutation.mutate(nextAction.target)}
                    disabled={busy}
                    className="mt-2 h-11 w-full rounded-xl text-sm font-semibold"
                  >
                    {statusMutation.isPending ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="size-4" aria-hidden="true" />
                    )}
                    {nextAction.label}
                  </Button>
                ) : (
                  <p className="mt-2 rounded-xl bg-muted/60 px-3 py-2.5 text-sm text-muted-foreground">
                    {order.status === "CANCELLED"
                      ? "Order sudah dibatalkan. Status ini final."
                      : "Order sudah selesai. Status ini final."}
                  </p>
                )}
                <dl className="mt-3 space-y-1.5 text-xs text-muted-foreground">
                  {timestamps
                    .filter((entry) => entry.value)
                    .map((entry) => (
                      <div
                        key={entry.label}
                        className="flex justify-between gap-2"
                      >
                        <dt>{entry.label}</dt>
                        <dd className="text-right">
                          {formatDateTime(entry.value!)}
                        </dd>
                      </div>
                    ))}
                </dl>
              </div>

              <Separator />

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Pembayaran manual
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <PaymentStatusBadge status={order.paymentStatus} />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => paymentMutation.mutate(nextPayment)}
                    className="rounded-full"
                  >
                    {paymentMutation.isPending ? (
                      <Loader2
                        className="size-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <CreditCard className="size-3.5" aria-hidden="true" />
                    )}
                    {order.paymentStatus === "PAID"
                      ? "Tandai belum bayar"
                      : "Tandai lunas"}
                  </Button>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Pembayaran tidak memengaruhi transisi status pada MVP.
                </p>
              </div>

              <Separator />

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Pembatalan
                </p>
                {cancellable ? (
                  <>
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => setCancelOpen(true)}
                      className="mt-2 h-10 w-full rounded-xl text-sm font-semibold"
                    >
                      Batalkan order
                    </Button>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">
                      Hanya order berstatus Menunggu atau Dikonfirmasi yang
                      dapat dibatalkan. Stok dikembalikan otomatis.
                    </p>
                  </>
                ) : (
                  <p className="mt-2 inline-flex items-start gap-2 rounded-xl bg-muted/60 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
                    <AlertTriangle
                      className="mt-0.5 size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    {order.status === "CANCELLED"
                      ? "Order ini sudah dibatalkan."
                      : "Order yang sudah Siap atau Selesai tidak dapat dibatalkan."}
                  </p>
                )}
              </div>

              {actionError ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-destructive/25 bg-destructive/5 p-3.5 text-sm text-destructive"
                >
                  {actionError instanceof Error
                    ? actionError.message
                    : "Aksi gagal, silakan muat ulang data."}
                </div>
              ) : null}
            </div>
          </section>
        </aside>
      </div>

      <Dialog
        open={cancelOpen}
        onOpenChange={(open) => {
          if (!cancelMutation.isPending) {
            setCancelOpen(open);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan order {order.code}?</DialogTitle>
            <DialogDescription>
              Stok dari seluruh item order akan dikembalikan ke gudang dan
              status order menjadi Dibatalkan. Tindakan ini tidak dapat
              dibatalkan.
            </DialogDescription>
          </DialogHeader>
          {cancelMutation.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {cancelMutation.error instanceof Error
                ? cancelMutation.error.message
                : "Gagal membatalkan order."}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={cancelMutation.isPending}
              onClick={() => setCancelOpen(false)}
              className="rounded-full"
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
              className="rounded-full"
            >
              {cancelMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <PackageCheck className="size-4" aria-hidden="true" />
              )}
              Ya, batalkan order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
