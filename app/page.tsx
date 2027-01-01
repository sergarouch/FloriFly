import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { PieceThumb } from "@/components/PieceThumb";
import { listPieces } from "@/lib/pieces/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const pieces = await listPieces(true);
  return (
    <>
      <SiteHeader />
      <main className="section shop">
        <h1>Pieces</h1>
        <p className="sub">Rings and jewelry made in Bergen County. Choose a piece to see sizes and options.</p>
        {pieces.length === 0 ? <p className="hint">No pieces are for sale yet.</p> : null}
        <div className="piece-grid">
          {pieces.map((piece) => (
            <Link className="card" key={piece.id} href={`/pieces/${piece.slug}`}>
              <PieceThumb
                slug={piece.slug}
                metal={piece.params.customizations.find((custom) => custom.id === "metal")?.defaultValue === "silver" ? "silver" : "gold"}
              />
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
