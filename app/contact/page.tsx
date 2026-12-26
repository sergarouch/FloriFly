import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata = {
  title: "Contact — Florifly",
  description: "Contact the Florifly necklace studio in Bergen County, New Jersey.",
};

export default function ContactPage() {
  return (
    <>
      <SiteHeader />
      <main className="prose">
        <h1>Contact</h1>
        <p>
          <a href="mailto:sergarouch@gmail.com">sergarouch@gmail.com</a>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
