import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { StockBadge } from "@/components/storefront/stock-badge";
import { getSwatchStyle } from "@/lib/color-swatch";
import { formatRupiah } from "@/lib/format";
import type { PublicFabric } from "@/lib/types";

export function FabricCard({ fabric }: { fabric: PublicFabric }) {
  const previewVariants = fabric.variants.slice(0, 3);
  const colorSummary = previewVariants.map((variant) => variant.colorName).join(" · ");

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border/90 bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md motion-reduce:hover:translate-y-0">
      <Link
        href={`/kain/${fabric.slug}`}
        className="flex h-full flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        <div className="relative h-44 overflow-hidden">
          <div className="flex h-full w-full">
            {previewVariants.map((variant) => (
              <div
                key={variant.id}
                style={getSwatchStyle(variant.colorName, variant.motifName)}
                className="h-full flex-1 transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none"
              />
            ))}
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/5"
          />
          <div className="absolute left-3 top-3">
            <Badge
              variant="outline"
              className="rounded-full border-white/30 bg-background/90 text-[11px] font-medium text-foreground backdrop-blur"
            >
              {fabric.category}
            </Badge>
          </div>
          <div className="absolute right-3 top-3">
            <StockBadge
              status={fabric.stockStatus}
              className="shadow-sm backdrop-blur"
            />
          </div>
          <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 text-[11px] font-medium text-white/95">
            <span className="shrink-0 rounded-full bg-black/35 px-2 py-0.5 backdrop-blur">
              {fabric.variantCount} varian
            </span>
            <span className="truncate rounded-full bg-black/35 px-2 py-0.5 backdrop-blur">
              {colorSummary}
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col p-5">
          <h2 className="font-display text-2xl font-semibold leading-tight tracking-tight text-foreground">
            {fabric.name}
          </h2>
          <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">
            {fabric.description}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-muted/70 p-3 text-sm">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Ecer mulai
              </p>
              <p className="mt-0.5 font-semibold text-foreground">
                {formatRupiah(fabric.priceFrom)}
                <span className="text-xs font-normal text-muted-foreground">
                  /m
                </span>
              </p>
            </div>
            <div className="border-l border-border/80 pl-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Roll mulai
              </p>
              <p className="mt-0.5 font-semibold text-foreground">
                {formatRupiah(fabric.priceRollFrom)}
                <span className="text-xs font-normal text-muted-foreground">
                  /roll
                </span>
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4 text-sm font-medium text-primary">
            <span>Lihat detail &amp; stok</span>
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0"
              aria-hidden="true"
            />
          </div>
        </div>
      </Link>
    </article>
  );
}
