import type { Metadata, Viewport } from "next";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#123f3b",
};

export const metadata: Metadata = {
  title: "Client & Family Portal | Sydney Care Services",
  description:
    "A secure portal for Sydney Care Services clients and families to view visits, request changes and update contact details.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
