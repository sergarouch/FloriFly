import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

export function SiteHeader() {
  return (
    <header className="site-header">
      <BrandLogo />
      <nav className="nav">
        <Link href="/">Studio</Link>
        <Link href="/pieces">Pieces</Link>
        <Link href="/contact">Contact</Link>
        <Link href="/admin">Admin</Link>
      </nav>
    </header>
  );
}
