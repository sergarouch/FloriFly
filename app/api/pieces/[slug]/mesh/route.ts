import { NextResponse } from "next/server";
import { getPieceMesh } from "@/lib/pieces/store";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const mesh = await getPieceMesh(slug, true);
  if (!mesh) return NextResponse.json({ error: "That piece was not found." }, { status: 404 });
  return new NextResponse(Buffer.from(mesh), {
    headers: {
      "content-type": "application/octet-stream",
      "cache-control": "no-store",
    },
  });
}
