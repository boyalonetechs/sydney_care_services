import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Operations Hub | Sydney Care Services",
  description:
    "Internal care operations dashboard for Sydney Care Services.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
