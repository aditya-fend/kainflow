import Link from "next/link";
import { ArrowRight, ClipboardList, PackageCheck, Ruler } from "lucide-react";
import { CatalogBrowser } from "@/components/storefront/catalog-browser";
import { getSwatchStyle } from "@/lib/color-swatch";

const heroSwatches = [
  { colorName: "Kotak Biru", motifName: "Kotak", label: "Haruka Kotak" },
  { colorName: "Terracotta", motifName: null, label: "Rayon Viscose" },
  { colorName: "Indigo", motifName: null, label: "Jeanwest" },
  { colorName: "Natural", motifName: null, label: "Kujira Linen" },
];

const steps = [
  {
    icon: Ruler,
    title: "Pilih kain & satuan",
    description:
      "Bandingkan varian warna, harga ecer per meter, dan harga per roll. MoQ ecer otomatis dicek.",
  },
  {
    icon: ClipboardList,
    title: "Kirim pesanan",
    description:
      "Order masuk sebagai PENDING dan stok langsung direservasi oleh sistem, jadi tidak ada double order.",
  },
  {
    icon: PackageCheck,
    title: "Konfirmasi admin",
    description:
      "Admin memverifikasi pembayaran, menyiapkan pesanan, lalu memperbarui status sampai selesai.",
  },
];

export default function StorefrontHomePage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-border/70">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              Kain ecer &amp; roll untuk produksi
            </p>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Kain yang tepat, stok yang jelas.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              Katalog kain dengan harga ecer per meter maupun harga roll,
              lengkap dengan ketersediaan stok. Pilih varian, masukkan ke
              keranjang, lalu tim admin mengonfirmasi pesanan Anda.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="#katalog"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                Jelajahi koleksi
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/#cara-pesan"
                className="inline-flex h-11 items-center rounded-full border border-border bg-card px-6 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                Cara pesan
              </Link>
            </div>
            <dl className="mt-9 flex flex-wrap gap-x-8 gap-y-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Koleksi kain</dt>
                <dd className="mt-0.5 font-display text-2xl font-semibold">
                  10 kain
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Pilihan harga</dt>
                <dd className="mt-0.5 font-display text-2xl font-semibold">
                  Ecer &amp; roll
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Reservasi stok</dt>
                <dd className="mt-0.5 font-display text-2xl font-semibold">
                  Otomatis
                </dd>
              </div>
            </dl>
          </div>

          <div
            aria-hidden="true"
            className="relative mx-auto hidden w-full max-w-md lg:block"
          >
            <div className="grid rotate-2 grid-cols-2 gap-3 rounded-3xl border border-border/80 bg-card p-4 shadow-xl shadow-primary/5">
              {heroSwatches.map((swatch, index) => (
                <div
                  key={swatch.label}
                  className={
                    index % 2 === 0
                      ? "overflow-hidden rounded-xl border border-border/70"
                      : "translate-y-5 overflow-hidden rounded-xl border border-border/70"
                  }
                >
                  <div
                    style={getSwatchStyle(swatch.colorName, swatch.motifName)}
                    className="h-36 w-full"
                  />
                  <div className="flex items-center justify-between gap-2 bg-card px-3 py-2.5">
                    <span className="text-xs font-semibold text-foreground">
                      {swatch.label}
                    </span>
                    <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      Sintetis
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="absolute -bottom-5 -left-4 rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-lg">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Contoh harga
              </p>
              <p className="mt-0.5 font-display text-lg font-semibold">
                Rp38.000<span className="text-xs font-normal text-muted-foreground">/m</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="pt-12">
        <CatalogBrowser />
      </div>

      <section
        id="cara-pesan"
        aria-labelledby="cara-pesan-heading"
        className="mx-auto mt-12 w-full max-w-6xl scroll-mt-24 px-4 sm:px-6"
      >
        <div className="rounded-3xl border border-border/80 bg-card/70 p-6 sm:p-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              Alur pesanan
            </p>
            <h2
              id="cara-pesan-heading"
              className="mt-2 font-display text-3xl font-semibold tracking-tight"
            >
              Dari pilih kain sampai pesanan siap.
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Setiap pesanan menyimpan harga dan detail varian saat dibuat,
              sehingga perubahan harga berikutnya tidak mengubah pesanan lama.
            </p>
          </div>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-2xl border border-border/70 bg-background/70 p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <step.icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-2xl font-semibold text-border">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
