import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "@/lib/server/db";

const COOKIE = "florifly_admin";
const SESSION_DAYS = 7;

export function adminCredentials(): { email: string; password: string } | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const password = process.env.ADMIN_PASSWORD?.trim() ?? "";
  if (email && password) return { email, password };
  return null;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) {
    timingSafeEqual(a, a);
    return false;
  }
  return timingSafeEqual(a, b);
}

export function credentialsMatch(email: string, password: string): boolean {
  const expected = adminCredentials();
  if (!expected) return false;
  const emailOk = safeEqual(email.trim().toLowerCase(), expected.email);
  const passwordOk = safeEqual(password.trim(), expected.password);
  return emailOk && passwordOk;
}

export async function createAdminSession(): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await sql(
    `insert into admin_sessions (token_hash, expires_at)
     values ($1, now() + ($2 || ' days')::interval)`,
    [hashToken(token), String(SESSION_DAYS)],
  );
  return token;
}

export async function clearAdminSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await sql(`delete from admin_sessions where token_hash = $1`, [hashToken(token)]);
}

export async function adminSessionValid(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const rows = await sql<{ token_hash: string }>(
    `select token_hash from admin_sessions where token_hash = $1 and expires_at > now()`,
    [hashToken(token)],
  );
  return rows.length > 0;
}

export async function requireAdmin(): Promise<boolean> {
  const jar = await cookies();
  return adminSessionValid(jar.get(COOKIE)?.value);
}

export function sessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

export function clearSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function requestIsSameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = request.headers.get("origin");
  return Boolean(origin);
}

export { COOKIE as ADMIN_COOKIE };
