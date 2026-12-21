import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import "./dark-theme.css";
import { Providers } from "./store/Providers";
import { SidebarWrapper } from "@/components/layout/sidebar";
import { PageShortcuts } from "@/components/layout/page-shortcuts";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ASHTAVINAYAKA",
  description: "Enterprise Resource Planning for the Petrochemical Industry",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="min-h-full antialiased font-sans" suppressHydrationWarning>
        <Providers>
          <PageShortcuts />
          <SidebarWrapper>
            {children}
          </SidebarWrapper>
        </Providers>
      </body>
    </html>
  );
}