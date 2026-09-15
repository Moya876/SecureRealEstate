import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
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
