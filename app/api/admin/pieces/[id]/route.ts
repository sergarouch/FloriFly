import { NextResponse } from "next/server";
import { previewFromModel } from "@/lib/pieces/model";
import { sanitizePieceParams, validatePieceParams } from "@/lib/pieces/schema";
import { deletePiece, getPieceModel, updatePiece } from "@/lib/pieces/store";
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
    const stone = form.get("stone");
    const modelFile = model instanceof File && model.size > 0 ? model : null;
    const stoneFile = stone instanceof File && stone.size > 0 ? stone : null;
    if (modelFile || stoneFile) {
      const current = await getPieceModel(id);
      if (!current) return NextResponse.json({ error: "That piece was not found." }, { status: 404 });
      const name = modelFile ? modelFile.name : current.name;
      const bytes = modelFile ? new Uint8Array(await modelFile.arrayBuffer()) : current.bytes;
      const mesh = await previewFromModel(name, bytes);
      const stoneMesh = stoneFile
        ? await previewFromModel(stoneFile.name, new Uint8Array(await stoneFile.arrayBuffer()))
        : null;
      const piece = await updatePiece(id, params, { name, bytes, mesh, stoneMesh });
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

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!requestIsSameOrigin(request)) return NextResponse.json({ error: "The delete was refused." }, { status: 403 });
  if (!(await requireAdmin())) return NextResponse.json({ error: "Sign in as admin." }, { status: 401 });
  const { id } = await context.params;
  const removed = await deletePiece(id);
  if (!removed) return NextResponse.json({ error: "That piece was not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
