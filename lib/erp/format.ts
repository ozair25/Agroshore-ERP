import type { MeasurementUnit } from './types';

// Convert MT, KG, or Bags (standard 50kg bag) to normalized Metric Tons (MT)
export function toMetricTons(qty: number, unit: MeasurementUnit): number {
  if (!Number.isFinite(qty) || qty < 0) return 0;
  if (unit === 'KG') return qty / 1000;
  if (unit === 'Bags') return qty / 20; // 20 x 50kg bags = 1 MT
  return qty;
}

export function formatINR(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatINRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(2)} L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(1)} K`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

export function formatDateIN(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length !== 3) return dateStr;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeIN(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMT(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return `${rounded.toLocaleString('en-IN', { maximumFractionDigits: 2 })} MT`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDateInRange(
  dateStr: string,
  fromDate?: string,
  toDate?: string
): boolean {
  if (!dateStr) return true;
  const d = dateStr.slice(0, 10);
  if (fromDate && d < fromDate) return false;
  if (toDate && d > toDate) return false;
  return true;
}

export function getPeriodDateRange(
  period: 'ALL' | 'TODAY' | 'WEEK' | 'MONTH' | 'YEAR'
): { fromDate: string; toDate: string } {
  const now = new Date();
  const toISO = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
  const today = toISO(now);

  if (period === 'ALL') return { fromDate: '', toDate: '' };
  if (period === 'TODAY') return { fromDate: today, toDate: today };
  if (period === 'WEEK') {
    const start = new Date(now);
    const day = start.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diff);
    return { fromDate: toISO(start), toDate: today };
  }
  if (period === 'MONTH') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { fromDate: toISO(start), toDate: today };
  }
  const start = new Date(now.getFullYear(), 0, 1);
  return { fromDate: toISO(start), toDate: today };
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('');
}
