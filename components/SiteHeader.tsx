import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="wordmark">
        Flori<span>fly</span>
      </Link>
      <nav className="nav">
        <Link className="hide-sm" href="/#templates">
          Templates
        </Link>
        <Link className="hide-sm" href="/#process">
          How it works
        </Link>
        <Link className="hide-sm" href="/contact">
          Contact
        </Link>
        <Link className="btn" href="/design">
          Design a piece
        </Link>
      </nav>
    </header>
  );
}
