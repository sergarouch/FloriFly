import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="prose">
        <h1>Privacy</h1>
        <p>
          When you send a design, Florifly keeps your name, email, optional phone number, notes, and the jewelry
          parameters so the studio can print and finish the piece.
        </p>
        <p>
          The model and those details are sent to the Florifly studio inbox. They are used to make the piece and to
          reply to you. They are not sold.
        </p>
        <p>Florifly is based in Bergen County, New Jersey.</p>
      </main>
      <SiteFooter />
    </>
  );
}
