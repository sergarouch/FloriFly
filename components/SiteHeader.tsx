"use client";

import Link from "next/link";
import { BrandLogo } from "./BrandLogo";
import { useCart } from "./CartProvider";

export function SiteHeader() {
  const { count } = useCart();
  return (
    <header className="site-header">
      <BrandLogo />
      <nav className="nav">
        <Link href="/">Pieces</Link>
        <Link href="/contact">Contact</Link>
        <Link href="/admin">Admin</Link>
        <Link href="/cart" className="cart-link">
          Cart{count > 0 ? ` (${count})` : ""}
        </Link>
      </nav>
    </header>
  );
}
