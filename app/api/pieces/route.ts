import { NextResponse } from "next/server";
import { listPieces } from "@/lib/pieces/store";

export const runtime = "nodejs";

export async function GET() {
  const pieces = await listPieces(true);
  return NextResponse.json({
    pieces: pieces.map((piece) => ({
      slug: piece.slug,
      name: piece.params.name,
      kind: piece.params.kind,
      description: piece.params.description,
      priceUsd: piece.params.priceUsd,
    })),
  });
}
