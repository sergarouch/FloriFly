import { AdminApp } from "@/components/AdminApp";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata = {
  title: "Admin — Florifly",
  description: "Import and edit Florifly pieces.",
};

export default function AdminPage() {
  return (
    <>
      <SiteHeader />
      <main className="section">
        <AdminApp />
      </main>
      <SiteFooter />
    </>
  );
}
