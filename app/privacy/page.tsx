import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Privacy — Florifly",
  description: "How Florifly uses the details you send with an order.",
};

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="prose">
        <h1>Privacy</h1>
        <p>
          When you place an order, Florifly keeps your name, email, notes, and the pieces you chose so the studio can
          confirm and fill the order.
        </p>
        <p>
          Those details are sent to the Florifly studio inbox. They are used to fill the order and to reply to you.
          They are not sold. Your cart is kept in your own browser until you order.
        </p>
        <p>Florifly is based in Bergen County, New Jersey.</p>
      </main>
      <SiteFooter />
    </>
  );
}
