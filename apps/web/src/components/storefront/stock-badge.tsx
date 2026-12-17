import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { StockStatus } from "@/lib/types";

const STOCK_LABEL: Record<StockStatus, string> = {
  AVAILABLE: "Tersedia",
  LOW: "Stok terbatas",
  OUT: "Stok habis",
};

const STOCK_CLASS: Record<StockStatus, string> = {
  AVAILABLE: "border-[#c9d8bd] bg-[#e9f0e2] text-[#2f4a2c]",
  LOW: "border-[#ecd9b0] bg-[#fbf0d9] text-[#7a5312]",
  OUT: "border-[#e5c5be] bg-[#f4e4e0] text-[#7d2f24]",
};

export function StockBadge({
  status,
  className,
}: {
  status: StockStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
        STOCK_CLASS[status],
        className,
      )}
    >
      {STOCK_LABEL[status]}
    </Badge>
  );
}
