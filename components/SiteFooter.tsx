import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>
        <a href="mailto:sergarouch@gmail.com">sergarouch@gmail.com</a>
      </div>
      <div>
        <Link href="/privacy">Privacy</Link>
      </div>
    </footer>
  );
}
