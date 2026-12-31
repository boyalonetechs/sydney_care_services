import type { SVGProps } from "react";

export type PortalIconName =
  | "home"
  | "user"
  | "help"
  | "calendar"
  | "clock"
  | "users"
  | "pin"
  | "shield"
  | "edit"
  | "logout"
  | "arrowRight"
  | "arrowLeft"
  | "arrowUpRight"
  | "close"
  | "check"
  | "mail"
  | "phone"
  | "heart"
  | "spark"
  | "chevronDown"
  | "alert"
  | "refresh"
  | "lock"
  | "eye"
  | "eyeOff"
  | "external"
  | "calendarX";

interface PortalIconProps extends SVGProps<SVGSVGElement> {
  name: PortalIconName;
}

export default function PortalIcon({
  name,
  className = "h-4 w-4",
  ...props
}: PortalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {name === "home" && (
        <>
          <path d="M3.5 10.5 12 3.5l8.5 7" />
          <path d="M5.5 9.5V20h13V9.5" />
          <path d="M9.5 20v-5.5h5V20" />
        </>
      )}
      {name === "user" && (
        <>
          <circle cx="12" cy="8" r="3.6" />
          <path d="M4.5 20c.5-3.8 3.3-6 7.5-6s7 2.2 7.5 6" />
        </>
      )}
      {name === "help" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.6 9.2a2.6 2.6 0 1 1 4.2 2c-.9.7-1.8 1.2-1.8 2.5" />
          <path d="M12 17h.01" />
        </>
      )}
      {name === "calendar" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M8 3v4M16 3v4M3 10h18" />
        </>
      )}
      {name === "calendarX" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M8 3v4M16 3v4M3 10h18M10 14l4 4M14 14l-4 4" />
        </>
      )}
      {name === "clock" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.5 2" />
        </>
      )}
      {name === "users" && (
        <>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3.5 20c.4-3.4 2.6-5.4 5.5-5.4s5.1 2 5.5 5.4" />
          <path d="M16 5.5a3 3 0 0 1 0 5.8M17.5 14.8c1.7.7 2.8 2.4 3 5.2" />
        </>
      )}
      {name === "pin" && (
        <>
          <path d="M12 21s7-5.7 7-11a7 7 0 1 0-14 0c0 5.3 7 11 7 11Z" />
          <circle cx="12" cy="10" r="2.5" />
        </>
      )}
      {name === "shield" && (
        <>
          <path d="M12 3l7.5 3v5.5c0 4.7-3 8-7.5 9.5-4.5-1.5-7.5-4.8-7.5-9.5V6L12 3Z" />
          <path d="m9 12 2.2 2.2L15.2 10" />
        </>
      )}
      {name === "edit" && (
        <>
          <path d="M4 20h4.2L19 9.2 14.8 5 4 15.8V20Z" />
          <path d="m13.4 6.4 4.2 4.2" />
        </>
      )}
      {name === "logout" && (
        <>
          <path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10" />
          <path d="M15 8l4 4-4 4M19 12H9" />
        </>
      )}
      {name === "arrowRight" && <path d="M5 12h14M13 6l6 6-6 6" />}
      {name === "arrowLeft" && <path d="M19 12H5M11 6l-6 6 6 6" />}
      {name === "arrowUpRight" && <path d="M7 17 17 7M8 7h9v9" />}
      {name === "close" && <path d="M6 6l12 12M18 6 6 18" />}
      {name === "check" && <path d="m5 12.5 4.5 4.5L19 7.5" />}
      {name === "mail" && (
        <>
          <rect x="3" y="5" width="18" height="14" rx="3" />
          <path d="m4 7.5 8 5.5 8-5.5" />
        </>
      )}
      {name === "phone" && (
        <path d="M6.6 3.5h2.8l1.4 3.6-2 1.5a14.5 14.5 0 0 0 6.6 6.6l1.5-2 3.6 1.4v2.8a2 2 0 0 1-2.2 2C10.7 18.8 5.2 13.3 4.6 5.7a2 2 0 0 1 2-2.2Z" />
      )}
      {name === "heart" && (
        <path d="M12 20.5 10.6 19.2C5.4 14.5 2.5 11.9 2.5 8.4A4.9 4.9 0 0 1 7.4 3.5c1.7 0 3.4.8 4.6 2.1a6.1 6.1 0 0 1 4.6-2.1 4.9 4.9 0 0 1 4.9 4.9c0 3.5-2.9 6.1-8.1 10.8L12 20.5Z" />
      )}
      {name === "spark" && (
        <>
          <path d="M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9 12 3.5Z" />
          <path d="M18.5 16.5 19.2 19l2.3.7-2.3.8-.7 2.3" />
        </>
      )}
      {name === "chevronDown" && <path d="m6 9 6 6 6-6" />}
      {name === "alert" && (
        <>
          <path d="M12 3.5 2.8 19.5h18.4L12 3.5Z" />
          <path d="M12 9.5v4.5M12 17h.01" />
        </>
      )}
      {name === "refresh" && (
        <>
          <path d="M20 5v5h-5" />
          <path d="M4 19v-5h5" />
          <path d="M6.1 8.2A7.5 7.5 0 0 1 19.5 9M4.5 15a7.5 7.5 0 0 0 13.4.8" />
        </>
      )}
      {name === "lock" && (
        <>
          <rect x="4.5" y="10" width="15" height="10.5" rx="2.5" />
          <path d="M8 10V7.5a4 4 0 0 1 8 0V10M12 14.2v2.6" />
        </>
      )}
      {name === "eye" && (
        <>
          <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
      {name === "eyeOff" && (
        <>
          <path d="M4 4l16 16" />
          <path d="M9.9 5.8A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.4 3.2M6.4 7.4A16.3 16.3 0 0 0 2.5 12S6 18.5 12 18.5c1.3 0 2.5-.3 3.6-.7" />
          <path d="M10.2 10.2a2.6 2.6 0 0 0 3.6 3.6" />
        </>
      )}
      {name === "external" && (
        <>
          <path d="M14 4h6v6" />
          <path d="M20 4 10 14" />
          <path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5V7.5A1.5 1.5 0 0 1 5.5 6H10" />
        </>
      )}
    </svg>
  );
}
