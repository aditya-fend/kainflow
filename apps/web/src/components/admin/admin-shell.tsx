"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  LogOut,
  ScrollText,
  ShoppingCart,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fetchMe, logout } from "@/lib/api";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/stock", label: "Stok", icon: Boxes },
  { href: "/admin/pos", label: "POS", icon: ShoppingCart },
  { href: "/admin/orders", label: "Order", icon: ClipboardList },
  { href: "/admin/jobs", label: "Jobs", icon: Activity },
  { href: "/admin/audit", label: "Audit", icon: ScrollText, adminOnly: true },
];

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-8 shrink-0 overflow-hidden rounded-lg border border-primary/20 shadow-sm",
        className,
      )}
    >
      <span className="h-full w-1/3 bg-primary" />
      <span className="h-full w-1/3 bg-[#c9a87c]" />
      <span className="h-full w-1/3 bg-[#3f4a3a]" />
    </span>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: ({ signal }) => fetchMe(signal),
    retry: false,
    staleTime: 60_000,
  });

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      toast.success("Anda sudah keluar dari backoffice.");
      router.replace("/admin/login");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Gagal keluar, silakan coba lagi.",
      );
    },
  });

  useEffect(() => {
    if (meQuery.isError) {
      router.replace("/admin/login");
    }
  }, [meQuery.isError, router]);

  if (meQuery.isPending || meQuery.isError || !meQuery.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <Loader2 className="size-6 animate-spin text-primary" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">
          {meQuery.isError
            ? "Sesi tidak ditemukan. Mengalihkan ke halaman login…"
            : "Memeriksa sesi…"}
        </p>
      </div>
    );
  }

  const user = meQuery.data.user;
  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user.role === "ADMIN",
  );

  function isActive(item: NavItem): boolean {
    if (item.exact) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col lg:flex-row">
        <aside className="border-b border-border/80 bg-card/70 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r">
          <div className="flex h-full flex-col gap-4 p-4 sm:px-5">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <BrandMark />
              <span className="font-display text-xl font-semibold tracking-tight">
                KainFlow
              </span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-primary">
                Backoffice
              </span>
            </Link>

            <nav
              aria-label="Navigasi backoffice"
              className="flex flex-wrap gap-1 lg:flex-col"
            >
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-auto hidden rounded-2xl border border-border/70 bg-background/70 p-4 lg:block">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Mode demo
              </p>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                Semua kain, harga, dan pelanggan bersifat sintetis untuk
                portofolio.
              </p>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/70 bg-background/85 px-4 backdrop-blur sm:px-6 lg:px-8">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {user.name}
                <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {user.role === "ADMIN" ? "Admin" : "Staf"}
                </span>
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="hidden rounded-full sm:inline-flex"
              >
                <Link href="/">
                  <Store className="size-3.5" aria-hidden="true" />
                  Storefront
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
                className="rounded-full"
              >
                {logoutMutation.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="size-3.5" aria-hidden="true" />
                )}
                Keluar
              </Button>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
