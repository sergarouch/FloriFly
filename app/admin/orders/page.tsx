import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { formatEt, listRecentDesignOrders, listRecentShopOrders } from "@/lib/server/admin-orders";
import { requireAdmin } from "@/lib/server/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export const metadata = {
  title: "Orders — Florifly admin",
  description: "Recent Florifly orders.",
  robots: { index: false, follow: false },
};

export default async function AdminOrdersPage() {
  await connection();
  if (!(await requireAdmin())) redirect("/admin");

  const [shopOrders, designOrders] = await Promise.all([listRecentShopOrders(), listRecentDesignOrders()]);

  return (
    <>
      <SiteHeader />
      <main className="section">
        <section className="admin-card">
          <div className="admin-head">
            <h1>Orders</h1>
            <Link href="/admin">Pieces</Link>
          </div>
          <p className="hint">Latest 50 demo-cart orders and design orders. Times are Eastern.</p>

          <h2>Shop orders</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Id</th>
                  <th>Created</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Total</th>
                  <th>Email status</th>
                  <th>Email error</th>
                </tr>
              </thead>
              <tbody>
                {shopOrders.map((order) => (
                  <tr key={order.id}>
                    <td>{order.id}</td>
                    <td>{formatEt(order.created_at)}</td>
                    <td>{order.customer_name}</td>
                    <td>{order.customer_email}</td>
                    <td>${Number(order.total_usd).toFixed(2)}</td>
                    <td>{order.email_status}</td>
                    <td>{order.email_error ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2>Design orders</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Id</th>
                  <th>Created</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Piece</th>
                  <th>Email status</th>
                  <th>Email error</th>
                </tr>
              </thead>
              <tbody>
                {designOrders.map((order) => (
                  <tr key={order.id}>
                    <td>{order.id}</td>
                    <td>{formatEt(order.created_at)}</td>
                    <td>{order.customer_name}</td>
                    <td>{order.customer_email}</td>
                    <td>
                      {order.piece} · {order.metal}
                    </td>
                    <td>{order.email_status}</td>
                    <td>{order.email_error ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
