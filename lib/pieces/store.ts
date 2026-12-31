import { sql } from "@/lib/server/db";
import { encodePreviewMesh, type PreviewMesh } from "./mesh";
import { pieceSlug, sanitizePieceParams, type PieceParams } from "./schema";

export type PieceRecord = {
  id: string;
  slug: string;
  params: PieceParams;
  modelName: string;
  updatedAt: string;
};

type PieceRow = {
  id: string;
  slug: string;
  params: unknown;
  model_name: string;
  updated_at: string | Date;
};

function asParams(value: unknown): PieceParams {
  if (typeof value === "string") return sanitizePieceParams(JSON.parse(value));
  return sanitizePieceParams(value);
}

function mapRow(row: PieceRow): PieceRecord {
  return {
    id: row.id,
    slug: row.slug,
    params: asParams(row.params),
    modelName: row.model_name,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export async function listPieces(publishedOnly: boolean): Promise<PieceRecord[]> {
  const rows = await sql<PieceRow>(
    publishedOnly
      ? `select id, slug, params, model_name, updated_at from pieces where published = true order by updated_at desc`
      : `select id, slug, params, model_name, updated_at from pieces order by updated_at desc`,
  );
  return rows.map(mapRow);
}

export async function getPieceBySlug(slug: string, publishedOnly: boolean): Promise<PieceRecord | null> {
  const rows = await sql<PieceRow>(
    publishedOnly
      ? `select id, slug, params, model_name, updated_at from pieces where slug = $1 and published = true`
      : `select id, slug, params, model_name, updated_at from pieces where slug = $1`,
    [slug],
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function getPieceMesh(slug: string, publishedOnly: boolean): Promise<Uint8Array | null> {
  const rows = await sql<{ preview_mesh: Uint8Array }>(
    publishedOnly
      ? `select preview_mesh from pieces where slug = $1 and published = true`
      : `select preview_mesh from pieces where slug = $1`,
    [slug],
  );
  return rows[0]?.preview_mesh ?? null;
}

async function uniqueSlug(name: string, ignoreId?: string): Promise<string> {
  const base = pieceSlug(name);
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? base : `${base}-${i + 1}`;
    const rows = await sql<{ id: string }>(`select id from pieces where slug = $1`, [slug]);
    if (!rows[0] || rows[0].id === ignoreId) return slug;
  }
  return `${base}-${Date.now()}`;
}

export async function insertPiece(input: {
  params: PieceParams;
  modelName: string;
  modelBytes: Uint8Array;
  mesh: PreviewMesh;
  stoneMesh?: PreviewMesh | null;
}): Promise<PieceRecord> {
  const id = crypto.randomUUID();
  const slug = await uniqueSlug(input.params.name);
  await sql(
    `insert into pieces (id, slug, name, kind, description, price_usd, published, params, model_name, model_bytes, preview_mesh)
     values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11)`,
    [
      id,
      slug,
      input.params.name,
      input.params.kind,
      input.params.description,
      input.params.priceUsd,
      input.params.published,
      JSON.stringify(input.params),
      input.modelName,
      Buffer.from(input.modelBytes),
      encodePreviewMesh(input.mesh, input.stoneMesh),
    ],
  );
  const created = await getPieceBySlug(slug, false);
  if (!created) throw new Error("The piece could not be saved.");
  return created;
}

export async function updatePiece(
  id: string,
  params: PieceParams,
  model?: { name: string; bytes: Uint8Array; mesh: PreviewMesh; stoneMesh?: PreviewMesh | null },
): Promise<PieceRecord | null> {
  const current = await sql<{ id: string }>(`select id from pieces where id = $1`, [id]);
  if (!current[0]) return null;
  const slug = await uniqueSlug(params.name, id);
  if (model) {
    await sql(
      `update pieces set slug = $2, name = $3, kind = $4, description = $5, price_usd = $6, published = $7,
         params = $8::jsonb, model_name = $9, model_bytes = $10, preview_mesh = $11, updated_at = now()
       where id = $1`,
      [
        id,
        slug,
        params.name,
        params.kind,
        params.description,
        params.priceUsd,
        params.published,
        JSON.stringify(params),
        model.name,
        Buffer.from(model.bytes),
        encodePreviewMesh(model.mesh, model.stoneMesh),
      ],
    );
  } else {
    await sql(
      `update pieces set slug = $2, name = $3, kind = $4, description = $5, price_usd = $6, published = $7,
         params = $8::jsonb, updated_at = now()
       where id = $1`,
      [id, slug, params.name, params.kind, params.description, params.priceUsd, params.published, JSON.stringify(params)],
    );
  }
  return getPieceBySlug(slug, false);
}

export async function getPieceModel(id: string): Promise<{ name: string; bytes: Uint8Array } | null> {
  const rows = await sql<{ model_name: string; model_bytes: Uint8Array }>(
    `select model_name, model_bytes from pieces where id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  return { name: row.model_name, bytes: row.model_bytes };
}

export async function deletePiece(id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(`delete from pieces where id = $1 returning id`, [id]);
  return rows.length > 0;
}
