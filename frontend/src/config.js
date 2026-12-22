const API_BASE_URL = (import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');

const CONFIGURED_PUBLIC_URL = (import.meta.env.VITE_PUBLIC_URL || '')
  .trim()
  .replace(/\/+$/, '');

export function apiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function isLocalHostname(hostname) {
  if (!hostname) return true;

  const lower = hostname.toLowerCase();

  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '[::1]' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local')
  ) {
    return true;
  }

  // IPv4 private / loopback ranges (Wi-Fi / LAN addresses)
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const first = Number(ipv4Match[1]);
    const second = Number(ipv4Match[2]);

    if (
      first === 10 ||
      first === 127 ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168)
    ) {
      return true;
    }
  }

  return false;
}

function getValidPublicOrigin(rawUrl) {
  if (!rawUrl) return '';

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    if (isLocalHostname(parsed.hostname)) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

export function getPublicBaseUrl() {
  const configuredOrigin = getValidPublicOrigin(CONFIGURED_PUBLIC_URL);
  if (configuredOrigin) {
    return configuredOrigin;
  }

  if (typeof window !== 'undefined') {
    const currentOrigin = getValidPublicOrigin(window.location.origin);
    if (currentOrigin) {
      return currentOrigin;
    }
  }

  return '';
}

export function getTableQrUrl(tableNumber) {
  const publicBaseUrl = getPublicBaseUrl();
  if (!publicBaseUrl) return '';
  return `${publicBaseUrl}/?table=${encodeURIComponent(String(tableNumber))}`;
}

export async function parseJsonSafely(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}
