import { CartView } from "@/components/CartView";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata = {
  title: "Cart — Florifly",
  description: "Review your Florifly pieces and place a demo order.",
};

export default function CartPage() {
  return (
    <>
      <SiteHeader />
      <main className="section cart-page">
        <CartView />
      </main>
      <SiteFooter />
    </>
  );
}
