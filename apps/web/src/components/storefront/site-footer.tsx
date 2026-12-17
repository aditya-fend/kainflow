import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border/80 bg-card/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-display text-lg font-semibold text-foreground">
            KainFlow
          </p>
          <p className="mt-1 max-w-md">
            Proyek portofolio order-to-stock untuk bisnis kain. Seluruh kain,
            harga, dan stok di sini adalah data sintetis.
          </p>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/" className="transition-colors hover:text-foreground">
            Katalog
          </Link>
          <Link
            href="/cart"
            className="transition-colors hover:text-foreground"
          >
            Keranjang
          </Link>
          <Link
            href="/admin"
            className="transition-colors hover:text-foreground"
          >
            Backoffice
          </Link>
        </div>
      </div>
    </footer>
  );
}
