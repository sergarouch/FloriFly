import { beforeEach, describe, expect, it, vi } from "vitest";

const cookieGet = vi.fn();

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: cookieGet }),
}));

describe("admin orders route", () => {
  beforeEach(() => {
    cookieGet.mockReset();
    cookieGet.mockReturnValue(undefined);
  });

  it("returns 401 and no order data without an admin session", async () => {
    const { GET } = await import("../app/api/admin/orders/route");
    const response = await GET();
    expect(response.status).toBe(401);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toEqual({ error: "Sign in as admin." });
    expect(body).not.toHaveProperty("shopOrders");
    expect(body).not.toHaveProperty("designOrders");
  });
});
