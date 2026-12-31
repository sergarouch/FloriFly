import { NextResponse } from "next/server";
import { previewFromModel } from "@/lib/pieces/model";
import { sanitizePieceParams, validatePieceParams } from "@/lib/pieces/schema";
import { updatePiece } from "@/lib/pieces/store";
import { requestIsSameOrigin, requireAdmin } from "@/lib/server/admin";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!requestIsSameOrigin(request)) return NextResponse.json({ error: "The edit was refused." }, { status: 403 });
  if (!(await requireAdmin())) return NextResponse.json({ error: "Sign in as admin." }, { status: 401 });
  const { id } = await context.params;
  try {
    const form = await request.formData();
    const raw = form.get("piece");
    if (typeof raw !== "string") return NextResponse.json({ error: "The piece details could not be read." }, { status: 400 });
    const params = sanitizePieceParams(JSON.parse(raw));
    const problem = validatePieceParams(params);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    const model = form.get("model");
    if (model instanceof File && model.size > 0) {
      const bytes = new Uint8Array(await model.arrayBuffer());
      const mesh = await previewFromModel(model.name, bytes);
      const piece = await updatePiece(id, params, { name: model.name, bytes, mesh });
      if (!piece) return NextResponse.json({ error: "That piece was not found." }, { status: 404 });
      return NextResponse.json({ piece });
    }
    const piece = await updatePiece(id, params);
    if (!piece) return NextResponse.json({ error: "That piece was not found." }, { status: 404 });
    return NextResponse.json({ piece });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The piece could not be saved.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
