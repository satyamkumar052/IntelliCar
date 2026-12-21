// Expiry and reminder dates are calendar days in India, stored as midnight UTC.
export const day = 86400000;

export function today(now = Date.now()) {
  return new Date(Math.floor((now + 330 * 60000) / day) * day);
}

export function parseDate(value) {
  if (typeof value !== 'string') return null;
  const iso = value.replace(/^(\d{2})[/-](\d{2})[/-](\d{4})$/, '$3-$2-$1');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const date = new Date(iso);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === iso ? date : null;
}

export function daysLeft(expiry, from = today()) {
  return expiry ? Math.floor(+expiry / day) - Math.floor(+from / day) : null;
}

export function statusFor(expiry, from) {
  const days = daysLeft(expiry, from);
  return days === null ? 'unknown' : days < 0 ? 'expired' : days <= 30 ? 'expiring_soon' : 'valid';
}
