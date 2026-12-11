/**
 * Trims and lower-cases an email address, or returns null if it doesn't look like one.
 * Deliberately simple: the code we send is the real check that the address works.
 */
export function normaliseEmail(input: string): string | null {
  const email = input.trim().toLowerCase();
  if (email.length > 254) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}
