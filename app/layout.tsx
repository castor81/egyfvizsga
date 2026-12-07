import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Egységes Gyalogostiszti Felkészítés – vizsga",
  description: "Egységes Gyalogostiszti Felkészítés (EGYF) – szakasz fázis, online vizsga",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#e4dfca" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hu">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <div className="bg" aria-hidden>
          <div className="blob b1" /><div className="blob b2" /><div className="blob b3" />
          <div className="blob b4" /><div className="blob b5" />
        </div>
        <div className="pattern" aria-hidden />
        {children}
      </body>
    </html>
  );
}
