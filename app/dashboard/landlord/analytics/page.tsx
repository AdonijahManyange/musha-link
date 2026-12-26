import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BarChart3, Eye, LockKeyhole, MessageCircle, TrendingUp, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import RefreshAnalytics from "./RefreshAnalytics";

const eventLabels = [
  { type: "IMPRESSION", label: "Impressions", icon: Eye },
  { type: "VIEW", label: "Listing views", icon: Users },
  { type: "ENQUIRY", label: "Enquiries", icon: MessageCircle },
  { type: "VIEWING_REQUEST", label: "Viewing requests", icon: BarChart3 },
] as const;

export default async function LandlordAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  const { preview } = await searchParams;
  const showProPreview = preview === "pro";
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");
  if (user.role !== "LANDLORD") redirect("/dashboard");

  const listings = await prisma.listing.findMany({
    where: { landlordId: user.id },
    select: { id: true, title: true, city: true, status: true, publishedAt: true },
    orderBy: { createdAt: "desc" },
  });

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const listingIds = listings.map((listing) => listing.id);
  const [events, conversations, viewingRequests] = listingIds.length
    ? await Promise.all([
        prisma.listingAnalyticsEvent.findMany({
          where: {
            listingId: { in: listingIds },
            createdAt: { gte: thirtyDaysAgo },
            NOT: { type: "VIEW", visitorKey: { startsWith: "page-view:" } },
          },
          select: { listingId: true, type: true, visitorKey: true, createdAt: true },
        }),
        prisma.conversation.findMany({
          where: { listingId: { in: listingIds }, createdAt: { gte: thirtyDaysAgo } },
          select: { listingId: true, studentId: true },
        }),
        prisma.viewingRequest.findMany({
          where: { listingId: { in: listingIds }, createdAt: { gte: thirtyDaysAgo } },
          select: { listingId: true, studentId: true },
        }),
      ])
    : [[], [], []];

  const allListingViews = showProPreview && listingIds.length
    ? await prisma.listingAnalyticsEvent.findMany({
        where: { listingId: { in: listingIds }, type: "VIEW", visitorKey: { not: null } },
        select: { listingId: true, visitorKey: true, createdAt: true },
      })
    : [];
  const publishedListingViews = allListingViews.filter((event) => {
    const publishedAt = listings.find((listing) => listing.id === event.listingId)?.publishedAt;
    return publishedAt && event.createdAt >= publishedAt;
  });
  const viewedAccountIds = [...new Set(publishedListingViews.map((event) => event.visitorKey as string))];
  const demographicProfiles = showProPreview && viewedAccountIds.length
    ? await prisma.studentProfile.findMany({
        where: {
          userId: { in: viewedAccountIds },
          demographicsAnalyticsConsent: true,
        },
        select: { userId: true, country: true, ageRangeForAnalytics: true, genderForAnalytics: true },
      })
    : [];

  type Metric = (typeof eventLabels)[number]["type"];
  const visitorsByListing = new Map<string, Record<Metric, Set<string>>>();
  for (const listing of listings) {
    visitorsByListing.set(listing.id, {
      IMPRESSION: new Set(),
      VIEW: new Set(),
      ENQUIRY: new Set(),
      VIEWING_REQUEST: new Set(),
    });
  }
  for (const event of events) {
    if (!event.visitorKey) continue;
    visitorsByListing.get(event.listingId)?.[event.type].add(event.visitorKey);
  }
  // These source records also include activity created before analytics tracking
  // was enabled, so use them to fill in enquiries and viewing requests.
  for (const conversation of conversations) {
    visitorsByListing.get(conversation.listingId)?.ENQUIRY.add(conversation.studentId);
  }
  for (const request of viewingRequests) {
    visitorsByListing.get(request.listingId)?.VIEWING_REQUEST.add(request.studentId);
  }

  const counts = new Map<string, Record<Metric, number>>();
  for (const [listingId, visitors] of visitorsByListing) {
    counts.set(listingId, {
      IMPRESSION: visitors.IMPRESSION.size,
      VIEW: visitors.VIEW.size,
      ENQUIRY: visitors.ENQUIRY.size,
      VIEWING_REQUEST: visitors.VIEWING_REQUEST.size,
    });
  }
  const totals = Object.fromEntries(eventLabels.map(({ type }) => [
    type,
    [...visitorsByListing.values()].reduce((sum, visitors) => sum + visitors[type].size, 0),
  ])) as Record<Metric, number>;
  const dailyViews = Array.from({ length: 30 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (29 - index));
    const dayKey = date.toISOString().slice(0, 10);
    return {
      label: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      views: events.filter((event) => event.type === "VIEW" && event.createdAt.toISOString().slice(0, 10) === dayKey).length,
    };
  });
  const maxDailyViews = Math.max(1, ...dailyViews.map((day) => day.views));
  const ageLabels: Record<string, string> = {
    AGE_13_17: "13–17 years", AGE_18_24: "18–24 years", AGE_25_34: "25–34 years",
    AGE_35_44: "35–44 years", AGE_45_54: "45–54 years", AGE_55_64: "55–64 years", AGE_65_PLUS: "65+ years",
  };
  const genderLabels: Record<string, string> = { WOMAN: "Female", MAN: "Male", NON_BINARY: "Non-binary", ANOTHER_IDENTITY: "User specified" };
  const demographicsByUser = new Map(demographicProfiles.map((profile) => [profile.userId, profile]));
  type DemographicValue = { views: number; viewerIds: Set<string>; label: string };
  const countryCounts = new Map<string, DemographicValue>();
  const ageCounts = new Map<string, DemographicValue>();
  const genderCounts = new Map<string, DemographicValue>();
  const addDemographicView = (source: Map<string, DemographicValue>, key: string, label: string, userId: string) => {
    const entry = source.get(key) ?? { views: 0, viewerIds: new Set<string>(), label };
    entry.views += 1;
    entry.viewerIds.add(userId);
    source.set(key, entry);
  };
  for (const event of publishedListingViews) {
    const userId = event.visitorKey as string;
    const profile = demographicsByUser.get(userId);
    if (!profile) continue;
    const country = profile.country?.trim();
    if (country) addDemographicView(countryCounts, country.toLocaleLowerCase(), country, userId);
    if (profile.ageRangeForAnalytics) addDemographicView(ageCounts, profile.ageRangeForAnalytics, ageLabels[profile.ageRangeForAnalytics], userId);
    if (profile.genderForAnalytics && profile.genderForAnalytics !== "PREFER_NOT_TO_SAY") {
      addDemographicView(genderCounts, profile.genderForAnalytics, genderLabels[profile.genderForAnalytics], userId);
    }
  }
  const demographicRows = (source: Map<string, DemographicValue>) => {
    const total = [...source.values()].reduce((sum, value) => sum + value.views, 0);
    const respondents = new Set([...source.values()].flatMap((value) => [...value.viewerIds])).size;
    return {
      respondents,
      rows: [...source.entries()]
        .filter(([, value]) => value.viewerIds.size >= 5)
        .sort((a, b) => b[1].views - a[1].views)
        .map(([, value]) => ({ label: value.label, percentage: total ? (value.views / total) * 100 : 0 })),
    };
  };
  const countries = demographicRows(countryCounts);
  countries.rows = countries.rows.slice(0, 5);
  const ages = demographicRows(ageCounts);
  const genders = demographicRows(genderCounts);
  const comparisonRows = listings
    .map((listing) => {
      const listingCounts = counts.get(listing.id);
      const views = listingCounts?.VIEW ?? 0;
      const enquiries = listingCounts?.ENQUIRY ?? 0;
      return {
        title: listing.title,
        views,
        enquiries,
        enquiryRate: views ? Math.round((enquiries / views) * 100) : 0,
      };
    })
    .sort((a, b) => b.views - a.views);

  return (
    <main className="min-h-screen bg-background px-6 py-12">
      <div className="mx-auto max-w-6xl">
        <Link href="/dashboard/landlord" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-blue hover:underline">
          <ArrowLeft size={16} /> Back to dashboard
        </Link>
        <header className="mt-6">
          <p className="text-sm font-medium text-brand-blue dark:text-blue-400">Landlord Dashboard</p>
          <h1 className="mt-2 text-3xl font-bold text-text-primary">Listing performance</h1>
          <p className="mt-2 text-text-secondary">Activity on your listings over the last 30 days.</p>
          <RefreshAnalytics />
        </header>

        <section aria-label="Activity totals" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {eventLabels.map(({ type, label, icon: Icon }) => (
            <article key={type} className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="text-sm">{label}</span>
                <Icon size={19} />
              </div>
              <p className="mt-3 text-3xl font-bold text-text-primary">{totals[type]}</p>
            </article>
          ))}
        </section>

        <section className="mt-10" aria-labelledby="advanced-analytics-heading">
          <div className="mb-4">
            <h2 id="advanced-analytics-heading" className="text-xl font-bold text-text-primary">Advanced analytics</h2>
            <p className="mt-1 text-sm text-text-secondary">See what Pro analytics will add to your listing insights.</p>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
            <div aria-hidden={!showProPreview} className={`p-5 ${showProPreview ? "" : "pointer-events-none select-none blur-[5px]"}`}>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-border bg-surface-secondary p-5">
                  <div className="flex items-center gap-2 font-semibold text-text-primary"><TrendingUp size={18} /> Views over time</div>
                  <div className="mt-6 flex h-24 items-end gap-2" aria-hidden="true">
                    {dailyViews.map((day, index) => (
                      <div key={index} title={`${day.label}: ${day.views} views`} className="flex-1 rounded-t bg-brand-blue/70" style={{ height: `${Math.max(4, (day.views / maxDailyViews) * 100)}%` }} />
                    ))}
                  </div>
                  <div className="mt-3 flex justify-between text-xs text-text-secondary"><span>{dailyViews[0]?.label}</span><span>{dailyViews[9]?.label}</span><span>{dailyViews[19]?.label}</span><span>{dailyViews[29]?.label}</span></div>
                </div>
                <div className="rounded-xl border border-border bg-surface-secondary p-5">
                  <div className="font-semibold text-text-primary">Listing conversion</div>
                  <div className="mt-5 space-y-4">
                    <div>
                      <div className="flex justify-between text-sm"><span>Views → enquiries</span><span>{totals.VIEW ? Math.round((totals.ENQUIRY / totals.VIEW) * 100) : 0}%</span></div>
                      <div className="mt-2 h-2 rounded-full bg-border"><div className="h-2 rounded-full bg-brand-blue" style={{ width: `${Math.min(100, totals.VIEW ? (totals.ENQUIRY / totals.VIEW) * 100 : 0)}%` }} /></div>
                    </div>
                    <div>
                      <div className="flex justify-between text-sm"><span>Enquiries → viewings</span><span>{totals.ENQUIRY ? Math.round((totals.VIEWING_REQUEST / totals.ENQUIRY) * 100) : 0}%</span></div>
                      <div className="mt-2 h-2 rounded-full bg-border"><div className="h-2 rounded-full bg-brand-blue" style={{ width: `${Math.min(100, totals.ENQUIRY ? (totals.VIEWING_REQUEST / totals.ENQUIRY) * 100 : 0)}%` }} /></div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-4 rounded-xl border border-border bg-surface-secondary p-5">
                <div className="font-semibold text-text-primary">Demographics</div>
                <div className="mt-3 grid gap-3 lg:grid-cols-3">
                  {[
                    { title: "Top geographies", data: countries },
                    { title: "Age", data: ages },
                    { title: "Gender", data: genders },
                  ].map((group) => (
                    <section key={group.title} className="min-h-64 rounded-xl border border-border p-4">
                      <h3 className="font-semibold text-text-primary">{group.title}</h3>
                      <p className="mt-1 text-xs text-text-secondary">Views · Since published</p>
                      {group.data.respondents >= 10 && group.data.rows.length ? (
                        <div className="mt-5 space-y-3">
                          {group.data.rows.map((row) => (
                            <div key={row.label}>
                              <div className="flex justify-between gap-3 text-sm"><span className="truncate text-text-primary">{row.label}</span><span className="text-text-primary">{row.percentage.toFixed(1)}%</span></div>
                              <div className="mt-2 h-1 rounded-full bg-border"><div className="h-1 rounded-full bg-brand-blue" style={{ width: `${Math.min(100, row.percentage)}%` }} /></div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-4 text-sm text-text-secondary">{group.data.respondents >= 10 ? "Not enough viewers in any one group yet." : `${group.data.respondents}/10 viewers so far.`}</p>
                      )}
                    </section>
                  ))}
                </div>
                <p className="mt-3 text-xs text-text-secondary">Only opted-in student accounts are included. Each breakdown needs 10 responses; groups with fewer than 5 viewers are hidden.</p>
              </div>
              <div className="mt-4 rounded-xl border border-border bg-surface-secondary p-5">
                <div className="font-semibold text-text-primary">Compare listing performance</div>
                <div className="mt-4 grid grid-cols-3 gap-4 border-b border-border pb-2 text-xs font-semibold uppercase text-text-secondary"><span>Listing</span><span>Views</span><span>Enquiry rate</span></div>
                {comparisonRows.slice(0, 3).map((row) => (
                  <div key={row.title} className="mt-3 grid grid-cols-3 gap-4 text-sm text-text-primary"><span className="truncate">{row.title}</span><span>{row.views}</span><span>{row.enquiryRate}%</span></div>
                ))}
              </div>
            </div>
            {showProPreview ? (
              <div className="flex items-center justify-between gap-4 border-t border-border bg-blue-50 px-5 py-3 text-sm dark:bg-blue-950/40">
                <p className="font-medium text-blue-900 dark:text-blue-200">Pro preview · Your plan and billing haven’t changed.</p>
                <Link href="/dashboard/landlord/analytics" className="shrink-0 font-semibold text-brand-blue hover:underline dark:text-blue-300">Return to free view</Link>
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-background/65 p-6 text-center backdrop-blur-[1px]">
                <div className="max-w-md rounded-2xl border border-border bg-surface/95 p-6 shadow-lg">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-brand-blue dark:bg-blue-950/60 dark:text-blue-300"><LockKeyhole size={20} /></div>
                  <h3 className="mt-3 text-lg font-bold text-text-primary">Unlock detailed performance insights</h3>
                  <p className="mt-2 text-sm leading-6 text-text-secondary">Pro will include view trends, conversion rates, listing comparisons, and group-level audience insights.</p>
                  <Link href="/dashboard/landlord/analytics?preview=pro" className="mt-4 inline-flex rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-blue-dark">Preview Pro analytics</Link>
                  <p className="mt-2 text-xs text-text-muted">Pro plans are coming soon.</p>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="mt-10 overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-semibold text-text-primary">By listing</h2>
          </div>
          {listings.length ? (
            <div className="divide-y divide-border">
              {listings.map((listing) => {
                const listingCounts = counts.get(listing.id);
                return (
                  <article key={listing.id} className="grid gap-3 px-5 py-5 md:grid-cols-[minmax(0,1fr)_repeat(4,minmax(90px,auto))] md:items-center">
                    <div>
                      <h3 className="font-semibold text-text-primary">{listing.title}</h3>
                      <p className="mt-1 text-sm text-text-secondary">{listing.city} · {listing.status.toLowerCase()}</p>
                    </div>
                    {eventLabels.map(({ type, label }) => (
                      <div key={type} className="flex justify-between gap-3 text-sm md:block">
                        <span className="text-text-secondary md:hidden">{label}</span>
                        <span className="font-semibold text-text-primary">{listingCounts?.[type] ?? 0}</span>
                      </div>
                    ))}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-text-secondary">You haven’t created any listings yet.</p>
          )}
        </section>
        <p className="mt-4 text-xs leading-5 text-text-secondary">Each visitor is counted once per listing and activity type. Your own visits are excluded. Enquiries and viewing requests include existing records from the last 30 days.</p>
      </div>
    </main>
  );
}
