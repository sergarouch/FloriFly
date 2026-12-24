import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Florifly — Custom jewelry, designed in 3D",
  description:
    "Design rings, necklaces, bracelets, and earrings in 3D. Florifly is a custom jewelry studio in Bergen County, New Jersey.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
