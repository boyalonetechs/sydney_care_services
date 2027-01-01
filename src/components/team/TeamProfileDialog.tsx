"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import {
  ApiError,
  errorMessage,
  teamRemoveAvatar,
  teamUploadAvatar,
  type TeamUser,
} from "@/lib/team";
import { AVATAR_ACCEPT, avatarImageSrc, validateAvatarFile } from "@/lib/avatar";
import UserAvatar from "@/components/portal/UserAvatar";
import PortalIcon from "@/components/portal/icons";

interface TeamProfileDialogProps {
  user: TeamUser;
  avatarVersion: number;
  onClose: () => void;
  onUpdated: (user: TeamUser) => void;
  onUnauthorized: () => void;
}

export default function TeamProfileDialog({
  user,
  avatarVersion,
  onClose,
  onUpdated,
  onUnauthorized,
}: TeamProfileDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [busy, onClose]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    setError(null);
    setMessage(null);
    const validationError = validateAvatarFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy("upload");
    try {
      const updated = await teamUploadAvatar(file);
      onUpdated(updated);
      setMessage("Profile photo updated.");
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }
      setError(
        caught instanceof ApiError && caught.fields.avatar
          ? caught.fields.avatar
          : errorMessage(caught),
      );
    } finally {
      setBusy(null);
    }
  };

  const handleRemove = async () => {
    if (busy) return;
    setError(null);
    setMessage(null);
    setBusy("remove");
    try {
      const updated = await teamRemoveAvatar();
      onUpdated(updated);
      setMessage("Profile photo removed.");
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const avatarSrc = avatarImageSrc(user.avatarUrl, avatarVersion);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-profile-dialog-title"
    >
      <button
        type="button"
        aria-label="Close profile settings"
        onClick={busy ? undefined : onClose}
        className="absolute inset-0 cursor-default bg-[#0b1f1d]/50 backdrop-blur-sm"
      />
      <div className="relative w-full max-w-[440px] overflow-hidden rounded-2xl border border-[#e1e5e1] bg-white shadow-[0_20px_48px_rgba(16,24,40,0.2)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#edf0ed] px-5 py-4">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
              Account settings
            </p>
            <h2
              id="team-profile-dialog-title"
              className="mt-1 text-[18px] leading-tight font-semibold tracking-[-0.01em] text-[#13231e]"
            >
              Profile photo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(busy)}
            aria-label="Close profile settings"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#dfe4e1] text-[#62706a] transition-colors hover:bg-[#f4f6f4] disabled:cursor-default disabled:opacity-50"
          >
            <PortalIcon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-5">
          <div className="flex items-center gap-4">
            <div className="relative">
              <UserAvatar
                name={user.name}
                src={avatarSrc}
                className="h-16 w-16 text-[18px]"
                toneClassName="bg-[#123f3b] text-white"
              />
              {busy === "upload" && (
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-[#0b1f1d]/50">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-[#13231e]">
                {user.name}
              </p>
              <p className="mt-0.5 truncate text-[11.5px] text-[#62706a]">
                {user.role}
              </p>
              {user.email && (
                <p className="mt-0.5 truncate text-[11px] text-[#8d9993]">
                  {user.email}
                </p>
              )}
            </div>
          </div>

          <p className="mt-4 text-[12px] text-[#5c6b65]">
            JPEG, PNG or WebP · 2 MB max
          </p>

          <input
            ref={inputRef}
            type="file"
            accept={AVATAR_ACCEPT}
            className="sr-only"
            onChange={handleFileChange}
          />

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[#f3d4d0] bg-[#fdf1f0] px-3 py-2 text-[11.5px] text-[#912018]"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="mt-3 rounded-lg border border-[#cfe4dc] bg-[#ecf5f1] px-3 py-2 text-[11.5px] text-[#0f5f55]"
            >
              {message}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#edf0ed] pt-4">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={Boolean(busy)}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#14544c] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#0f423c] disabled:cursor-default disabled:opacity-60"
            >
              {busy === "upload" ? "Uploading..." : "Upload photo"}
            </button>
            {user.avatarUrl && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={Boolean(busy)}
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-[#d4dcd7] bg-white px-3.5 text-[12px] font-semibold text-[#42524c] transition-colors hover:bg-[#f4f6f4] disabled:cursor-default disabled:opacity-60"
              >
                {busy === "remove" ? "Removing..." : "Remove photo"}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={Boolean(busy)}
              className="ml-auto inline-flex h-9 cursor-pointer items-center justify-center rounded-lg px-3 text-[12px] font-semibold text-[#62706a] transition-colors hover:bg-[#f4f6f4] disabled:cursor-default disabled:opacity-50"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
