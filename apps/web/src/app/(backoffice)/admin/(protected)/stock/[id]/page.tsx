import { VariantMovementsView } from "@/components/admin/variant-movements-view";

export default async function AdminVariantMovementsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <VariantMovementsView id={id} />;
}
