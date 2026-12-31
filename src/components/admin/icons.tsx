import type { SVGProps } from "react";

export type IconName =
  | "overview"
  | "referrals"
  | "calendar"
  | "clients"
  | "services"
  | "content"
  | "search"
  | "bell"
  | "plus"
  | "chevronRight"
  | "chevronDown"
  | "arrowRight"
  | "arrowUpRight"
  | "close"
  | "menu"
  | "phone"
  | "clock"
  | "pin"
  | "trendUp"
  | "check"
  | "spark"
  | "external"
  | "note"
  | "edit"
  | "users"
  | "heart"
  | "logout"
  | "send"
  | "mail";

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
}

export default function Icon({ name, className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {name === "overview" && (
        <>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
        </>
      )}
      {name === "referrals" && (
        <>
          <path d="M4 13.5 6.5 5h11L20 13.5v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
          <path d="M4 13.5h4.5l1.2 2h4.6l1.2-2H20" />
        </>
      )}
      {name === "calendar" && (
        <>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 9.5h17" />
          <path d="M8 3.5V6" />
          <path d="M16 3.5V6" />
          <path d="M8 13.5h2M14 13.5h2M8 17h2" />
        </>
      )}
      {name === "clients" && (
        <>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3.5 19.5c.5-3 2.6-5 5.5-5s5 2 5.5 5" />
          <path d="M16 5.5a3 3 0 0 1 0 5.8" />
          <path d="M17.5 14.7c1.7.6 2.8 2.2 3 4.8" />
        </>
      )}
      {name === "services" && (
        <>
          <path d="M12 20.2s-7.2-4.4-7.2-9.7A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 7.2 3.5c0 5.3-7.2 9.7-7.2 9.7Z" />
          <path d="M8 12.4h2.2l1.2-2.1 1.5 3.4 1.1-1.3H16" />
        </>
      )}
      {name === "content" && (
        <>
          <path d="M6 3.5h8.5L19 8v10.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" />
          <path d="M14 3.5V8h4.5" />
          <path d="M8 12.5h7M8 16.5h5" />
        </>
      )}
      {name === "search" && (
        <>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </>
      )}
      {name === "bell" && (
        <>
          <path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.5 5.2 1.5 5.2H5s1.5-1.2 1.5-5.2Z" />
          <path d="M10 18a2 2 0 0 0 4 0" />
        </>
      )}
      {name === "plus" && (
        <>
          <path d="M12 5v14M5 12h14" />
        </>
      )}
      {name === "chevronRight" && <path d="m9 5.5 6.5 6.5L9 18.5" />}
      {name === "chevronDown" && <path d="m5.5 9 6.5 6.5L18.5 9" />}
      {name === "arrowRight" && (
        <>
          <path d="M4 12h15" />
          <path d="m13.5 6.5 5.5 5.5-5.5 5.5" />
        </>
      )}
      {name === "arrowUpRight" && (
        <>
          <path d="M6.5 17.5 17.5 6.5" />
          <path d="M8 6.5h9.5V16" />
        </>
      )}
      {name === "close" && <path d="M6 6l12 12M18 6 6 18" />}
      {name === "menu" && <path d="M4 7h16M4 12h16M4 17h16" />}
      {name === "phone" && (
        <path d="M6.2 3.8h3l1.4 3.8-1.9 1.5a12.4 12.4 0 0 0 5.4 5.4l1.5-1.9 3.8 1.4v3a1.7 1.7 0 0 1-1.9 1.7C10.6 18.2 5.8 13.4 4.5 5.7a1.7 1.7 0 0 1 1.7-1.9Z" />
      )}
      {name === "clock" && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </>
      )}
      {name === "pin" && (
        <>
          <path d="M12 21s6.5-5.5 6.5-11a6.5 6.5 0 1 0-13 0C5.5 15.5 12 21 12 21Z" />
          <circle cx="12" cy="10" r="2.3" />
        </>
      )}
      {name === "trendUp" && (
        <>
          <path d="m4 16 5.5-5.5 3.5 3.5L20 7" />
          <path d="M14.5 7H20v5.5" />
        </>
      )}
      {name === "check" && <path d="m5 12.5 4.5 4.5L19 7.5" />}
      {name === "spark" && (
        <path d="M12 3.5c.6 4.4 2.1 5.9 6.5 6.5-4.4.6-5.9 2.1-6.5 6.5-.6-4.4-2.1-5.9-6.5-6.5 4.4-.6 5.9-2.1 6.5-6.5ZM18.5 15.5c.3 1.8.9 2.4 2.7 2.7-1.8.3-2.4.9-2.7 2.7-.3-1.8-.9-2.4-2.7-2.7 1.8-.3 2.4-.9 2.7-2.7Z" />
      )}
      {name === "external" && (
        <>
          <path d="M13.5 5H19v5.5" />
          <path d="M19 5 10.5 13.5" />
          <path d="M19 14v3.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 17.5v-11A1.5 1.5 0 0 1 6.5 5H10" />
        </>
      )}
      {name === "note" && (
        <>
          <path d="M5 4.5h14v15H5z" />
          <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" />
        </>
      )}
      {name === "edit" && (
        <>
          <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
          <path d="m13.5 5.5 5 5" />
        </>
      )}
      {name === "users" && (
        <>
          <circle cx="12" cy="8" r="3.4" />
          <path d="M5.5 20c.6-3.5 3-5.6 6.5-5.6s5.9 2.1 6.5 5.6" />
        </>
      )}
      {name === "heart" && (
        <path d="M12 20.2s-7.2-4.4-7.2-9.7A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 7.2 3.5c0 5.3-7.2 9.7-7.2 9.7Z" />
      )}
      {name === "logout" && (
        <>
          <path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10" />
          <path d="M14.5 8.5 18 12l-3.5 3.5" />
          <path d="M18 12H9" />
        </>
      )}
      {name === "send" && (
        <>
          <path d="M20.5 3.5 10 14" />
          <path d="M20.5 3.5 14 20.5l-4-6.5-6.5-4 17-6.5Z" />
        </>
      )}
      {name === "mail" && (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3.5 7 8.5 6 8.5-6" />
        </>
      )}
    </svg>
  );
}
