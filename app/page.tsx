import Link from "next/link";
import { HeroStage } from "@/components/HeroStage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { PIECES, TEMPLATES } from "@/lib/engine/catalog";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <div>
            <p className="eyebrow">Bergen County, New Jersey</p>
            <h1>Jewelry, drawn in the round.</h1>
            <p className="lede">
              Florifly is a custom studio for rings, necklaces, bracelets, and earrings. Shape every measure in 3D,
              choose sterling silver or gold, and send the model to be printed and finished.
            </p>
            <div className="hero-actions">
              <Link className="btn" href="/design">
                Open the studio
              </Link>
              <Link className="btn ghost" href="/#templates">
                Start from a template
              </Link>
            </div>
          </div>
          <HeroStage />
        </section>

        <section className="section">
          <h2>Four kinds of pieces</h2>
          <p className="sub">Each studio opens with the measures that belong to that piece.</p>
          <div className="piece-grid">
            {PIECES.map((piece) => (
              <Link key={piece.id} className="card" href={`/design?piece=${piece.id}`}>
                <div className="meta">{piece.label}</div>
                <h3>{piece.label}</h3>
                <p>{piece.blurb}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="section" id="templates">
          <h2>Templates to begin with</h2>
          <p className="sub">Named for towns around Bergen County. Open one, then change every measure.</p>
          <div className="template-grid">
            {TEMPLATES.map((template) => (
              <Link key={template.id} className="card" href={`/design?template=${template.id}`}>
                <div className="meta">{template.kind}</div>
                <h3>{template.name}</h3>
                <p>{template.blurb}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="section" id="process">
          <h2>From model to metal</h2>
          <p className="sub">Wait times will be posted here once the studio has a steady print queue.</p>
          <div className="steps">
            <article className="card">
              <div className="meta">01</div>
              <h3>Design</h3>
              <p>Set the size, profile, stone, metal, and lettering. The model updates as you work.</p>
            </article>
            <article className="card">
              <div className="meta">02</div>
              <h3>Send</h3>
              <p>When the piece is right, send the design. The studio receives the print file and your notes.</p>
            </article>
            <article className="card">
              <div className="meta">03</div>
              <h3>Review</h3>
              <p>Florifly checks the model for casting, then confirms timing. Estimates will be automated later.</p>
            </article>
            <article className="card">
              <div className="meta">04</div>
              <h3>Make</h3>
              <p>The piece is printed and finished in sterling silver or gold, then prepared for you.</p>
            </article>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
