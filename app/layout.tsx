import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Florifly — Custom necklaces, designed in 3D",
  description:
    "Design a custom necklace in 3D. Florifly is a necklace studio in Bergen County, New Jersey.",
  icons: { icon: "/favicon.png" },
  openGraph: {
    title: "Florifly — Custom necklaces, designed in 3D",
    description:
      "Design a custom necklace in 3D. Florifly is a necklace studio in Bergen County, New Jersey.",
    images: ["/logo.png"],
  },
  twitter: {
    card: "summary",
    title: "Florifly — Custom necklaces, designed in 3D",
    description:
      "Design a custom necklace in 3D. Florifly is a necklace studio in Bergen County, New Jersey.",
    images: ["/logo.png"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
