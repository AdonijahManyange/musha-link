import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma";
import AccountStatusActions from "./AccountStatusActions";

const PAGE_SIZE = 25;
const roles = ["ALL", "STUDENT", "LANDLORD"] as const;
const accountStatuses = ["ALL", "ACTIVE", "SUSPENDED"] as const;
type UserRoleFilter = (typeof roles)[number];
type AccountStatusFilter = (typeof accountStatuses)[number];

type UsersPageProps = {
  searchParams: Promise<{
    q?: string;
    role?: string;
    status?: string;
    page?: string;
  }>;
};

function parsePage(value: string | undefined) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function verificationLabel(status: string | undefined) {
  if (!status || status === "NOT_STARTED") return "Not started";
  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default async function AdminUsersPage({
  searchParams,
}: UsersPageProps) {
  await requireAdmin();
  const params = await searchParams;
  const query = params.q?.trim().slice(0, 100) ?? "";
  const roleFilter = roles.includes(params.role as UserRoleFilter)
    ? (params.role as UserRoleFilter)
    : "ALL";
  const statusFilter = accountStatuses.includes(
    params.status as AccountStatusFilter
  )
    ? (params.status as AccountStatusFilter)
    : "ALL";
  const requestedPage = parsePage(params.page);

  const where: Prisma.UserWhereInput = {
    role:
      roleFilter === "ALL"
        ? { in: ["STUDENT", "LANDLORD"] }
        : roleFilter,
    ...(statusFilter !== "ALL" ? { accountStatus: statusFilter } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [totalUsers, students, landlords] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.count({
      where: {
        ...where,
        role: "STUDENT",
      },
    }),
    prisma.user.count({
      where: {
        ...where,
        role: "LANDLORD",
      },
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(totalUsers / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const users = await prisma.user.findMany({
    where,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      accountStatus: true,
      suspendedAt: true,
      suspensionReason: true,
      createdAt: true,
      accountStatusEvents: {
        orderBy: { createdAt: "desc" },
        take: 3,
        select: {
          id: true,
          action: true,
          reason: true,
          createdAt: true,
          admin: { select: { name: true, email: true } },
        },
      },
      studentProfile: {
        select: {
          university: {
            select: {
              name: true,
            },
          },
        },
      },
      studentVerification: {
        select: {
          status: true,
        },
      },
      verification: {
        select: {
          status: true,
        },
      },
      _count: {
        select: {
          listings: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const pageHref = (nextPage: number) => {
    const nextParams = new URLSearchParams();
    if (query) nextParams.set("q", query);
    if (roleFilter !== "ALL") nextParams.set("role", roleFilter);
    if (statusFilter !== "ALL") nextParams.set("status", statusFilter);
    nextParams.set("page", String(nextPage));
    return `/dashboard/admin/users?${nextParams.toString()}`;
  };

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10 text-slate-900">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/dashboard/admin"
          className="text-sm font-medium text-slate-600 hover:text-brand-blue"
        >
          ← Admin dashboard
        </Link>

        <header className="mt-6">
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-blue">
            Admin Dashboard
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            User accounts
          </h1>
          <p className="mt-2 text-slate-600">
            Search student and landlord accounts, review their verification
            progress, and see landlord listing totals.
          </p>
        </header>

        <section
          aria-label="Account totals"
          className="mt-7 grid gap-4 sm:grid-cols-2"
        >
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Students</p>
            <p className="mt-1 text-2xl font-bold">{students}</p>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Landlords</p>
            <p className="mt-1 text-2xl font-bold">{landlords}</p>
          </article>
        </section>

        <form
          action="/dashboard/admin/users"
          method="get"
          className="mt-7 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row"
        >
          <label className="sr-only" htmlFor="user-search">
            Search users by name or email
          </label>
          <input
            id="user-search"
            type="search"
            name="q"
            defaultValue={query}
            maxLength={100}
            placeholder="Search by name or email"
            className="min-h-11 flex-1 rounded-xl border border-slate-300 px-4 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
          />
          <label className="sr-only" htmlFor="user-role">
            Filter by account type
          </label>
          <select
            id="user-role"
            name="role"
            defaultValue={roleFilter}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
          >
            <option value="ALL">All account types</option>
            <option value="STUDENT">Students</option>
            <option value="LANDLORD">Landlords</option>
          </select>
          <label className="sr-only" htmlFor="user-status">
            Filter by account status
          </label>
          <select
            id="user-status"
            name="status"
            defaultValue={statusFilter}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
          >
            <option value="ALL">All account statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-brand-blue px-5 text-sm font-semibold text-white transition hover:bg-brand-blue-dark"
          >
            Search
          </button>
        </form>

        <section
          aria-label="User accounts"
          className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <h2 className="font-semibold">Accounts</h2>
            <p className="text-sm text-slate-500">
              {totalUsers === 1 ? "1 account" : `${totalUsers} accounts`}
              {totalUsers > 0 &&
                ` · Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(
                  page * PAGE_SIZE,
                  totalUsers
                )}`}
            </p>
          </div>

          {users.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-slate-500">
              No student or landlord accounts match this search.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {users.map((user) => {
                const verification =
                  user.role === "LANDLORD"
                    ? user.verification?.status
                    : user.studentVerification?.status;
                const context =
                  user.role === "STUDENT"
                    ? user.studentProfile?.university?.name ??
                      "University not selected"
                    : `${user._count.listings} ${
                        user._count.listings === 1 ? "listing" : "listings"
                      }`;

                return (
                  <article
                    key={user.id}
                    className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-semibold">
                          {user.name?.trim() || "Name not provided"}
                        </h3>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            user.accountStatus === "SUSPENDED"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {user.accountStatus === "SUSPENDED"
                            ? "Suspended"
                            : "Active"}
                        </span>
                      </div>
                      <p className="truncate text-sm text-slate-600">
                        {user.email}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{context}</p>
                      {user.suspendedAt && (
                        <p className="mt-2 max-w-2xl text-xs text-rose-800">
                          Suspended{" "}
                          {user.suspendedAt.toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            timeZone: "Africa/Harare",
                          })}
                          : {user.suspensionReason}
                        </p>
                      )}
                      {user.accountStatusEvents.length > 0 && (
                        <details className="mt-2 text-xs text-slate-600">
                          <summary className="w-fit cursor-pointer font-medium hover:text-brand-blue">
                            Recent account history
                          </summary>
                          <ul className="mt-2 space-y-1.5">
                            {user.accountStatusEvents.map((event) => (
                              <li key={event.id}>
                                {event.action === "SUSPEND"
                                  ? "Suspended"
                                  : "Reactivated"}{" "}
                                {event.createdAt.toLocaleDateString("en-GB", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                  timeZone: "Africa/Harare",
                                })}{" "}
                                by {event.admin.name || event.admin.email}:{" "}
                                {event.reason}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col gap-3 lg:items-end">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-800">
                          {user.role === "STUDENT" ? "Student" : "Landlord"}
                        </span>
                        <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
                          {verificationLabel(verification)}
                        </span>
                        <time
                          dateTime={user.createdAt.toISOString()}
                          className="text-slate-500"
                        >
                          Joined{" "}
                          {user.createdAt.toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            timeZone: "Africa/Harare",
                          })}
                        </time>
                      </div>
                      <AccountStatusActions
                        userId={user.id}
                        accountStatus={user.accountStatus}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {pageCount > 1 && (
            <nav
              aria-label="User list pages"
              className="flex items-center justify-between border-t border-slate-200 px-5 py-4 text-sm"
            >
              {page > 1 ? (
                <Link
                  href={pageHref(page - 1)}
                  className="font-semibold text-brand-blue hover:underline"
                >
                  ← Previous
                </Link>
              ) : (
                <span className="text-slate-400">← Previous</span>
              )}
              <span className="text-slate-600">
                Page {page} of {pageCount}
              </span>
              {page < pageCount ? (
                <Link
                  href={pageHref(page + 1)}
                  className="font-semibold text-brand-blue hover:underline"
                >
                  Next →
                </Link>
              ) : (
                <span className="text-slate-400">Next →</span>
              )}
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}
