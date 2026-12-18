import type { NextRequest } from 'next/server';
import type { CriterionType, PeriodStatus, PortalType } from './types';

export function sanitizeNextPath(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (/^\/[a-zA-Z]+:/.test(trimmed)) return fallback;
  if (/[\r\n\0]/.test(trimmed)) return fallback;
  return trimmed;
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function getClientIp(request: Request | NextRequest): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  return '127.0.0.1';
}

export function assertSameOrigin(request: Request | NextRequest): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin) return true; // Same-origin non-browser or server-side call
  if (!host) return false;
  try {
    const originUrl = new URL(origin);
    return originUrl.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password minimal 8 karakter.';
  }
  if (password.length > 128) {
    return 'Password maksimal 128 karakter.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password harus mengandung kombinasi huruf dan angka.';
  }
  return null;
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validateUsername(username: string): boolean {
  return /^[a-zA-Z0-9._-]{3,40}$/.test(username.trim());
}

export function parsePortal(raw: unknown): PortalType | null {
  if (raw === 'user' || raw === 'admin') return raw;
  return null;
}

export interface ValidatedAlternativeInput {
  code: string;
  name: string;
  pricePerUser: number;
  platformFeeMonthly: number;
  fixedFeeYearly: number;
  implMinMonths: number;
  implMaxMonths: number;
  companySizeIndex: number;
  easeOfUse: number;
  customerService: number;
  reviewCount: number;
  notes: string;
  capterraUrl: string;
  pricingUrl: string;
  extraScores: Record<number, number>;
}

function toFiniteNumber(val: unknown, fallback = NaN): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.replace(',', '.'));
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

export function validateAlternativePayload(
  body: Record<string, unknown>,
): { ok: true; data: ValidatedAlternativeInput } | { ok: false; error: string } {
  const code = String(body.code ?? '').trim().toUpperCase();
  const name = String(body.name ?? '').trim();
  if (!/^[A-Z0-9_-]{2,24}$/.test(code)) {
    return { ok: false, error: 'Kode alternatif harus 2 hingga 24 karakter huruf/angka (contoh: A16).' };
  }
  if (name.length < 2 || name.length > 180) {
    return { ok: false, error: 'Nama sistem ERP harus diisi (2 hingga 180 karakter).' };
  }

  const pricePerUser = toFiniteNumber(body.pricePerUser ?? 0, -1);
  const platformFeeMonthly = toFiniteNumber(body.platformFeeMonthly ?? 0, -1);
  const fixedFeeYearly = toFiniteNumber(body.fixedFeeYearly ?? 0, -1);
  const implMinMonths = toFiniteNumber(body.implMinMonths ?? 1, -1);
  const implMaxMonths = toFiniteNumber(body.implMaxMonths ?? 3, -1);
  const companySizeIndex = Math.round(toFiniteNumber(body.companySizeIndex ?? 2, -1));
  const easeOfUse = toFiniteNumber(body.easeOfUse ?? 4, -1);
  const customerService = toFiniteNumber(body.customerService ?? 4, -1);
  const reviewCount = Math.round(toFiniteNumber(body.reviewCount ?? 50, -1));

  if (pricePerUser < 0 || platformFeeMonthly < 0 || fixedFeeYearly < 0) {
    return { ok: false, error: 'Komponen biaya USD tidak boleh bernilai negatif.' };
  }
  if (implMinMonths <= 0 || implMaxMonths < implMinMonths || implMaxMonths > 60) {
    return { ok: false, error: 'Rentang waktu implementasi tidak valid (maksimal tidak boleh lebih kecil dari minimal).' };
  }
  if (companySizeIndex < 1 || companySizeIndex > 5) {
    return { ok: false, error: 'Indeks skalabilitas harus berada pada rentang 1 hingga 5.' };
  }
  if (easeOfUse < 1 || easeOfUse > 5 || customerService < 1 || customerService > 5) {
    return { ok: false, error: 'Rating Ease of Use dan Customer Service harus pada rentang 1 hingga 5.' };
  }
  if (reviewCount < 0 || reviewCount > 1_000_000) {
    return { ok: false, error: 'Jumlah ulasan Capterra tidak valid.' };
  }

  const notes = String(body.notes ?? '').trim().slice(0, 500);
  const capterraUrl = String(body.capterraUrl ?? '').trim().slice(0, 500);
  const pricingUrl = String(body.pricingUrl ?? '').trim().slice(0, 500);
  if (!isValidHttpUrl(capterraUrl) || !isValidHttpUrl(pricingUrl)) {
    return { ok: false, error: 'URL sumber harus diawali http:// atau https://.' };
  }

  const extraScores: Record<number, number> = {};
  if (body.extraScores && typeof body.extraScores === 'object') {
    for (const [k, v] of Object.entries(body.extraScores as Record<string, unknown>)) {
      const cid = Number(k);
      const val = toFiniteNumber(v, NaN);
      if (Number.isInteger(cid) && cid > 0 && Number.isFinite(val)) {
        extraScores[cid] = val;
      }
    }
  }

  return {
    ok: true,
    data: {
      code,
      name,
      pricePerUser,
      platformFeeMonthly,
      fixedFeeYearly,
      implMinMonths,
      implMaxMonths,
      companySizeIndex,
      easeOfUse,
      customerService,
      reviewCount,
      notes,
      capterraUrl,
      pricingUrl,
      extraScores,
    },
  };
}

