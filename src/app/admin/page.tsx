import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AdminShell from "@/components/admin/AdminShell";
import type { AuthUser } from "@/lib/api";

function apiBaseUrl() {
  return (process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8080").replace(
    /\/+$/,
    "",
  );
}

async function AdminGate() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");

  if (!cookieHeader) redirect("/admin/login");

  const response = await fetch(`${apiBaseUrl()}/api/v1/auth/me`, {
    headers: { Accept: "application/json", Cookie: cookieHeader },
    cache: "no-store",
  }).catch(() => null);

  if (!response || !response.ok) redirect("/admin/login");

  const data = (await response.json().catch(() => null)) as {
    user?: {
      id: string;
      name: string;
      email: string;
      role: string;
      role_label: string;
      avatar_url: string | null;
    };
  } | null;

  if (!data?.user) redirect("/admin/login");

  const user: AuthUser = {
    id: data.user.id,
    name: data.user.name,
    email: data.user.email,
    role: data.user.role,
    roleLabel: data.user.role_label,
    avatarUrl: data.user.avatar_url ?? null,
  };

  return <AdminShell initialUser={user} />;
}

function AdminGateLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-admin-bg px-4">
      <div className="flex flex-col items-center gap-3 rounded-[12px] border border-admin-border bg-white px-8 py-7 text-center shadow-[0_12px_32px_rgba(16,24,40,0.06)]">
        <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-admin-elevated border-t-brand-dark" />
        <p className="text-[13px] font-semibold text-admin-ink">
          Checking your session
        </p>
        <p className="text-[11.5px] text-admin-muted">
          Preparing the operations hub...
        </p>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminGateLoading />}>
      <AdminGate />
    </Suspense>
  );
}
