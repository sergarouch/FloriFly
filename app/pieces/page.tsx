import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { listPieces } from "@/lib/pieces/store";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pieces — Florifly",
  description: "Browse Florifly pieces with sizes and custom options.",
};

export default async function PiecesPage() {
  const pieces = await listPieces(true);
  return (
    <>
      <SiteHeader />
      <main className="section">
        <h1>Pieces</h1>
        <p className="sub">Imported designs, with the sizes and options set for each piece.</p>
        {pieces.length === 0 ? <p className="hint">No pieces have been imported yet.</p> : null}
        <div className="piece-grid">
          {pieces.map((piece) => (
            <Link className="card" key={piece.id} href={`/pieces/${piece.slug}`}>
              <div className="meta">{piece.params.kind}</div>
              <h3>{piece.params.name}</h3>
              <p>{piece.params.description}</p>
              <strong>${piece.params.priceUsd.toFixed(2)}</strong>
              <p>{piece.params.quantity > 0 ? `${piece.params.quantity} available` : "Sold out"}</p>
            </Link>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
