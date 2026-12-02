import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Shivashankar & Tejashwini — Wedding Invitation",
  description:
    "We solicit your gracious presence at the wedding ceremony of Chi. Shivashankar Chary and Chi. La. Sow. Tejashwini on Saturday, 12th December 2026 at 08:47 AM in Karimnagar.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#120b08] text-[#f7eed9] selection:bg-[#e6c37a]/30 selection:text-[#f7eed9]">
        {children}
      </body>
    </html>
  );
}
