import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { education, me, site } from "@/lib/content";
import { sizesScript } from "@/lib/walk/sizes";
import "./globals.css";
import "./town.css";
import "./controls.css";

const jersey = localFont({
  src: "./fonts/jersey-15.woff2",
  variable: "--font-jersey",
});

const zen = localFont({
  src: [
    { path: "./fonts/zen-kaku-gothic-new-500.woff2", weight: "500" },
    { path: "./fonts/zen-kaku-gothic-new-700.woff2", weight: "700" },
  ],
  variable: "--font-zen",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: site.title,
  description: site.description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: me.name,
    title: `${me.name}, ${me.role}`,
    description: site.description,
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

export const viewport: Viewport = {
  themeColor: "#9fd8ea",
  viewportFit: "cover",
};

/** For search engines: who this page is about. */
const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: me.name,
  jobTitle: me.role,
  url: site.url,
  affiliation: { "@type": "CollegeOrUniversity", name: education.school },
  sameAs: [me.linkedin],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${jersey.variable} ${zen.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: sizesScript }} />
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }} />
      </body>
    </html>
  );
}
