"use client";

import { ChangeEvent, FormEvent, useRef, useState } from "react";
import {
  ApiError,
  errorMessage,
  portalRemoveAvatar,
  portalUpdateContact,
  portalUploadAvatar,
  type PortalContact,
  type PortalUser,
} from "@/lib/portal";
import { AVATAR_ACCEPT, avatarImageSrc, validateAvatarFile } from "@/lib/avatar";
import UserAvatar from "./UserAvatar";
import {
  FieldError,
  FormAlert,
  portalInputClass,
  portalInputErrorClass,
  portalLabelClass,
} from "./PortalField";
import PortalIcon from "./icons";

interface PortalContactCardProps {
  contact: PortalContact;
  avatarVersion?: number;
  onUpdated: (contact: PortalContact, message: string) => void;
  onAvatarUpdated: (user: PortalUser, message: string) => void;
  onUnauthorized: () => void;
  idPrefix?: string;
}

export default function PortalContactCard({
  contact,
  avatarVersion = 0,
  onUpdated,
  onAvatarUpdated,
  onUnauthorized,
  idPrefix = "portal-contact",
}: PortalContactCardProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState(contact.phone);
  const [suburb, setSuburb] = useState(contact.suburb);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState<"upload" | "remove" | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const avatarSrc = avatarImageSrc(contact.avatarUrl, avatarVersion);

  const handlePhotoFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || photoBusy) return;
    setPhotoError(null);
    const validationError = validateAvatarFile(file);
    if (validationError) {
      setPhotoError(validationError);
      return;
    }
    setPhotoBusy("upload");
    try {
      const user = await portalUploadAvatar(file);
      onAvatarUpdated(user, "Profile photo updated.");
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }
      setPhotoError(
        caught instanceof ApiError && caught.fields.avatar
          ? caught.fields.avatar
          : errorMessage(caught),
      );
    } finally {
      setPhotoBusy(null);
    }
  };

  const handlePhotoRemove = async () => {
    if (photoBusy) return;
    setPhotoError(null);
    setPhotoBusy("remove");
    try {
      const user = await portalRemoveAvatar();
      onAvatarUpdated(user, "Profile photo removed.");
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }
      setPhotoError(errorMessage(caught));
    } finally {
      setPhotoBusy(null);
    }
  };

  const startEditing = () => {
    setPhone(contact.phone);
    setSuburb(contact.suburb);
    setFieldErrors({});
    setError(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setFieldErrors({});
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setError(null);
    const nextErrors: Record<string, string> = {};
    if (!phone.trim()) nextErrors.phone = "Enter a contact phone number.";
    if (!suburb.trim()) nextErrors.suburb = "Enter your location.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const result = await portalUpdateContact(phone.trim(), suburb.trim());
      onUpdated(result.contact, result.message);
      setEditing(false);
    } catch (caught: unknown) {
      if (caught instanceof ApiError) {
        if (caught.status === 401) {
          onUnauthorized();
          return;
        }
        if (Object.keys(caught.fields).length > 0) {
          setFieldErrors(caught.fields);
        } else {
          setError(caught.message);
        }
      } else {
        setError(errorMessage(caught));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-labelledby={`${idPrefix}-heading`}
      className="rounded-xl border border-[#e3e7e4] bg-white p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10.5px] font-semibold tracking-[0.08em] text-[#6b7872] uppercase">
            Account
          </p>
          <h2
            id={`${idPrefix}-heading`}
            className="mt-1 text-[17px] leading-tight font-semibold tracking-[-0.01em] text-[#13231e]"
          >
            Contact details
          </h2>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex h-9 shrink-0 touch-manipulation cursor-pointer items-center gap-1.5 rounded-lg border border-[#d5dbd6] bg-white px-3 text-[12px] font-semibold text-[#2a3c36] transition-colors hover:bg-[#f4f6f4]"
          >
            <PortalIcon name="edit" className="h-3.5 w-3.5" />
            Edit
          </button>
        )}
      </div>

      <div className="mt-4 rounded-xl border border-[#e1e9e5] bg-[#f6f9f7] p-3.5">
        <div className="flex items-center gap-3.5">
          <div className="relative">
            <UserAvatar
              name={contact.name}
              src={avatarSrc}
              className="h-14 w-14 text-[16px]"
              toneClassName="bg-[#14544c] text-white"
            />
            {photoBusy === "upload" && (
              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-[#0b1f1d]/50">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-semibold text-[#23352f]">
              Profile photo
            </p>
            <p className="mt-0.5 text-[11px] text-[#74827c]">
              JPEG, PNG or WebP · 2 MB max
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                ref={photoInputRef}
                type="file"
                accept={AVATAR_ACCEPT}
                className="sr-only"
                onChange={handlePhotoFile}
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={Boolean(photoBusy)}
                className="inline-flex h-8 touch-manipulation cursor-pointer items-center justify-center rounded-lg border border-[#d5dbd6] bg-white px-2.5 text-[11.5px] font-semibold text-[#23352f] transition-colors hover:bg-[#f4f6f4] disabled:cursor-default disabled:opacity-60"
              >
                {photoBusy === "upload" ? "Uploading..." : contact.avatarUrl ? "Change photo" : "Upload photo"}
              </button>
              {contact.avatarUrl && (
                <button
                  type="button"
                  onClick={handlePhotoRemove}
                  disabled={Boolean(photoBusy)}
                  className="inline-flex h-8 touch-manipulation cursor-pointer items-center justify-center rounded-lg px-2 text-[11.5px] font-semibold text-[#8f2d21] transition-colors hover:bg-[#fdf1f0] disabled:cursor-default disabled:opacity-60"
                >
                  {photoBusy === "remove" ? "Removing..." : "Remove"}
                </button>
              )}
            </div>
          </div>
        </div>
        {photoError && (
          <p
            role="alert"
            className="mt-2.5 rounded-lg border border-[#f3d4d0] bg-[#fdf1f0] px-3 py-2 text-[11.5px] text-[#912018]"
          >
            {photoError}
          </p>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <p className="rounded-lg border border-[#dbe6e1] bg-[#f3f8f5] px-3 py-2.5 text-[11.5px] text-[#496059]">
            Shared with your care team.
          </p>

          <div>
            <label htmlFor={`${idPrefix}-phone`} className={portalLabelClass}>
              Contact phone number
            </label>
            <input
              id={`${idPrefix}-phone`}
              type="tel"
              required
              autoComplete="tel"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                setError(null);
                setFieldErrors((current) => {
                  if (!current.phone) return current;
                  const next = { ...current };
                  delete next.phone;
                  return next;
                });
              }}
              placeholder="e.g. 0400 000 000"
              aria-invalid={fieldErrors.phone ? true : undefined}
              className={`${portalInputClass} ${fieldErrors.phone ? portalInputErrorClass : ""}`}
            />
            <FieldError message={fieldErrors.phone} />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-suburb`} className={portalLabelClass}>
              Location
            </label>
            <input
              id={`${idPrefix}-suburb`}
              type="text"
              required
              autoComplete="address-level2"
              value={suburb}
              onChange={(event) => {
                setSuburb(event.target.value);
                setError(null);
                setFieldErrors((current) => {
                  if (!current.suburb) return current;
                  const next = { ...current };
                  delete next.suburb;
                  return next;
                });
              }}
              placeholder="e.g. Randwick"
              aria-invalid={fieldErrors.suburb ? true : undefined}
              className={`${portalInputClass} ${fieldErrors.suburb ? portalInputErrorClass : ""}`}
            />
            <FieldError message={fieldErrors.suburb} />
          </div>

          <div>
            <label className={portalLabelClass}>Email address</label>
            <p className="mt-1.5 rounded-lg border border-[#e1e5e1] bg-[#f6f7f6] px-3.5 py-2.5 text-[13px] text-[#5c6b65]">
              {contact.email}
            </p>
            <p className="mt-1.5 text-[11.5px] leading-snug text-[#74827c]">
              Your email is used to sign in. Contact our team if it needs to
              change.
            </p>
          </div>

          {error && <FormAlert tone="error">{error}</FormAlert>}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 w-full touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#14544c] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0f423c] active:scale-[0.99] disabled:cursor-default disabled:opacity-65"
            >
              {saving && (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/35 border-t-white" />
              )}
              {saving ? "Saving..." : "Save changes"}
            </button>
            <button
              type="button"
              onClick={cancelEditing}
              disabled={saving}
              className="inline-flex h-10 w-full touch-manipulation cursor-pointer items-center justify-center rounded-lg border border-[#d5dbd6] bg-white px-4 text-[12.5px] font-semibold text-[#42524c] transition-colors hover:bg-[#f4f6f4] active:scale-[0.99] disabled:cursor-default disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <dl className="mt-4 divide-y divide-[#edf0ed]">
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-[12px] text-[#6b7872]">Name</dt>
              <dd className="truncate text-right text-[13px] font-medium text-[#23352f]">
                {contact.name}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-[12px] text-[#6b7872]">Email</dt>
              <dd className="flex min-w-0 items-center gap-1.5 text-right text-[13px] text-[#23352f]">
                <PortalIcon
                  name="mail"
                  className="h-3.5 w-3.5 shrink-0 text-[#8d9993]"
                />
                <span className="truncate">{contact.email}</span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-[12px] text-[#6b7872]">Phone</dt>
              <dd className="flex items-center gap-1.5 text-right text-[13px] text-[#23352f]">
                <PortalIcon
                  name="phone"
                  className="h-3.5 w-3.5 shrink-0 text-[#8d9993]"
                />
                {contact.phone || (
                  <span className="text-[#8d9993]">Not provided</span>
                )}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-[12px] text-[#6b7872]">Location</dt>
              <dd className="flex items-center gap-1.5 text-right text-[13px] text-[#23352f]">
                <PortalIcon
                  name="pin"
                  className="h-3.5 w-3.5 shrink-0 text-[#8d9993]"
                />
                {contact.suburb || (
                  <span className="text-[#8d9993]">Not provided</span>
                )}
              </dd>
            </div>
          </dl>

          {(contact.serviceName || contact.clientSinceLabel) && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#e1e9e5] bg-[#f4f8f6] px-3.5 py-3">
              <PortalIcon
                name="heart"
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4f746a]"
              />
              <div className="min-w-0 text-[12px] leading-relaxed text-[#52665f]">
                {contact.serviceName && (
                  <p className="font-semibold text-[#2e443e]">
                    {contact.serviceName}
                  </p>
                )}
                {contact.clientSinceLabel && (
                  <p className="text-[11.5px] text-[#6b7872]">
                    {contact.clientSinceLabel}
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
