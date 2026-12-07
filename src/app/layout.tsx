import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const SITE_URL = "https://shivashankarwedstejashwini.vercel.app";
const SITE_TITLE = "Shivashankar & Tejashwini | Wedding Invitation";
const SITE_DESCRIPTION =
  "Together with our families, we invite you to celebrate the wedding of Shivashankar & Tejashwini on 12 December 2026 at 08:47 AM in Karimnagar.";
const OG_IMAGE_URL = `${SITE_URL}/og-wedding.png`;
const OG_IMAGE_ALT = "Shivashankar and Tejashwini Traditional South Indian Wedding Invitation";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/`,
    siteName: "Shivashankar & Tejashwini Wedding",
    locale: "en_IN",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1734,
        height: 907,
        alt: OG_IMAGE_ALT,
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1734,
        height: 907,
        alt: OG_IMAGE_ALT,
      },
    ],
  },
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
