import { NextResponse } from "next/server";
import { adminCredentials, requireAdmin } from "@/lib/server/admin";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    signedIn: await requireAdmin(),
    configured: adminCredentials() !== null,
  });
}
