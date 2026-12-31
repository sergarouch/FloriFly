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
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let id = "FF-";
  for (let i = 0; i < 6; i++) id += alphabet[bytes[i]! % alphabet.length];
  return id;
}

function saveError() {
  return NextResponse.json({ error: "The design could not be saved." }, { status: 500 });
}

export async function POST(request: Request) {
  try {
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

    let id = "";
    let saved = false;
    for (let attempt = 0; attempt < 5; attempt++) {
      id = orderId();
      try {
        const rows = await sql<{ id: string }>(
          `insert into orders
            (id, customer_name, customer_email, customer_phone, notes, piece, metal, design, volume_mm3, weight_g, stl, email_status, email_error)
           values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13)
           on conflict (id) do nothing
           returning id`,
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
            "pending",
            null,
          ],
        );
        if (rows[0]?.id) {
          saved = true;
          break;
        }
      } catch {
        break;
      }
    }

    let mail: { sent: boolean; error?: string };
    try {
      mail = await sendDesignEmail({
        id,
        name,
        email,
        phone,
        notes,
        design,
        weightG: built.weightG,
        stl,
      });
    } catch (error) {
      mail = { sent: false, error: error instanceof Error ? error.message : "not sent" };
    }

    if (saved) {
      const emailError = mail.sent ? null : (mail.error ?? "not sent").slice(0, 300);
      try {
        await sql(`update orders set email_status=$2, email_error=$3 where id=$1`, [
          id,
          mail.sent ? "sent" : "pending",
          emailError,
        ]);
      } catch {
        // The order row is already stored as pending.
      }
      return NextResponse.json({ id, emailed: mail.sent });
    }

    if (mail.sent) return NextResponse.json({ id, emailed: true });
    return saveError();
  } catch {
    return saveError();
  }
}
