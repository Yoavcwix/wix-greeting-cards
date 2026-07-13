const WIX_DOMAIN = '@wix.com';

export function isWixEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(WIX_DOMAIN);
}

export function validateRecipientEmail(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed.includes('@')) return 'Please enter a valid email address.';
  if (!isWixEmail(trimmed)) return 'Greeting cards can only be sent to @wix.com addresses.';
  return null;
}
