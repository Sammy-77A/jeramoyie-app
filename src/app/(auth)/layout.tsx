import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { readTheme } from "@/lib/theme-server";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const theme = await readTheme();

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex justify-end px-4 py-4 sm:px-6">
        <ThemeToggle mode={theme} />
      </div>
      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[430px]">
          <Link href="/" className="mb-8 flex items-center justify-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center bg-accent-600 text-lg font-semibold text-white">
              J
            </span>
            <span className="leading-tight">
              <span className="block text-lg font-semibold tracking-tight text-ink">Jeramoyie</span>
              <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-muted">
                Savings &amp; Credit
              </span>
            </span>
          </Link>

          <div className="jm-block relative overflow-hidden">
            <span className="absolute inset-x-0 top-0 h-[3px] bg-accent-600" />
            <div className="px-8 py-9 sm:px-10">{children}</div>
          </div>

          <p className="mt-6 text-center text-[0.65rem] uppercase tracking-[0.18em] text-muted">
            Member-owned · Every shilling accounted for
          </p>
        </div>
      </div>

      <footer className="border-t border-line bg-foot">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-3 px-4 py-4 text-[0.62rem] uppercase tracking-[0.16em] text-white/60 sm:px-6">
          <span>© {new Date().getFullYear()} Jeramoyie</span>
          <span className="ml-auto">
            <Link href="/" className="hover:text-white">Home</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
