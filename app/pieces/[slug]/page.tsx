import { notFound } from "next/navigation";
import { PieceConfigurator } from "@/components/PieceConfigurator";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getPieceBySlug } from "@/lib/pieces/store";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const piece = await getPieceBySlug(slug, true);
  return { title: piece ? `${piece.params.name} — Florifly` : "Piece — Florifly" };
}

export default async function PiecePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const piece = await getPieceBySlug(slug, true);
  if (!piece) notFound();
  return (
    <>
      <SiteHeader />
      <main className="section">
        <PieceConfigurator slug={piece.slug} params={piece.params} />
      </main>
      <SiteFooter />
    </>
  );
}
