import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import PortalDashboard from "@/components/portal/PortalDashboard";
import type { PortalUser } from "@/lib/portal";

function apiBaseUrl() {
  return (process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8080").replace(
    /\/+$/,
    "",
  );
}

function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#f4f5f2]">
      <div className="md:hidden">
        <div
          className="bg-[#123f3b] px-5 pb-5"
          style={{ paddingTop: "max(0.9rem, env(safe-area-inset-top))" }}
        >
          <div className="mx-auto max-w-[560px]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 animate-pulse rounded-lg bg-white/10" />
                <div className="space-y-1.5">
                  <div className="h-4 w-24 animate-pulse rounded bg-white/15" />
                  <div className="h-2 w-16 animate-pulse rounded bg-white/10" />
                </div>
              </div>
              <div className="h-9 w-20 animate-pulse rounded-lg bg-white/10" />
            </div>
            <div className="mt-5 space-y-2">
              <div className="h-2.5 w-20 animate-pulse rounded bg-white/15" />
              <div className="h-7 w-48 animate-pulse rounded-lg bg-white/15" />
              <div className="h-3 w-64 animate-pulse rounded bg-white/10" />
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-[560px] space-y-4 px-4 pt-4">
          <div className="h-[210px] animate-pulse rounded-2xl border border-[#e1e5e1] bg-white" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-[52px] animate-pulse rounded-xl bg-[#e7ebe7]" />
            <div className="h-[52px] animate-pulse rounded-xl bg-white" />
          </div>
          <div className="h-[120px] animate-pulse rounded-xl border border-[#e1e5e1] bg-white/80" />
        </div>
      </div>

      <div className="hidden md:block">
        <div className="h-16 border-b border-[#e1e5e1] bg-white" />
        <div className="mx-auto max-w-[1200px] px-6 py-8 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-2.5">
              <div className="h-3 w-24 animate-pulse rounded bg-[#e4e8e4]" />
              <div className="h-8 w-64 animate-pulse rounded-lg bg-[#e7eae7]" />
              <div className="h-4 w-80 animate-pulse rounded bg-[#edf0ed]" />
            </div>
            <div className="h-11 w-40 animate-pulse rounded-lg bg-[#dfe7e3]" />
          </div>
          <div className="mt-6 grid grid-cols-3 divide-x divide-[#eef0ee] overflow-hidden rounded-xl border border-[#e1e5e1] bg-white">
            {[0, 1, 2].map((item) => (
              <div key={item} className="space-y-2.5 px-5 py-4">
                <div className="h-3 w-24 animate-pulse rounded bg-[#e8ece8]" />
                <div className="h-7 w-12 animate-pulse rounded bg-[#e3e7e3]" />
                <div className="h-3 w-32 animate-pulse rounded bg-[#eef0ee]" />
              </div>
            ))}
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
            <div className="space-y-4">
              <div className="h-5 w-36 animate-pulse rounded bg-[#e4e8e4]" />
              <div className="h-40 animate-pulse rounded-xl border border-[#e8ebe8] bg-white" />
              <div className="h-40 animate-pulse rounded-xl border border-[#e8ebe8] bg-white" />
            </div>
            <div className="space-y-5">
              <div className="h-[300px] animate-pulse rounded-xl border border-[#e8ebe8] bg-white" />
              <div className="h-[130px] animate-pulse rounded-xl border border-[#e8ebe8] bg-white" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

async function PortalGate() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");

  if (!cookieHeader) redirect("/portal/login");

  const response = await fetch(`${apiBaseUrl()}/api/v1/portal/auth/me`, {
    headers: { Accept: "application/json", Cookie: cookieHeader },
    cache: "no-store",
  }).catch(() => null);

  if (!response || !response.ok) redirect("/portal/login");

  const data = (await response.json().catch(() => null)) as {
    user?: {
      id: string;
      client_id: string | null;
      first_name: string;
      last_name: string;
      name: string;
      email: string;
      phone: string;
      suburb: string;
      email_verified: boolean;
      client_linked: boolean;
    };
  } | null;

  if (!data?.user) redirect("/portal/login");

  const user: PortalUser = {
    id: data.user.id,
    clientId: data.user.client_id,
    firstName: data.user.first_name,
    lastName: data.user.last_name,
    name: data.user.name,
    email: data.user.email,
    phone: data.user.phone,
    suburb: data.user.suburb,
    emailVerified: data.user.email_verified,
    clientLinked: data.user.client_linked,
  };

  return <PortalDashboard initialUser={user} />;
}

export default function PortalPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <PortalGate />
    </Suspense>
  );
}
