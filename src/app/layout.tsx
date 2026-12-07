import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chow Run",
  description: "Get the crew's order right.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#3d5a3a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer className="site-footer">
          <Link href="/privacy">Privacy</Link> · <a href="https://github.com/jnprogrammer/chow-run">Open source</a>
        </footer>
      </body>
    </html>
  );
}
