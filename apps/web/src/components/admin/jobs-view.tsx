"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Play,
  RefreshCw,
  RotateCcw,
  ServerCog,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import {
  fetchAdminJobs,
  retryJob,
  triggerReconciliation,
  type AdminJobFilters,
} from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type {
  JobName,
  JobRun,
  JobRunStatus,
  ReconciliationMismatch,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS: Array<{ value: JobRunStatus | ""; label: string }> = [
  { value: "", label: "Semua status" },
  { value: "QUEUED", label: "Menunggu" },
  { value: "ACTIVE", label: "Berjalan" },
  { value: "COMPLETED", label: "Selesai" },
  { value: "FAILED", label: "Gagal" },
];

const NAME_OPTIONS: Array<{ value: JobName | ""; label: string }> = [
  { value: "", label: "Semua job" },
  { value: "order-confirmed", label: "order-confirmed" },
  { value: "stock-reconciliation", label: "stock-reconciliation" },
];

const STATUS_LABEL: Record<JobRunStatus, string> = {
  QUEUED: "Menunggu",
  ACTIVE: "Berjalan",
  COMPLETED: "Selesai",
  FAILED: "Gagal",
};

const STATUS_CLASS: Record<JobRunStatus, string> = {
  QUEUED: "border-amber-600/25 bg-amber-500/10 text-amber-800",
  ACTIVE: "border-sky-600/25 bg-sky-500/10 text-sky-800",
  COMPLETED: "border-emerald-700/25 bg-emerald-600/10 text-emerald-800",
  FAILED: "border-destructive/25 bg-destructive/10 text-destructive",
};

const JOB_LABEL: Record<string, string> = {
  "order-confirmed": "Konfirmasi order",
  "stock-reconciliation": "Rekonsiliasi stok",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function payloadSummary(job: JobRun): string {
  if (!isRecord(job.payload)) {
    return "—";
  }
  const payload = job.payload;
  if (job.name === "order-confirmed") {
    return [payload.code, payload.channel]
      .filter((value): value is string => typeof value === "string")
      .join(" · ");
  }
  if (job.name === "stock-reconciliation") {
    const triggerId = String(payload.triggerId ?? "-");
    const isDemo = payload.simulateFailure === true;
    return `Trigger ${triggerId.slice(0, 8)}${isDemo ? " · demo gagal" : ""}`;
  }
  return "—";
}

function mismatchesOf(job: JobRun): ReconciliationMismatch[] {
  if (!isRecord(job.result)) {
    return [];
  }
  const raw = job.result.mismatches;
  return Array.isArray(raw) ? (raw as ReconciliationMismatch[]) : [];
}

function resultSummary(job: JobRun): string {
  if (job.status === "QUEUED") {
    return "Menunggu diproses worker";
  }
  if (job.status === "ACTIVE") {
    return "Sedang diproses worker…";
  }
  if (job.status === "FAILED") {
    return job.lastError ?? "Job gagal";
  }
  const result = job.result;
  if (!isRecord(result)) {
    return "—";
  }
  if (job.name === "stock-reconciliation") {
    const total = Number(result.totalVariants ?? 0);
    const ok = Number(result.okCount ?? 0);
    const mismatch = Number(result.mismatchCount ?? 0);
    return mismatch === 0
      ? `Semua ${total} varian cocok`
      : `${ok}/${total} cocok · ${mismatch} varian selisih`;
  }
  if (job.name === "order-confirmed") {
    return result.deduplicated
      ? "Notifikasi sudah ada (idempoten)"
      : "Notifikasi ORDER_CONFIRMED dibuat";
  }
  return "—";
}

export function JobsView() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<JobRunStatus | "">("");
  const [name, setName] = useState<JobName | "">("");

  const filters: AdminJobFilters = { status, name };

  const query = useQuery({
    queryKey: ["admin", "jobs", { status, name }],
    queryFn: ({ signal }) => fetchAdminJobs(filters, signal),
    retry: false,
    refetchInterval: (current) => {
      const items = current.state.data?.items ?? [];
      const hasPending = items.some(
        (item) => item.status === "QUEUED" || item.status === "ACTIVE",
      );
      return hasPending ? 2000 : false;
    },
  });

  const refreshJobs = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "jobs"] });
    void queryClient.invalidateQueries({
      queryKey: ["admin", "dashboard"],
    });
  };

  const triggerMutation = useMutation({
    mutationFn: (simulateFailure: boolean) =>
      triggerReconciliation({ simulateFailure }),
    onSuccess: (job, simulateFailure) => {
      refreshJobs();
      toast.success(
        simulateFailure
          ? "Job rekonsiliasi demo diantrekan (akan gagal untuk simulasi retry)."
          : "Job rekonsiliasi stok berhasil diantrekan.",
        { description: `Job ID ${job.id.slice(0, 8)} · status ${STATUS_LABEL[job.status]}` },
      );
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal mengantrekan job rekonsiliasi.",
      );
    },
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => retryJob(id),
    onSuccess: (job) => {
      refreshJobs();
      toast.success("Job berhasil diantrekan ulang untuk retry.", {
        description: `Job ID ${job.id.slice(0, 8)} · status ${STATUS_LABEL[job.status]}`,
      });
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Gagal me-retry job.",
      );
    },
  });

  const jobs = query.data?.items ?? [];
  const total = query.data?.meta.total ?? 0;
  const isFiltered = Boolean(status || name);
  const isBusyTriggering =
    triggerMutation.isPending || retryMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Operasional
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Jobs &amp; worker
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Read-model <code className="text-xs">JobRun</code> dari antrean
            BullMQ: notifikasi order dan rekonsiliasi stok.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => triggerMutation.mutate(true)}
            disabled={isBusyTriggering}
            title="Mengantrekan job dengan flag simulateFailure (non-production) untuk demo retry."
            className="rounded-full border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            {triggerMutation.isPending ? (
              <AlertTriangle className="size-3.5 animate-pulse" aria-hidden="true" />
            ) : (
              <AlertTriangle className="size-3.5" aria-hidden="true" />
            )}
            Demo gagal
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => triggerMutation.mutate(false)}
            disabled={isBusyTriggering}
            className="rounded-full"
          >
            {triggerMutation.isPending ? (
              <Play className="size-3.5 animate-pulse" aria-hidden="true" />
            ) : (
              <Play className="size-3.5" aria-hidden="true" />
            )}
            Trigger rekonsiliasi
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label
              htmlFor="jobs-status"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Status
            </label>
            <select
              id="jobs-status"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as JobRunStatus | "")
              }
              className="h-10 w-full rounded-full border border-input bg-background px-3.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:w-48"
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
              htmlFor="jobs-name"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Nama job
            </label>
            <select
              id="jobs-name"
              value={name}
              onChange={(event) =>
                setName(event.target.value as JobName | "")
              }
              className="h-10 w-full rounded-full border border-input bg-background px-3.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:w-56"
            >
              {NAME_OPTIONS.map((option) => (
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
              onClick={() => {
                setStatus("");
                setName("");
              }}
              className="h-10 rounded-full px-4 text-sm"
            >
              Reset filter
            </Button>
          ) : null}
        </div>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          <ServerCog
            className="mr-1.5 inline size-3.5 align-[-2px]"
            aria-hidden="true"
          />
          Retry policy: 3 percobaan, exponential backoff mulai 1 detik. Tombol
          &ldquo;Demo gagal&rdquo; memakai flag <code>simulateFailure</code> yang
          hanya aktif di non-production.
        </p>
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
            Gagal memuat daftar job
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
      ) : jobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <p className="font-display text-xl font-semibold">
            {isFiltered ? "Tidak ada job yang cocok" : "Belum ada job tercatat"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isFiltered
              ? "Ubah filter status atau nama job untuk melihat hasil lain."
              : "Job muncul setelah order dibuat atau rekonsiliasi stok dipicu."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-border/70 px-4 py-3 text-xs text-muted-foreground">
            <span>
              Menampilkan {jobs.length} dari {total} job
            </span>
            <span>Diperbarui otomatis saat ada job aktif</span>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">Job</TableHead>
                <TableHead className="px-4">Status</TableHead>
                <TableHead className="px-4">Percobaan</TableHead>
                <TableHead className="px-4">Ringkasan</TableHead>
                <TableHead className="px-4">Dibuat</TableHead>
                <TableHead className="px-4 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((job) => {
                const mismatches = job.status === "COMPLETED"
                  ? mismatchesOf(job)
                  : [];
                return (
                  <TableRow key={job.id}>
                    <TableCell className="px-4 py-3">
                      <p className="text-sm font-medium">
                        {JOB_LABEL[job.name] ?? job.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {job.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {payloadSummary(job)}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={cn(
                          "h-6 px-2.5",
                          STATUS_CLASS[job.status],
                        )}
                      >
                        {STATUS_LABEL[job.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm tabular-nums">
                      {job.attemptsMade}/3
                    </TableCell>
                    <TableCell className="max-w-sm px-4 py-3">
                      <p
                        className={cn(
                          "break-words text-sm",
                          job.status === "FAILED"
                            ? "text-destructive"
                            : "text-foreground",
                        )}
                      >
                        {resultSummary(job)}
                      </p>
                      {mismatches.length > 0 ? (
                        <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                          {mismatches.slice(0, 3).map((mismatch) => (
                            <li key={mismatch.variantId}>
                              {mismatch.sku} · selisih {mismatch.difference} m
                            </li>
                          ))}
                          {mismatches.length > 3 ? (
                            <li>+{mismatches.length - 3} varian lain</li>
                          ) : null}
                        </ul>
                      ) : null}
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {job.bullJobId}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                      {formatDateTime(job.createdAt)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right">
                      {job.status === "FAILED" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => retryMutation.mutate(job.id)}
                          disabled={isBusyTriggering}
                          className="rounded-full"
                        >
                          <RotateCcw
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          Retry
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
