import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, clearAdminSession, clearSessionCookie, requestIsSameOrigin } from "@/lib/server/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) {
    return NextResponse.json({ error: "The logout request was refused." }, { status: 403 });
  }
  const jar = await cookies();
  await clearAdminSession(jar.get(ADMIN_COOKIE)?.value);
  const response = NextResponse.json({ ok: true });
  response.headers.set("Set-Cookie", clearSessionCookie());
  return response;
}
