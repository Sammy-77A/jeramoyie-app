import type { Metadata } from "next";
import { Open_Sans } from "next/font/google";
import { readTheme } from "@/lib/theme-server";
import "./globals.css";

const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-open-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Jeramoyie — Savings, Loans & Welfare",
    template: "%s · Jeramoyie",
  },
  description:
    "Jeramoyie keeps the books for a member-owned savings group and a community lending book: savings, shares, welfare, loans and dividends.",
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
};

/**
 * Runs in <head> before anything is painted: a dark-theme visitor never sees a
 * white flash. It also keeps "system" live when the device flips at sunset.
 */
const THEME_BOOTSTRAP = `(function(){try{
var m=document.cookie.match(/(?:^|; )jm_theme=(system|light|dark)/);
var mode=m?m[1]:"system";
var q=window.matchMedia("(prefers-color-scheme: dark)");
var paint=function(){document.documentElement.dataset.theme=(mode==="dark"||(mode==="system"&&q.matches))?"dark":"light";};
paint();
q.addEventListener("change",function(){if(mode==="system")paint();});
}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = await readTheme();

  return (
    <html
      lang="en"
      className={openSans.variable}
      data-theme={theme === "dark" ? "dark" : undefined}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
