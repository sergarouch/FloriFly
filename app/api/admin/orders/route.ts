import { NextResponse } from "next/server";
import { listRecentDesignOrders, listRecentShopOrders } from "@/lib/server/admin-orders";
import { requireAdmin } from "@/lib/server/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = {
  "cache-control": "private, no-store",
  "x-robots-tag": "noindex, nofollow",
};

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Sign in as admin." }, { status: 401, headers: noStore });
  }
  const [shopOrders, designOrders] = await Promise.all([listRecentShopOrders(), listRecentDesignOrders()]);
  return NextResponse.json({ shopOrders, designOrders }, { headers: noStore });
}
