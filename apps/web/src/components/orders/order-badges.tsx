import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type {
  OrderChannel,
  OrderStatus,
  PaymentStatus,
} from "@/lib/types";

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Menunggu",
  CONFIRMED: "Dikonfirmasi",
  READY: "Siap",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

const STATUS_CLASS: Record<OrderStatus, string> = {
  PENDING: "border-amber-600/25 bg-amber-500/10 text-amber-800",
  CONFIRMED: "border-sky-600/25 bg-sky-500/10 text-sky-800",
  READY: "border-primary/25 bg-primary/10 text-primary",
  COMPLETED: "border-emerald-700/25 bg-emerald-600/10 text-emerald-800",
  CANCELLED: "border-destructive/25 bg-destructive/10 text-destructive",
};

export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn("h-6 px-2.5", STATUS_CLASS[status], className)}
    >
      {STATUS_LABEL[status]}
    </Badge>
  );
}

export function PaymentStatusBadge({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-6 px-2.5",
        status === "PAID"
          ? "border-emerald-700/25 bg-emerald-600/10 text-emerald-800"
          : "border-border bg-muted/60 text-muted-foreground",
        className,
      )}
    >
      {status === "PAID" ? "Lunas" : "Belum bayar"}
    </Badge>
  );
}

export function ChannelBadge({
  channel,
  className,
}: {
  channel: OrderChannel;
  className?: string;
}) {
  return (
    <Badge variant="outline" className={cn("h-6 px-2.5", className)}>
      {channel === "POS" ? "POS" : "Storefront"}
    </Badge>
  );
}

export const ORDER_STATUS_LABEL = STATUS_LABEL;
