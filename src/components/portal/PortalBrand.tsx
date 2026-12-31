import Link from "next/link";

interface PortalBrandProps {
  tone?: "light" | "dark";
  href?: string;
  showPortalTag?: boolean;
  className?: string;
}

export default function PortalBrand({
  tone = "dark",
  href = "/portal",
  showPortalTag = false,
  className = "",
}: PortalBrandProps) {
  const isLight = tone === "light";
  const primary = isLight ? "#f4f6f4" : "#14544c";
  const accent = isLight ? "#9bb8ab" : "#87a99d";
  const wordColor = isLight ? "text-white" : "text-[#13231e]";
  const subColor = isLight ? "text-white/55" : "text-[#74827c]";

  return (
    <Link
      href={href}
      aria-label="Sydney Care Services client portal"
      className={`inline-flex items-center gap-2.5 select-none ${className}`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          isLight
            ? "bg-white/10"
            : "border border-[#dbe4df] bg-[#f1f6f4]"
        }`}
      >
        <svg viewBox="0 0 44 48" className="h-[22px] w-[20px]" fill="none">
          <circle cx="15" cy="11" r="4.5" fill={primary} />
          <path
            d="M5 17C8 24 14 27 22 25C25 24 28 21 30 18C27 25 20 29 13 28C8 27 5 22 5 17Z"
            fill={primary}
          />
          <path
            d="M32 14C26 21 20 31 18 44H24C25 33 29 23 35 16L32 14Z"
            fill={accent}
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`flex items-center gap-2 text-[18px] font-semibold tracking-[-0.02em] ${wordColor}`}>
          Sydney Care
          {showPortalTag && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.04em] ${
                isLight
                  ? "bg-white/10 text-white/75"
                  : "bg-[#eaf2ef] text-[#14544c]"
              }`}
            >
              Portal
            </span>
          )}
        </span>
        <span
          className={`mt-1 text-[9px] font-semibold tracking-[0.12em] uppercase ${subColor}`}
        >
          Client portal
        </span>
      </span>
    </Link>
  );
}
