import { NextResponse } from "next/server";
import { buildPiece } from "@/lib/engine/build";
import { sanitizeDesign } from "@/lib/engine/sanitize";
import { meshToStl } from "@/lib/engine/stl";
import { sql } from "@/lib/server/db";
import { sendDesignEmail } from "@/lib/server/mail";

export const runtime = "nodejs";

const hits = new Map<string, number[]>();

function limited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  if (recent.length >= 6) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  return false;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function orderId(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let id = "FF-";
  for (let i = 0; i < 6; i++) id += alphabet[Math.floor(Math.random() * alphabet.length)];
  return id;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) {
    return NextResponse.json({ error: "Please wait before sending another design." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The design could not be read." }, { status: 400 });
  }
  const src = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const name = clean(src.name, 80);
  const email = clean(src.email, 120).toLowerCase();
  const phone = clean(src.phone, 40);
  const notes = clean(src.notes, 600);
  if (name.length < 2) return NextResponse.json({ error: "Please add your name." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Please add a valid email." }, { status: 400 });
  }

  const design = sanitizeDesign(src.design);
  if (design.kind !== "necklace") {
    return NextResponse.json({ error: "Florifly is making necklaces only." }, { status: 400 });
  }
  let built;
  try {
    built = await buildPiece(design);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The model could not be built.";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  const stl = meshToStl(built.mesh, design.kind);
  if (stl.byteLength > 8_000_000) {
    return NextResponse.json({ error: "This model is too large to send. Simplify the design." }, { status: 413 });
  }

  const id = orderId();
  const mail = await sendDesignEmail({
    id,
    name,
    email,
    phone,
    notes,
    design,
    weightG: built.weightG,
    stl,
  });

  await sql(
    `insert into orders
      (id, customer_name, customer_email, customer_phone, notes, piece, metal, design, volume_mm3, weight_g, stl, email_status, email_error)
     values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13)`,
    [
      id,
      name,
      email,
      phone || null,
      notes || null,
      design.kind,
      design.metal,
      JSON.stringify(design),
      built.volumeMm3,
      built.weightG,
      Buffer.from(stl),
      mail.sent ? "sent" : "pending",
      mail.sent ? null : mail.error ?? "not sent",
    ],
  );

  return NextResponse.json({ id, emailed: mail.sent });
}
