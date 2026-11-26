import Link from "next/link";
import { requireCustomer } from "@/lib/auth";
import { customerSignOut } from "./actions";

export default async function CommunityPortalLayout({ children }: { children: React.ReactNode }) {
  const customer = await requireCustomer();

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Link href="/community" className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-brand-700">Jeramoyie</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-400">
              Community
            </span>
          </Link>
          <nav className="ml-auto flex items-center gap-1">
            <Link href="/community" className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-brand-50 hover:text-brand-700">
              Overview
            </Link>
            <Link href="/community/statement" className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-brand-50 hover:text-brand-700">
              Statement
            </Link>
          </nav>
          <div className="ml-2 flex items-center gap-3">
            <span className="hidden text-sm text-gray-600 sm:inline">{customer.fullName.split(" ")[0]}</span>
            <form action={customerSignOut}>
              <button className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
