import { CurrencyCode } from '../types';

/**
 * Returns today's date in Asia/Dhaka (UTC+6) formatted as YYYY-MM-DD.
 */
export function getDhakaDateString(offsetDays = 0): string {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const dhakaMs = utcMs + 6 * 3600 * 1000 + offsetDays * 86400 * 1000;
  const d = new Date(dhakaMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDhakaMonthStart(): string {
  const today = getDhakaDateString();
  return `${today.slice(0, 7)}-01`;
}

export function isDateInPeriod(
  dateStr: string,
  period: 'all' | 'today' | '7d' | 'month' | 'custom',
  customStart?: string,
  customEnd?: string
): boolean {
  if (!dateStr) return false;
  if (period === 'all') return true;
  const today = getDhakaDateString();
  if (period === 'today') return dateStr === today;
  if (period === '7d') {
    const minDate = getDhakaDateString(-6);
    return dateStr >= minDate && dateStr <= today;
  }
  if (period === 'month') {
    const monthStart = getDhakaMonthStart();
    return dateStr >= monthStart && dateStr <= today;
  }
  if (period === 'custom') {
    if (customStart && dateStr < customStart) return false;
    if (customEnd && dateStr > customEnd) return false;
    return true;
  }
  return true;
}

export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `৳${Math.round(safe).toLocaleString('en-US')}`;
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'USD') {
    return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return formatBDT(safe);
}

/**
 * Normalizes Bangladesh phone numbers for customer grouping and Pathao formatting.
 */
export function normalizeBdPhone(raw: string): string {
  const cleaned = raw.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+8801') && cleaned.length === 14) return cleaned;
  if (cleaned.startsWith('8801') && cleaned.length === 13) return `+${cleaned}`;
  if (cleaned.startsWith('01') && cleaned.length === 11) return `+88${cleaned}`;
  return raw.trim();
}

export function formatLocalBdPhone(raw: string): string {
  const normalized = normalizeBdPhone(raw);
  if (normalized.startsWith('+880')) {
    return normalized.slice(3);
  }
  return normalized;
}

export function csvEscape(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number | boolean)[][]): void {
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((row) => row.map(csvEscape).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Compresses an image File into a compact JPEG data URL safe for Firestore free tier storage.
 */
export async function compressImageToDataUrl(
  file: File,
  maxDimension = 900,
  quality = 0.65
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Failed to decode image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export function generateFirestoreId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}
