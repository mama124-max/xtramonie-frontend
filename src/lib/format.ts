// Pure helpers: money, dates and small string utilities. No app state in here.
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString } from 'libphonenumber-js/min';

export const DAY = 86_400_000;

/** ₦12,500 — always positive; callers add the + or − sign. */
export const naira = (v: number) => '₦' + Math.abs(Number(v) || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 });

/** Short form for tight spaces: ₦1.2m, ₦45k. */
export function nairaShort(v: number) {
  const n = Math.abs(Number(v) || 0);
  if (n >= 1e6) return '₦' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'm';
  if (n >= 1e4) return '₦' + Math.round(n / 1e3) + 'k';
  return naira(n);
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
/** Read a typed amount like "12,500.5" → 12500.5 (0 when empty or invalid). */
export const readNum = (v: string | number) => { const n = parseFloat(String(v).replace(/[, ₦%]/g, '')); return Number.isFinite(n) ? round2(n) : 0; };
/** Keep only digits and one decimal point with at most two decimals. */
export const cleanAmount = (v: string) => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').replace(/^(\d*\.\d{0,2}).*$/, '$1').slice(0, 11);

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const makeRef = () => 'XTM-' + Math.floor(10_000_000 + Math.random() * 90_000_000);
export const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();
export const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? '';
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
export const PHONE_COUNTRIES = getCountries()
  .map((code) => ({
    code,
    name: regionNames.of(code) ?? code,
    dialCode: `+${getCountryCallingCode(code)}`,
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));
export type PhoneCountry = (typeof PHONE_COUNTRIES)[number];
const nigeria = PHONE_COUNTRIES.find((country) => country.code === 'NG');
if (!nigeria) throw new Error('Nigeria is missing from the phone country metadata');
export const DEFAULT_PHONE_COUNTRY: PhoneCountry = nigeria;

export function phoneParts(p: string) {
  const digits = p.replace(/\D/g, '');
  const parsed = parsePhoneNumberFromString(p.startsWith('+') ? p : `+${digits}`);
  const matched = parsed?.country
    ? PHONE_COUNTRIES.find((c) => c.code === parsed.country)
    : [...PHONE_COUNTRIES]
      .sort((a, b) => b.dialCode.length - a.dialCode.length)
      .find((c) => digits.startsWith(c.dialCode.slice(1)));
  const country: PhoneCountry = matched ?? DEFAULT_PHONE_COUNTRY;
  return {
    country,
    digits: parsed?.country === country.code
      ? parsed.nationalNumber
      : matched
      ? digits.slice(country.dialCode.length - 1)
      : digits.length === 11 && digits[0] === '0' ? digits.slice(1) : digits,
  };
}

export const maskPhone = (p: string) => {
  const { country, digits } = phoneParts(p);
  return digits ? `${country.dialCode} ${'•'.repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}` : '';
};

/* Dates: always local time. */
export const sod = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const ymd = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const monthKey = (t: number) => ymd(t).slice(0, 7);
export const fromYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
export const weekStart = (t: number) => { const d = new Date(sod(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
export function addPeriod(t: number, f: 'daily' | 'weekly' | 'monthly') {
  const d = new Date(t);
  if (f === 'daily') d.setDate(d.getDate() + 1); else if (f === 'weekly') d.setDate(d.getDate() + 7); else d.setMonth(d.getMonth() + 1);
  return d.getTime();
}
export const fmtDate = (t: number, withYear = true) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: withYear ? 'numeric' : undefined });
export const clock = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
