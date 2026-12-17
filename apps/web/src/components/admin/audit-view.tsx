"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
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
import { ApiError, fetchAuditLogs } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { AuditLogEntry } from "@/lib/types";

const ACTION_LABEL: Record<string, string> = {
  ORDER_CREATED: "Order dibuat",
  ORDER_STATUS_CHANGED: "Status order diubah",
  ORDER_CANCELLED: "Order dibatalkan",
  ORDER_PAYMENT_UPDATED: "Pembayaran diperbarui",
  JOB_RETRIED: "Job di-retry",
  RECONCILIATION_TRIGGERED: "Rekonsiliasi dipicu",
};

function metadataSummary(log: AuditLogEntry): string {
  if (!log.metadata || typeof log.metadata !== "object") {
    return "—";
  }
  const meta = log.metadata as Record<string, unknown>;
  if (log.action === "ORDER_STATUS_CHANGED" || log.action === "ORDER_PAYMENT_UPDATED") {
    return `${String(meta.from ?? "-")} → ${String(meta.to ?? "-")}`;
  }
  if (log.action === "ORDER_CREATED") {
    return `Channel ${String(meta.channel ?? "-")} · ${String(meta.itemCount ?? 0)} item${meta.code ? ` · ${String(meta.code)}` : ""}`;
  }
  const entries = Object.entries(meta).filter(
    ([, value]) =>
      value !== null &&
      value !== undefined &&
      typeof value !== "object",
  );
  if (entries.length === 0) {
    return "—";
  }
  return entries
    .slice(0, 3)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(" · ");
}

export function AuditView() {
  const query = useQuery({
    queryKey: ["admin", "audit"],
    queryFn: ({ signal }) => fetchAuditLogs(signal),
    retry: false,
  });

  if (query.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-56" />
        <div className="space-y-2 rounded-3xl border border-border/80 bg-card p-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-11 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (query.isError) {
    const forbidden =
      query.error instanceof ApiError && query.error.status === 403;
    if (forbidden) {
      return (
        <div className="flex flex-col items-center rounded-3xl border border-border/80 bg-card px-6 py-16 text-center shadow-sm">
          <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <ShieldAlert className="size-7" aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">
            Akses ditolak
          </h1>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Audit log hanya dapat dilihat oleh akun dengan role ADMIN. Akun staf
            tetap dapat mengelola order, stok, dan POS.
          </p>
          <Button asChild className="mt-5 h-10 rounded-full px-5">
            <Link href="/admin">Kembali ke dashboard</Link>
          </Button>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="rounded-2xl border border-destructive/25 bg-card p-8 text-center"
      >
        <p className="font-display text-2xl font-semibold">
          Gagal memuat audit log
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

  const logs = query.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Keamanan &amp; jejak audit
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Audit log
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <ShieldCheck className="size-4 text-emerald-700" aria-hidden="true" />
            Hanya admin · read-only · maksimal 100 entri terbaru
          </p>
        </div>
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
      </div>

      {logs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <p className="font-display text-xl font-semibold">
            Belum ada audit log
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Aksi order, pembayaran, dan job akan tercatat di sini.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">Waktu</TableHead>
                <TableHead className="px-4">Aksi</TableHead>
                <TableHead className="px-4">Entitas</TableHead>
                <TableHead className="px-4">Aktor</TableHead>
                <TableHead className="px-4">Ringkasan</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                    {formatDateTime(log.createdAt)}
                  </TableCell>
                  <TableCell className="px-4">
                    <p className="font-medium">
                      {ACTION_LABEL[log.action] ?? log.action}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {log.action}
                    </p>
                  </TableCell>
                  <TableCell className="px-4">
                    <p className="text-xs font-medium">{log.entityType}</p>
                    {log.entityType === "Order" ? (
                      <Link
                        href={`/admin/orders/${log.entityId}`}
                        className="font-mono text-[11px] text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                      >
                        {log.entityId.slice(0, 8)}…
                      </Link>
                    ) : (
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {log.entityId.slice(0, 8)}…
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="px-4">
                    {log.actor ? (
                      <>
                        <p className="font-medium">{log.actor.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {log.actor.email}
                        </p>
                      </>
                    ) : (
                      <span className="text-muted-foreground">
                        Publik / sistem
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 max-w-72 whitespace-normal text-xs text-muted-foreground">
                    {metadataSummary(log)}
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
