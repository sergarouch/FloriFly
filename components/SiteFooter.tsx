import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>Florifly necklaces · Bergen County, New Jersey</div>
      <div>
        <Link href="/contact">Contact</Link>
        {" · "}
        <Link href="/privacy">Privacy</Link>
      </div>
    </footer>
  );
}
