import { sql } from "@/lib/server/db";

const LIMIT = 50;

export type ShopOrderRow = {
  id: string;
  created_at: string | Date;
  customer_name: string;
  customer_email: string;
  total_usd: string | number;
  email_status: string;
  email_error: string | null;
};

export type DesignOrderRow = {
  id: string;
  created_at: string | Date;
  customer_name: string;
  customer_email: string;
  piece: string;
  metal: string;
  email_status: string;
  email_error: string | null;
};

export async function listRecentShopOrders(): Promise<ShopOrderRow[]> {
  return sql<ShopOrderRow>(
    `select id, created_at, customer_name, customer_email, total_usd, email_status, email_error
       from shop_orders
      order by created_at desc
      limit $1`,
    [LIMIT],
  );
}

export async function listRecentDesignOrders(): Promise<DesignOrderRow[]> {
  return sql<DesignOrderRow>(
    `select id, created_at, customer_name, customer_email, piece, metal, email_status, email_error
       from orders
      order by created_at desc
      limit $1`,
    [LIMIT],
  );
}

export function formatEt(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}
