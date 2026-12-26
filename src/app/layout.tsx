import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { BottomNav } from "@/components/layout/BottomNav";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
const fraunces = Fraunces({ subsets: ["latin"], display: "swap", variable: "--font-display", style: ["normal", "italic"], weight: ["400", "500", "600"] });
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://sure-wave.boxd.sh";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "DramaMu — Nonton Drama Pendek, Anime & Komik Sub Indo", template: "%s | DramaMu" },
  description: "Nonton drama pendek, anime, dan komik berbahasa Indonesia gratis tanpa login. Episode vertical ala TikTok, tahan untuk 2x.",
  robots: { index: true, follow: true },
  openGraph: { type: "website", siteName: "DramaMu", locale: "id_ID", url: SITE, title: "DramaMu — Drama, Anime & Komik", description: "Katalog drama pendek, anime, dan komik Indonesia. Gratis tanpa login." },
  twitter: { card: "summary_large_image", title: "DramaMu", description: "Drama pendek, anime & komik sub Indo." },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0f", viewportFit: "cover",
  width: "device-width", initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh bg-[#0a0a0c] font-[family-name:var(--font-inter)] text-zinc-100 antialiased">
        <Header />
        <div className="site-content pb-24 md:pb-0">{children}</div>
        <Footer />
        <BottomNav />
      </body>
    </html>
  );
}
