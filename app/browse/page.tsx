import { Suspense } from "react";
import Link from "next/link";
import BrowseContent from "./BrowseContent";
import { getCurrentUser } from "@/lib/auth";

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(await searchParams)) {
      if (typeof value === "string") {
        params.set(key, value);
      } else if (Array.isArray(value)) {
        for (const item of value) params.append(key, item);
      }
    }
    const callbackUrl = `/browse${params.size ? `?${params.toString()}` : ""}`;
    const encodedCallbackUrl = encodeURIComponent(callbackUrl);

    return (
      <main className="flex min-h-[70vh] flex-1 items-center justify-center bg-background px-6 py-16 text-text-primary">
        <section
          aria-labelledby="browse-sign-in-title"
          className="w-full max-w-xl rounded-3xl border border-border bg-surface p-8 text-center shadow-sm sm:p-12"
        >
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-blue dark:text-blue-400">
            Browse accommodation
          </p>
          <h1
            id="browse-sign-in-title"
            className="mt-3 text-3xl font-bold tracking-tight"
          >
            Sign in or sign up to browse listings
          </h1>
          <p className="mt-4 leading-7 text-text-secondary">
            Log in to your account or create one to see available accommodation.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href={`/auth/login?callbackUrl=${encodedCallbackUrl}`}
              className="rounded-xl bg-brand-blue px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-blue-dark"
            >
              Log in
            </Link>
            <Link
              href={`/auth/signup?callbackUrl=${encodedCallbackUrl}`}
              className="rounded-xl border border-border px-6 py-3 text-sm font-semibold text-text-primary transition hover:bg-surface-secondary"
            >
              Sign up
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-6 py-16">
          <div className="h-[450px] animate-pulse rounded-2xl bg-slate-200" />
        </main>
      }
    >
      <BrowseContent />
    </Suspense>
  );
}
