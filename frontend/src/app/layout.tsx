import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { constructMetadata } from "@/lib/metadata";
import { OrganizationStructuredData } from "@/components/StructuredData";
import { Toaster } from "@/components/ui/sonner";
import { WhatsAppFloatingButton } from "@/components/WhatsAppFloatingButton";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = constructMetadata({
  title: {
    default: "Glam by Lynn — Bridal & Event Makeup in Kitui & Nairobi",
    template: "%s | Glam by Lynn",
  },
  description: "Bridal, bridesmaid and event makeup by Glam by Lynn in Kitui and Nairobi, Kenya, plus beauty products delivered to you. Book online or on WhatsApp.",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <OrganizationStructuredData />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <SessionProvider>{children}</SessionProvider>
        <WhatsAppFloatingButton />
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
