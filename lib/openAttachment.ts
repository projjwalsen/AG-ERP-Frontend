/**
 * Open a blob in a new tab for inline viewing (PDF / Excel).
 * Revokes the object URL after `revokeMs` to avoid leaking memory.
 * Returns the opened window, or null if the browser blocked the popup.
 */
export function openBlobInNewTab(blob: Blob, revokeMs = 60_000): Window | null {
  const objectUrl = URL.createObjectURL(blob);
  const win = window.open(objectUrl, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), revokeMs);
  return win;
}

export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

export const ATTACHMENT_ACCEPT =
  ".pdf,.xlsx,.xls,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel";

export function isAttachmentTooLarge(file: File): boolean {
  return file.size > ATTACHMENT_MAX_BYTES;
}
