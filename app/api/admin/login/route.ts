import { NextResponse } from "next/server";
import { adminCredentials, createAdminSession, credentialsMatch, requestIsSameOrigin, sessionCookie } from "@/lib/server/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) {
    return NextResponse.json({ error: "The login request was refused." }, { status: 403 });
  }
  if (!adminCredentials()) {
    return NextResponse.json({ error: "Admin login is not configured yet." }, { status: 503 });
  }
  let body: { email?: unknown; password?: unknown };
  try {
    body = (await request.json()) as { email?: unknown; password?: unknown };
  } catch {
    return NextResponse.json({ error: "Enter the admin email and password." }, { status: 400 });
  }
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!credentialsMatch(email, password)) {
    return NextResponse.json({ error: "That email or password is not right." }, { status: 401 });
  }
  const token = await createAdminSession();
  const response = NextResponse.json({ ok: true });
  response.headers.set("Set-Cookie", sessionCookie(token));
  return response;
}
