import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter" });
const sora = Sora({ subsets: ["latin", "latin-ext"], variable: "--font-sora" });

export const metadata: Metadata = {
  title: { default: "Czarter jachtów na Mazurach – rezerwacja online", template: "%s · Czartery Szatanek" },
  description: "Rezerwacja jachtów z Portu Bocianie Gniazdo w Rynie. Sprawdź wolne terminy i ceny online.",
  icons: { icon: "/icon.svg", apple: "/apple-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#10253D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl" className={`${inter.variable} ${sora.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
