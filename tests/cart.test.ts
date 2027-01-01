import { describe, expect, it } from "vitest";
import { cartCount, cartTotal, lineKey, readCart } from "../lib/shop/cart";

describe("cart", () => {
  it("gives the same line to the same piece, size, and options in any order", () => {
    expect(lineKey("ring", "7", { metal: "gold", finish: "polished" })).toBe(lineKey("ring", "7", { finish: "polished", metal: "gold" }));
    expect(lineKey("ring", "7", { metal: "gold" })).not.toBe(lineKey("ring", "8", { metal: "gold" }));
  });

  it("drops malformed stored lines and adds up the rest", () => {
    const lines = readCart(
      JSON.stringify([
        { slug: "ring", sizeId: "7", options: { metal: "gold" }, quantity: 2, priceUsd: 1200, maxQuantity: 3 },
        { slug: "", quantity: 1 },
        { slug: "ring", quantity: 0 },
        "junk",
      ]),
    );
    expect(lines).toHaveLength(1);
    expect(cartCount(lines)).toBe(2);
    expect(cartTotal(lines)).toBe(2400);
    expect(readCart("{not json")).toEqual([]);
  });
});
