import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import TeamDashboard from "@/components/team/TeamDashboard";
import type { TeamUser } from "@/lib/team";

export const metadata: Metadata = {
  title: "Team dashboard | Sydney Care Services",
  description: "Review and respond to visits assigned to you.",
  robots: { index: false, follow: false },
};

function apiBaseUrl() {
  return (process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8080").replace(
    /\/+$/,
    "",
  );
}

function DashboardFallback() {
  return (
    <div className="min-h-screen bg-[#f4f5f2]">
      <div className="h-16 border-b border-[#e1e5e1] bg-white" />
      <div className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-2.5">
          <div className="h-3 w-24 animate-pulse rounded bg-[#e4e8e4]" />
          <div className="h-8 w-64 animate-pulse rounded-lg bg-[#e7eae7]" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-[#edf0ed]" />
        </div>
        <div className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[#e1e5e1] bg-[#eef0ee]">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-[108px] animate-pulse bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}

async function TeamGate() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");

  if (!cookieHeader) redirect("/team/login");

  const response = await fetch(`${apiBaseUrl()}/api/v1/team/auth/me`, {
    headers: { Accept: "application/json", Cookie: cookieHeader },
    cache: "no-store",
  }).catch(() => null);

  if (!response || !response.ok) redirect("/team/login");

  const data = (await response.json().catch(() => null)) as {
    user?: {
      id: string;
      name: string;
      role: string;
      email: string | null;
      first_name: string;
      avatar_url: string | null;
    };
  } | null;

  if (!data?.user) redirect("/team/login");

  const user: TeamUser = {
    id: data.user.id,
    name: data.user.name,
    role: data.user.role,
    email: data.user.email,
    firstName: data.user.first_name,
    avatarUrl: data.user.avatar_url ?? null,
  };

  return <TeamDashboard initialUser={user} />;
}

export default function TeamDashboardPage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <TeamGate />
    </Suspense>
  );
}
