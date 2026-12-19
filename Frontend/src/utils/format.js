import { toast } from 'sonner';

export const FALLBACK_COURSE_IMAGE =
  'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=1000&auto=format&fit=crop';

const INTERNAL_ERROR_PATTERNS = [
  /refresh token/i,
  /access token/i,
  /\bjwt\b/i,
  /no token provided/i,
  /invalid token/i,
  /request failed with status code/i,
  /network error/i,
  /econnrefused/i,
  /cast to objectid/i,
  /buffering timed out/i,
  /cannot read propert/i,
];

export function isSilentError(err) {
  return Boolean(err?.isAuthExpired || err?.silent);
}

export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (isSilentError(err)) return '';

  const raw =
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.message ||
    '';

  if (!raw || INTERNAL_ERROR_PATTERNS.some((pattern) => pattern.test(raw))) {
    return fallback;
  }

  return raw;
}

export function notifyError(err, fallback = 'Something went wrong. Please try again.') {
  if (isSilentError(err)) return;
  toast.error(getErrorMessage(err, fallback));
}

export function formatDate(dateStr, id, withTime = false) {
  let date = dateStr ? new Date(dateStr) : null;
  if (!date && id && typeof id === 'string' && id.length >= 8) {
    date = new Date(parseInt(id.substring(0, 8), 16) * 1000);
  }
  if (!date || Number.isNaN(date.getTime())) return '—';

  const options = withTime
    ? { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { year: 'numeric', month: 'short', day: 'numeric' };

  return date.toLocaleDateString(undefined, options);
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (total === 0) return '0s';

  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function formatBytes(bytes) {
  const size = Number(bytes) || 0;
  if (size <= 0) return '0 MB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(size) / Math.log(1024)));
  const value = size / Math.pow(1024, i);
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function formatPrice(price) {
  const amount = Number(price);
  if (!Number.isFinite(amount) || amount <= 0) return 'Free';
  return `₹${amount.toLocaleString('en-IN')}`;
}
