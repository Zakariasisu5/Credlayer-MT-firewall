import "./globals.css";
import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
export const metadata: Metadata = {
  title: "CredLayer — Market Integrity Firewall",
  description: "CredLayer market integrity dashboard.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>;
}
