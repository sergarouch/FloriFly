export type CartLine = {
  key: string;
  slug: string;
  name: string;
  priceUsd: number;
  sizeId: string;
  sizeLabel: string;
  options: Record<string, string>;
  optionLabels: string[];
  quantity: number;
  maxQuantity: number;
};

export const CART_KEY = "florifly-cart";
export const MAX_LINES = 20;

export function lineKey(slug: string, sizeId: string, options: Record<string, string>): string {
  const sorted = Object.keys(options)
    .sort()
    .map((id) => `${id}=${options[id]}`)
    .join("&");
  return `${slug}|${sizeId}|${sorted}`;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** Reads a stored or posted cart, dropping anything malformed. */
export function readCart(input: unknown): CartLine[] {
  let list = input;
  if (typeof input === "string") {
    try {
      list = JSON.parse(input);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const lines: CartLine[] = [];
  for (const item of list.slice(0, MAX_LINES)) {
    if (!item || typeof item !== "object") continue;
    const src = item as Record<string, unknown>;
    const slug = text(src.slug, 80);
    const quantity = Math.floor(Number(src.quantity));
    if (!slug || !(quantity >= 1)) continue;
    const options: Record<string, string> = {};
    if (src.options && typeof src.options === "object") {
      for (const [id, value] of Object.entries(src.options as Record<string, unknown>).slice(0, 20)) {
        options[text(id, 40)] = text(value, 60);
      }
    }
    const sizeId = text(src.sizeId, 40);
    lines.push({
      key: lineKey(slug, sizeId, options),
      slug,
      name: text(src.name, 120),
      priceUsd: Number(src.priceUsd) || 0,
      sizeId,
      sizeLabel: text(src.sizeLabel, 40),
      options,
      optionLabels: Array.isArray(src.optionLabels) ? src.optionLabels.slice(0, 20).map((label) => text(label, 120)) : [],
      quantity: Math.min(quantity, 99),
      maxQuantity: Math.max(1, Math.floor(Number(src.maxQuantity)) || 1),
    });
  }
  return lines;
}

export function cartTotal(lines: CartLine[]): number {
  return Math.round(lines.reduce((sum, line) => sum + line.priceUsd * line.quantity, 0) * 100) / 100;
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}
