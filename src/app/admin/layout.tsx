import type { Metadata } from "next";
import "../globals.css";
import { fontVars } from "@/lib/fonts";

export const metadata: Metadata = {
  title: { default: "Control room", template: "%s | PVP Control room" },
  robots: { index: false, follow: false },
};

export default function AdminRoot({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="en" className={fontVars}>
      <body className="min-h-screen bg-[#f4f6f6]">{children}</body>
    </html>
  );
}