export function validateCriterionPayload(
  body: Record<string, unknown>,
  isUpdateCore = false,
): { ok: true; data: { code: string; name: string; type: CriterionType; weight: number; description: string } } | { ok: false; error: string } {
  const code = String(body.code ?? '').trim().toUpperCase();
  const name = String(body.name ?? '').trim();
  const type = body.type === 'Cost' || body.type === 'Benefit' ? body.type : null;
  const weight = toFiniteNumber(body.weight, NaN);
  const description = String(body.description ?? '').trim().slice(0, 500);

  if (!isUpdateCore && !/^C[0-9]{1,3}$/.test(code)) {
    return { ok: false, error: 'Kode kriteria harus berformat C diikuti angka (contoh: C6).' };
  }
  if (name.length < 2 || name.length > 220) {
    return { ok: false, error: 'Nama kriteria wajib diisi (2 hingga 220 karakter).' };
  }
  if (!type) {
    return { ok: false, error: 'Tipe kriteria harus Cost atau Benefit.' };
  }
  if (!Number.isFinite(weight) || weight <= 0 || weight > 1000) {
    return { ok: false, error: 'Bobot kriteria harus lebih besar dari 0 dan maksimal 1000.' };
  }
  return { ok: true, data: { code, name, type, weight, description } };
}

export function validateAssumptionsPayload(
  body: Record<string, unknown>,
): { ok: true; data: { users: number; kurs: number; minReviews: number; sensTargetCode: string; sensWeightUp: number; sensWeightDown: number } } | { ok: false; error: string } {
  const users = Math.round(toFiniteNumber(body.users, NaN));
  const kurs = toFiniteNumber(body.kurs, NaN);
  const minReviews = Math.round(toFiniteNumber(body.minReviews, NaN));
  const sensTargetCode = String(body.sensTargetCode ?? 'C1').trim().toUpperCase();
  const sensWeightUp = toFiniteNumber(body.sensWeightUp ?? 150, NaN);
  const sensWeightDown = toFiniteNumber(body.sensWeightDown ?? 50, NaN);

  if (!Number.isInteger(users) || users < 1 || users > 100_000) {
    return { ok: false, error: 'Jumlah pengguna aktif minimal 1.' };
  }
  if (!Number.isFinite(kurs) || kurs <= 0 || kurs > 10_000_000) {
    return { ok: false, error: 'Kurs USD ke IDR harus lebih besar dari 0.' };
  }
  if (!Number.isInteger(minReviews) || minReviews < 0 || minReviews > 100_000) {
    return { ok: false, error: 'Batas minimum ulasan tidak valid.' };
  }
  if (!/^C[0-9]{1,3}$/.test(sensTargetCode)) {
    return { ok: false, error: 'Kode kriteria target sensitivitas tidak valid.' };
  }
  if (!Number.isFinite(sensWeightUp) || sensWeightUp <= 0 || !Number.isFinite(sensWeightDown) || sensWeightDown <= 0) {
    return { ok: false, error: 'Bobot skenario naik dan turun harus lebih besar dari 0.' };
  }
  return {
    ok: true,
    data: { users, kurs, minReviews, sensTargetCode, sensWeightUp, sensWeightDown },
  };
}

export interface ValidatedPeriodInput {
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  notes: string;
  seedSource: 'clone' | 'default';
}

function isIsoDate(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const d = new Date(`${raw}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(raw);
}

export function validatePeriodPayload(
  body: Record<string, unknown>,
): { ok: true; data: ValidatedPeriodInput } | { ok: false; error: string } {
  const code = String(body.code ?? '').trim().toUpperCase();
  const name = String(body.name ?? '').trim();
  const startDate = String(body.startDate ?? '').trim();
  const endDate = String(body.endDate ?? '').trim();
  const rawStatus = String(body.status ?? 'draft').trim();
  const notes = String(body.notes ?? '').trim().slice(0, 600);
  const seedSource = body.seedSource === 'default' ? 'default' : 'clone';

  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) {
    return {
      ok: false,
      error: 'Kode periode harus 3 hingga 24 karakter huruf, angka, tanda hubung, atau garis bawah (contoh: 2027-Q1).',
    };
  }
  if (name.length < 3 || name.length > 160) {
    return { ok: false, error: 'Nama periode wajib diisi (3 hingga 160 karakter).' };
  }
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    return { ok: false, error: 'Tanggal mulai dan tanggal selesai harus berformat YYYY-MM-DD yang valid.' };
  }
  if (endDate < startDate) {
    return { ok: false, error: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.' };
  }
  if (rawStatus !== 'active' && rawStatus !== 'draft' && rawStatus !== 'closed') {
    return { ok: false, error: 'Status periode tidak valid.' };
  }

  return {
    ok: true,
    data: {
      code,
      name,
      startDate,
      endDate,
      status: rawStatus,
      notes,
      seedSource,
    },
  };
}
