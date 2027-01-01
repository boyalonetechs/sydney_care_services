"use client";

import { FormEvent, useState } from "react";
import {
  ApiError,
  errorMessage,
  portalUpdateContact,
  type PortalContact,
} from "@/lib/portal";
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
  onUpdated: (contact: PortalContact, message: string) => void;
  onUnauthorized: () => void;
  idPrefix?: string;
}

export default function PortalContactCard({
  contact,
  onUpdated,
  onUnauthorized,
  idPrefix = "portal-contact",
}: PortalContactCardProps) {
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState(contact.phone);
  const [suburb, setSuburb] = useState(contact.suburb);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
      className="rounded-xl border border-[#e1e5e1] bg-white p-5"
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

      {editing ? (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <p className="rounded-lg border border-[#dbe6e1] bg-[#f3f8f5] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#496059]">
            Updates to your phone number and location are shared with our care
            team.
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
