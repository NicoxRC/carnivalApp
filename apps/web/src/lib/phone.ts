/**
 * Phone numbers, the way the backend reads them (`apps/backend/app/domain/phones.py`):
 * in E.164, and without a country code a Colombian mobile. The web checks the
 * same rules only to warn while typing; the backend has the last word.
 */

const COLOMBIA = "57";
const SEPARATORS = /[\s\-.()]/g;
const CO_MOBILE = /^3\d{9}$/;
const E164_DIGITS = /^[1-9]\d{7,14}$/;

/** The number in E.164 (`+573001234567`), or `null` if it is not one. */
export function normalizePhone(text: string): string | null {
  const clean = text.trim().replace(SEPARATORS, "");
  let digits: string;
  if (clean.startsWith("+")) digits = clean.slice(1);
  else if (clean.startsWith("00")) digits = clean.slice(2);
  else if (CO_MOBILE.test(clean)) digits = COLOMBIA + clean;
  else if (clean.startsWith(COLOMBIA) && CO_MOBILE.test(clean.slice(2))) digits = clean;
  else return null;

  if (!E164_DIGITS.test(digits)) return null;
  // Within Colombia only mobiles: a short or a landline number is a typo.
  if (digits.startsWith(COLOMBIA) && !CO_MOBILE.test(digits.slice(2))) return null;
  return `+${digits}`;
}
