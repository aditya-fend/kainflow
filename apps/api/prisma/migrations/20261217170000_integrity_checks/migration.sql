-- Domain integrity constraints that are not expressed in the Prisma schema.
ALTER TABLE "fabric_variants"
  ADD CONSTRAINT "fabric_variants_stock_meters_non_negative" CHECK ("stockMeters" >= 0),
  ADD CONSTRAINT "fabric_variants_meters_per_roll_positive" CHECK ("metersPerRoll" > 0),
  ADD CONSTRAINT "fabric_variants_min_ecer_positive" CHECK ("minEcerMeters" >= 1);

ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "order_items_meters_per_unit_positive" CHECK ("metersPerUnitSnapshot" > 0),
  ADD CONSTRAINT "order_items_amounts_non_negative" CHECK ("unitPrice" >= 0 AND "lineTotal" >= 0);

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_total_non_negative" CHECK ("totalAmount" >= 0);

ALTER TABLE "stock_movements"
  ADD CONSTRAINT "stock_movements_balance_non_negative" CHECK ("balanceAfter" >= 0);
