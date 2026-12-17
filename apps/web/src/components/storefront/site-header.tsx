import Link from "next/link";
import { CartLink } from "@/components/cart/cart-link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <span
            aria-hidden="true"
            className="flex size-8 overflow-hidden rounded-lg border border-primary/20 shadow-sm"
          >
            <span className="h-full w-1/3 bg-primary" />
            <span className="h-full w-1/3 bg-[#c9a87c]" />
            <span className="h-full w-1/3 bg-[#3f4a3a]" />
          </span>
          <span className="font-display text-xl font-semibold tracking-tight text-foreground">
            KainFlow
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-6 sm:flex">
          <Link
            href="/"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Katalog
          </Link>
          <Link
            href="/#cara-pesan"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Cara pesan
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <CartLink />
          <Link
            href="/admin"
            className="hidden h-10 items-center rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
          >
            Backoffice
          </Link>
        </div>
      </div>
    </header>
  );
}
