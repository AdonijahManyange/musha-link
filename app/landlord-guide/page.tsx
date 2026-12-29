import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import PublicSiteLayout from "@/components/layout/PublicSiteLayout";

export const metadata: Metadata = {
  title: "Landlord Setup Guide | MushaLink",
  description:
    "Watch the MushaLink guide to set up your landlord account, complete verification, and publish your accommodation listings.",
  alternates: {
    canonical: "https://mushalink.com/landlord-guide",
  },
};

const setupSteps = [
  "Create or sign in to your landlord account.",
  "Complete landlord verification so you can publish listings.",
  "Add your property details, availability, and photos.",
  "Manage student messages and viewing requests from your dashboard.",
];

export default function LandlordGuidePage() {
  return (
    <PublicSiteLayout>
      <main className="flex-1 bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white">
        <section className="bg-gradient-to-br from-[#183568] via-[#23477f] to-[#2d5791] text-white">
          <div className="mx-auto max-w-6xl px-6 py-16 md:py-20">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-blue-200">
              For Landlords
            </p>
            <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
              Your guide to getting started on MushaLink
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-blue-100">
              Follow the walkthrough to set up your account and add your
              accommodation listings.
            </p>
          </div>
        </section>

        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 md:py-16 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
          <section aria-labelledby="guide-video-heading">
            <h2 id="guide-video-heading" className="sr-only">
              Landlord setup video
            </h2>
            <div
              className="mx-auto w-full overflow-hidden rounded-2xl border border-slate-200 bg-black shadow-xl dark:border-slate-800"
              style={{ maxWidth: "280px" }}
            >
              <video
                className="block aspect-[9/16] w-full object-cover"
                controls
                playsInline
                preload="none"
                poster="/images/landlord-cta.png"
              >
                <source
                  src="/videos/landlord-guide.mp4"
                  type="video/mp4"
                />
                Your browser does not support HTML video. You can still follow
                the setup steps on this page.
              </video>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              Use the video controls to play, pause, adjust the volume, or
              switch to full screen.
            </p>
          </section>

          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold">What you’ll do</h2>
            <ol className="mt-5 space-y-4">
              {setupSteps.map((step) => (
                <li key={step} className="flex items-start gap-3">
                  <CheckCircle2
                    size={19}
                    className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span className="text-sm leading-6 text-slate-700 dark:text-slate-300">
                    {step}
                  </span>
                </li>
              ))}
            </ol>

            <div className="mt-7 border-t border-slate-200 pt-6 dark:border-slate-700">
              <Link
                href="/auth/signup"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-blue px-5 py-3 font-semibold text-white transition hover:bg-brand-blue-dark"
              >
                Get started
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link
                href="/auth/login?callbackUrl=%2Fdashboard%2Flandlord"
                className="mt-3 inline-flex w-full items-center justify-center rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Already have an account? Sign in
              </Link>
            </div>
          </aside>
        </div>
      </main>
    </PublicSiteLayout>
  );
}
