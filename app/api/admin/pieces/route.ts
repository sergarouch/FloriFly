import { NextResponse } from "next/server";
import { readPiecePackage } from "@/lib/pieces/package";
import { previewFromModel } from "@/lib/pieces/model";
import { sanitizePieceParams, validatePieceParams } from "@/lib/pieces/schema";
import { insertPiece, listPieces } from "@/lib/pieces/store";
import { requestIsSameOrigin, requireAdmin } from "@/lib/server/admin";

export const runtime = "nodejs";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Sign in as admin." }, { status: 401 });
  return NextResponse.json({ pieces: await listPieces(false) });
}

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return NextResponse.json({ error: "The import was refused." }, { status: 403 });
  if (!(await requireAdmin())) return NextResponse.json({ error: "Sign in as admin." }, { status: 401 });

  const form = await request.formData();
  try {
    const pack = form.get("package");
    if (pack instanceof File) {
      const imported = readPiecePackage(new Uint8Array(await pack.arrayBuffer()));
      const mesh = await previewFromModel(imported.modelName, imported.modelBytes);
      const stoneMesh = imported.stoneName && imported.stoneBytes
        ? await previewFromModel(imported.stoneName, imported.stoneBytes)
        : null;
      const piece = await insertPiece({ ...imported, mesh, stoneMesh });
      return NextResponse.json({ piece });
    }

    const raw = form.get("piece");
    const model = form.get("model");
    if (typeof raw !== "string" || !(model instanceof File)) {
      return NextResponse.json({ error: "Import a package zip, or piece details plus a model." }, { status: 400 });
    }
    const params = sanitizePieceParams(JSON.parse(raw));
    const problem = validatePieceParams(params);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    const modelBytes = new Uint8Array(await model.arrayBuffer());
    const mesh = await previewFromModel(model.name, modelBytes);
    const piece = await insertPiece({ params, modelName: model.name, modelBytes, mesh });
    return NextResponse.json({ piece });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The piece could not be imported.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
