"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import {
  ApiError,
  errorMessage,
  removeAdminAvatar,
  uploadAdminAvatar,
  type AuthUser,
} from "@/lib/api";
import { AVATAR_ACCEPT, validateAvatarFile } from "@/lib/avatar";
import Icon from "./icons";
import { Avatar } from "./AdminUi";

interface ProfileDialogProps {
  user: AuthUser;
  avatarSrc: string | null;
  onClose: () => void;
  onUpdated: (user: AuthUser) => void;
  onUnauthorized: () => void;
}

export default function ProfileDialog({
  user,
  avatarSrc,
  onClose,
  onUpdated,
  onUnauthorized,
}: ProfileDialogProps) {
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
      const updated = await uploadAdminAvatar(file);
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
      const updated = await removeAdminAvatar();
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

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center sm:p-6 lg:p-4 xl:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-dialog-title"
    >
      <button
        type="button"
        aria-label="Close profile settings"
        onClick={busy ? undefined : onClose}
        className="admin-fade-in absolute inset-0 cursor-default bg-[#0b1f1d]/50 backdrop-blur-sm"
      />
      <div className="admin-rise-in relative w-full max-w-[440px] overflow-hidden rounded-[12px] border border-admin-border bg-white shadow-[0_20px_48px_rgba(16,24,40,0.2)] lg:max-w-[420px] xl:max-w-[440px]">
        <div className="flex items-start justify-between gap-4 border-b border-admin-border px-5 py-4">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.08em] text-admin-muted uppercase">
              Account settings
            </p>
            <h2
              id="profile-dialog-title"
              className="mt-1 text-[19px] leading-tight font-semibold tracking-[-0.01em] text-admin-ink"
            >
              Profile photo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(busy)}
            aria-label="Close profile settings"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border bg-white text-admin-muted transition-colors hover:bg-admin-subtle hover:text-admin-secondary disabled:cursor-default disabled:opacity-50"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-5">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar name={user.name} src={avatarSrc} size="profile" />
              {busy === "upload" && (
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-[#0b1f1d]/50">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-admin-ink">
                {user.name}
              </p>
              <p className="mt-0.5 truncate text-[11.5px] text-admin-muted">
                {user.email}
              </p>
              <p className="mt-0.5 text-[11px] text-admin-faint">
                {user.roleLabel}
              </p>
            </div>
          </div>

          <p className="mt-4 text-[12px] leading-relaxed text-admin-muted">
            Upload a JPEG, PNG or WebP image up to 2 MB. Your photo is stored
            securely with your account and shown in the operations hub.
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
              className="mt-3 rounded-[7px] border border-[#fecdca] bg-[#fef3f2] px-3 py-2 text-[11.5px] text-[#b42318]"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="mt-3 rounded-[7px] border border-[#abefc6] bg-[#ecfdf3] px-3 py-2 text-[11.5px] text-[#067647]"
            >
              {message}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-admin-divider pt-4">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={Boolean(busy)}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-brand-dark px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-brand-darkHover disabled:cursor-default disabled:opacity-60"
            >
              {busy === "upload" ? "Uploading..." : "Upload photo"}
            </button>
            {avatarSrc && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={Boolean(busy)}
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-[7px] border border-admin-border-strong bg-white px-3.5 text-[12px] font-semibold text-admin-secondary transition-colors hover:bg-admin-subtle disabled:cursor-default disabled:opacity-60"
              >
                {busy === "remove" ? "Removing..." : "Remove photo"}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={Boolean(busy)}
              className="ml-auto inline-flex h-9 cursor-pointer items-center justify-center rounded-[7px] px-3 text-[12px] font-semibold text-admin-muted transition-colors hover:bg-admin-subtle hover:text-admin-secondary disabled:cursor-default disabled:opacity-50"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
