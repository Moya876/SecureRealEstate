import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://secure-home-rental-prototype.vercel.app"),
  title: "SecureHomeRental | Private rental verification",
  description: "A privacy-first rental verification platform for landlords, tenants and review teams.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  openGraph: {
    title: "SecureHomeRental | Private rental verification",
    description: "Private rental verification. Clear results.",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "SecureHomeRental | Private rental verification",
    description: "Private rental verification. Clear results.",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
