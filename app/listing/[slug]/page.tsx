import { redirect } from "next/navigation";

export default async function LegacyListingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/listings/${encodeURIComponent(slug)}`);
}
