import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>Florifly · Bergen County, New Jersey</div>
      <div>
        <Link href="/privacy">Privacy</Link>
      </div>
    </footer>
  );
}
