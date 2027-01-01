export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";
const AVATAR_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

export function validateAvatarFile(file: File): string | null {
  if (!AVATAR_TYPES.has(file.type.toLowerCase())) {
    return "Choose a JPEG, PNG or WebP image.";
  }
  if (file.size === 0) {
    return "Choose an image to upload.";
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return "Profile photo must be 2 MB or smaller.";
  }
  return null;
}

export function avatarImageSrc(
  avatarUrl: string | null | undefined,
  version = 0,
): string | null {
  if (!avatarUrl) return null;
  if (!version) return avatarUrl;
  return `${avatarUrl}${avatarUrl.includes("?") ? "&" : "?"}v=${version}`;
}
