import { NextResponse } from "next/server";
import { getPieceBySlug } from "@/lib/pieces/store";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const piece = await getPieceBySlug(slug, true);
  if (!piece) return NextResponse.json({ error: "That piece was not found." }, { status: 404 });
  return NextResponse.json({
    slug: piece.slug,
    modelName: piece.modelName,
    params: piece.params,
  });
}
