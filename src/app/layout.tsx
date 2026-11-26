import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Jeramoyie — Community Savings & Credit",
    template: "%s · Jeramoyie",
  },
  description:
    "Jeramoyie is a member-owned savings and credit platform: savings books, loans, welfare, attendance and dividends in one place.",
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
