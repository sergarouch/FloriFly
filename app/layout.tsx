import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";

export const metadata: Metadata = {
  title: "Florifly — Jewelry made in Bergen County",
  description:
    "Rings and jewelry made in Bergen County, New Jersey. Browse the pieces and order online.",
  icons: { icon: "/favicon.png" },
  openGraph: {
    title: "Florifly — Jewelry made in Bergen County",
    description:
      "Rings and jewelry made in Bergen County, New Jersey. Browse the pieces and order online.",
    images: ["/logo.png"],
  },
  twitter: {
    card: "summary",
    title: "Florifly — Jewelry made in Bergen County",
    description:
      "Rings and jewelry made in Bergen County, New Jersey. Browse the pieces and order online.",
    images: ["/logo.png"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="color-scheme" content="light only" />
      </head>
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
