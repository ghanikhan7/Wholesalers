import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meridian Trading & Distribution | Wholesale, with a clear path forward",
  description: "A Saudi Arabia focused wholesale and distribution demonstration website and business CRM.",
  applicationName: "Meridian Trading & Distribution",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" dir="ltr"><body>{children}</body></html>;
}
