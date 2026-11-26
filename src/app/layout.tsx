import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "@heigin/ui/styles.css";
import "@heigin/ui/base.css";
import "./globals.css";
import { ToastProvider } from "@heigin/ui";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "LLMOps Live",
  description: "An interactive LLMOps session: prompt versions, evals, guardrails and monitoring, live.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans text-ink">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
