import { ThemePicker } from "@/components/theme-picker";
import { brandTitle } from "@/lib/brand";
import type { Metadata } from "next";
import "./globals.css";
import "./theme.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
  title: brandTitle,
  description: "A privacy-first rental verification platform for landlords, tenants and review teams.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  openGraph: {
    title: brandTitle,
    description: "Private rental verification. Clear results.",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: brandTitle,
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
      <body>
        {children}
        <ThemePicker />
      </body>
    </html>
  );
}
