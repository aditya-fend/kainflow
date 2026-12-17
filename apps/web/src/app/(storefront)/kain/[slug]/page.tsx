import { FabricDetail } from "@/components/storefront/fabric-detail";

export default async function FabricDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <FabricDetail slug={slug} />;
}
