import Link from "next/link";

export function BrandLogo() {
  return (
    <Link href="/" className="wordmark" aria-label="Florifly home">
      <img src="/logo.png" alt="Florifly" width={816} height={280} />
    </Link>
  );
}
