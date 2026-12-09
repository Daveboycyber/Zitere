/**
 * Normalise a Nigerian number to international format without '+',
 * e.g. 08031234567 / +2348031234567 / 2348031234567 → 2348031234567.
 * Returns null if it doesn't look like a Nigerian mobile number.
 */
export function toInternationalNG(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  let local: string;
  if (digits.startsWith('234')) local = digits.slice(3);
  else if (digits.startsWith('0')) local = digits.slice(1);
  else local = digits;
  return /^[789]\d{9}$/.test(local) ? '234' + local : null;
}
