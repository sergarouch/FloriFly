import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getPieceBySlug } from "@/lib/pieces/store";
import { sql } from "@/lib/server/db";
import { sendShopOrderEmail } from "@/lib/server/mail";
import { MAX_LINES } from "@/lib/shop/cart";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 16 * 1024;

type OrderItem = {
  slug: string;
  name: string;
  size: string;
  options: string[];
  quantity: number;
  priceUsd: number;
};

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function orderId(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let id = "FS-";
  for (let i = 0; i < 6; i++) id += alphabet[bytes[i]! % alphabet.length];
  return id;
}

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

/** Prices each line from the published piece, never from the cart. */
async function priceItems(input: unknown): Promise<{ items: OrderItem[] } | { error: string }> {
  if (!Array.isArray(input) || input.length === 0) return { error: "Your cart is empty." };
  if (input.length > MAX_LINES) return { error: "Your cart has too many different pieces." };
  const items: OrderItem[] = [];
  for (const raw of input) {
    const line = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const piece = await getPieceBySlug(clean(line.slug, 80), true);
    if (!piece) return { error: "A piece in your cart is no longer for sale. Remove it and try again." };
    const { params } = piece;
    const quantity = Math.floor(Number(line.quantity));
    if (!(quantity >= 1)) return { error: `Choose how many ${params.name} you want.` };
    if (quantity > params.quantity) {
      return { error: params.quantity > 0 ? `Only ${params.quantity} ${params.name} ${params.quantity === 1 ? "is" : "are"} available.` : `${params.name} is sold out.` };
    }
    const sizeId = clean(line.sizeId, 40);
    const size = params.sizes.find((item) => item.id === sizeId);
    if (params.sizes.length > 0 && !size) return { error: `Choose a size for ${params.name}.` };

    const chosen = line.options && typeof line.options === "object" ? (line.options as Record<string, unknown>) : {};
    const options: string[] = [];
    for (const custom of params.customizations) {
      const value = clean(chosen[custom.id], custom.type === "text" ? custom.maxLength : 60);
      if (custom.type === "choice") {
        const option = custom.options.find((item) => item.id === value);
        if (!option) return { error: `Choose ${custom.label.toLowerCase()} for ${params.name}.` };
        options.push(`${custom.label}: ${option.label}`);
      } else if (custom.type === "number") {
        const n = Number(value);
        if (value === "" || !Number.isFinite(n)) return { error: `Enter ${custom.label.toLowerCase()} for ${params.name}.` };
        if ((custom.min !== null && n < custom.min) || (custom.max !== null && n > custom.max)) {
          return { error: `${custom.label} for ${params.name} is out of range.` };
        }
        options.push(`${custom.label}: ${n}${custom.unit ? ` ${custom.unit}` : ""}`);
      } else if (value) {
        options.push(`${custom.label}: ${value}`);
      }
    }
    items.push({
      slug: piece.slug,
      name: params.name,
      size: size?.label ?? "",
      options,
      quantity,
      priceUsd: params.priceUsd,
    });
  }
  return { items };
}

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return bad("This order is too large.", 413);
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return bad("The order could not be read.");
    }

    const name = clean(body.name, 80);
    const email = clean(body.email, 120).toLowerCase();
    const notes = clean(body.notes, 600);
    if (name.length < 2) return bad("Please add your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Please add a valid email.");

    const priced = await priceItems(body.items);
    if ("error" in priced) return bad(priced.error, 409);
    const totalUsd = Math.round(priced.items.reduce((sum, item) => sum + item.priceUsd * item.quantity, 0) * 100) / 100;

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const ipHash = createHash("sha256").update(ip).digest("hex");
    const recent = await sql<{ n: number }>(
      `select count(*)::int as n from shop_orders where client_ip_hash = $1 and created_at > now() - interval '10 minutes'`,
      [ipHash],
    );
    if ((recent[0]?.n ?? 0) >= 5) return bad("Please wait before placing another order.", 429);

    let id = "";
    for (let attempt = 0; attempt < 5 && !id; attempt++) {
      const candidate = orderId();
      const rows = await sql<{ id: string }>(
        `insert into shop_orders (id, customer_name, customer_email, notes, items, total_usd, email_status, client_ip_hash)
         values ($1,$2,$3,$4,$5::jsonb,$6,'pending',$7) on conflict (id) do nothing returning id`,
        [candidate, name, email, notes || null, JSON.stringify(priced.items), totalUsd, ipHash],
      );
      if (rows[0]?.id) id = candidate;
    }
    if (!id) return bad("The order could not be saved.", 500);

    let mail: { sent: boolean; error?: string };
    try {
      mail = await sendShopOrderEmail({ id, name, email, notes, items: priced.items, totalUsd });
    } catch (error) {
      mail = { sent: false, error: error instanceof Error ? error.message : "not sent" };
    }
    await sql(`update shop_orders set email_status=$2, email_error=$3 where id=$1`, [
      id,
      mail.sent ? "sent" : "pending",
      mail.sent ? null : (mail.error ?? "not sent").slice(0, 300),
    ]).catch(() => undefined);

    return NextResponse.json({ id, totalUsd, emailed: mail.sent });
  } catch {
    return bad("The order could not be saved.", 500);
  }
}
