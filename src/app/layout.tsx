import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LinkGuard — Spam & Phishing Link Detection Bot Console",
  description:
    "Multi-layer phishing detection pipeline, live Telegram/Discord/Slack bot moderation simulator, SHAP explainability, campaign clustering, and security operations dashboard.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="bg-[#0B0F17] text-[#F8FAFC] font-sans antialiased selection:bg-[#00D1FF]/25 selection:text-[#F8FAFC]">
        {children}
      </body>
    </html>
  );
}
