import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KainFlow — Order-to-Stock OS untuk Bisnis Kain",
  description:
    "Katalog kain, order storefront dan POS, reservasi stok transaksional, dan background job dalam satu alur data.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased">
        {children}
      </body>
    </html>
  );
}
