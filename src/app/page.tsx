export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">
        Jeramoyie
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
        Savings, loans and welfare for our community.
      </h1>
      <p className="mt-4 max-w-xl text-lg text-gray-600">
        The remastered platform is being built here. Member portal, admin console and the
        community credit book all live in this application.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <a
          href="/login"
          className="rounded-lg bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          Member sign in
        </a>
        <a
          href="/register"
          className="rounded-lg border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-800 transition hover:border-brand-500 hover:text-brand-700"
        >
          Join Jeramoyie
        </a>
      </div>
    </main>
  );
}
