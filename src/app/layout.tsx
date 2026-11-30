import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { AppProviders } from "@/components/providers/app-providers";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Pöü — Executive workspace",
  description:
    "Intelligent executive operations for Executive Assistants — mail, calendar, tasks, and Pöü Agent.",
  applicationName: "Pöü",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/pou-bot-icon.jpg", type: "image/jpeg" }],
    apple: [{ url: "/pou-bot-icon.jpg", type: "image/jpeg" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full min-w-0 overflow-x-hidden">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}