'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Boxes,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Shield,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { SiteSettings } from '@/lib/types';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

interface AuthShellProps {
  isAdminPortal?: boolean;
  settings: SiteSettings;
  kurs: number;
  children: React.ReactNode;
}

function AuthShell({ isAdminPortal = false, settings, kurs, children }: AuthShellProps) {
  return (
    <main
      id="main-content"
      className="flex-1 grid grid-cols-1 lg:grid-cols-12"
      style={{ minHeight: '100dvh' }}
    >
      {/* Left Architectural Showcase */}
      <aside
        className={`lg:col-span-5 p-lg sm:p-10 flex flex-col justify-between gap-8 auth-showcase ${
          isAdminPortal ? 'auth-showcase--admin' : ''
        }`}
      >
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="brand-mark">
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="7" height="7" rx="1.5" />
                <rect x="14" y="4" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <path d="M14 17.5h7M17.5 14v7" />
              </svg>
            </span>
            <div>
              <span className="font-display font-bold tracking-tight block leading-none">
                ERP·SMART
              </span>
              <span className="text-xs auth-sub-ink font-medium">
                Evaluasi Multi-Kriteria
              </span>
            </div>
          </div>

          <span className="tag num">
            {isAdminPortal ? 'Admin Governance' : 'Metode SMART'}
          </span>
        </div>

        <div className="relative z-10 stack-md" style={{ maxWidth: '46ch' }}>
          <p className="auth-lead">
            {isAdminPortal
              ? 'Jalur autentikasi khusus pengelola data & tata kelola SPK'
              : 'Evaluasi objektif 15 sistem ERP untuk industri manufaktur'}
          </p>
          <p className="text-sm auth-sub-ink leading-relaxed">
            {settings.caseStudy}. Pemisahan portal akses menjaga integritas bobot kriteria, parameter biaya, serta jejak audit perhitungan SMART.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 pt-2">
            <div className="auth-feature-tile flex items-center gap-3">
              <Boxes className="w-4 h-4 auth-mint-line shrink-0" aria-hidden="true" />
              <div className="text-xs">
                <strong className="block font-medium">15 Alternatif ERP Nyata</strong>
                <span className="auth-sub-ink">A1 sampai A15 tervalidasi data Capterra dan harga vendor</span>
              </div>
            </div>
            <div className="auth-feature-tile flex items-center gap-3">
              <SlidersHorizontal className="w-4 h-4 auth-mint-line shrink-0" aria-hidden="true" />
              <div className="text-xs">
                <strong className="block font-medium num">
                  Kurs Acuan Rp {kurs.toLocaleString('id-ID')} / USD
                </strong>
                <span className="auth-sub-ink">5 kriteria Cost/Benefit + simulator uji sensitivitas</span>
              </div>
            </div>
            <div className="auth-feature-tile flex items-center gap-3">
              <Lock className="w-4 h-4 auth-mint-line shrink-0" aria-hidden="true" />
              <div className="text-xs">
                <strong className="block font-medium">Keamanan Sesi dan RBAC 3 Peran</strong>
                <span className="auth-sub-ink">Cookie HttpOnly, scrypt hash, dan pembatas percobaan login</span>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs auth-sub-ink num">{settings.academicFooter}</p>
      </aside>

      {/* Right Form Container */}
      <section className="lg:col-span-7 p-md sm:p-10 flex flex-col justify-between">
        <div className="flex items-center justify-end gap-2">
          <span className="text-xs text-muted">Tampilan</span>
          <ThemeToggle />
        </div>

        <div className="flex-1 flex items-center justify-center py-6">
          <div className="plastic--sunken p-lg sm:p-8 w-full" style={{ maxWidth: 468 }}>
            {children}
          </div>
        </div>

        <div className="text-center text-xs text-muted">
          Sinkron 1:1 dengan buku kerja Excel Metode SMART, MySQL XAMPP
        </div>
      </section>
    </main>
  );
}

export function LoginFormView({
  portal,
  nextPath,
  settings,
  kurs,
}: {
  portal: 'user' | 'admin';
  nextPath?: string;
  settings: SiteSettings;
  kurs: number;
}) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, portal, next: nextPath }),
      });
      const data = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(data.error || 'Gagal masuk. Periksa kembali kredensial Anda.');
        return;
      }
      router.push(data.redirectTo || (portal === 'admin' ? '/admin' : '/'));
      router.refresh();
    } catch {
      setError('Tidak dapat terhubung ke server. Pastikan server lokal dan MySQL XAMPP berjalan.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell isAdminPortal={portal === 'admin'} settings={settings} kurs={kurs}>
      <form className="stack-md" onSubmit={onSubmit} noValidate>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`tag ${portal === 'admin' ? 'tag--emerald' : ''}`}>
            {portal === 'admin' ? (
              <>
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                Portal Admin & Super Admin
              </>
            ) : (
              'Portal Evaluasi User'
            )}
          </span>
          {portal === 'admin' ? (
            <Link href="/login" className="btn btn--ghost btn--sm">
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Portal User
            </Link>
          ) : (
            <Link href="/admin/login" className="btn btn--apricot btn--sm">
              <Shield className="w-3.5 h-3.5" aria-hidden="true" /> Portal Admin
            </Link>
          )}
        </div>

        <div className="stack-xs">
          <h1>{portal === 'admin' ? 'Masuk ke Panel Admin' : 'Selamat datang kembali'}</h1>
          <p className="text-sm text-muted">
            {portal === 'admin'
              ? 'Khusus pengelola dataset SPK. Akun User standar ditolak otomatis oleh server pada jalur ini.'
              : 'Masuk untuk meninjau peringkat 15 sistem ERP, membandingkan utilitas, dan menjalankan simulasi bobot.'}
          </p>
        </div>

        {/* Quick-Fill Demo Credentials Box */}
        <div className="pharmacy-label stack-xs">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-2">
              <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              Akses cepat akun demo presentasi
            </span>
          </div>
          {portal === 'user' ? (
            <button
              type="button"
              onClick={() => {
                setIdentifier('manajer.pabrik');
                setPassword('Manufaktur2026');
              }}
              className="btn btn--quiet btn--sm w-full justify-between whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <KeyRound className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                Demo User
              </span>
              <span className="num text-muted whitespace-nowrap">manajer.pabrik</span>
            </button>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIdentifier('superadmin');
                  setPassword('SuperAdmin#2026');
                }}
                className="btn btn--quiet btn--sm"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber" aria-hidden="true" />
                Demo Super Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setIdentifier('admin.erp');
                  setPassword('AdminErp#2026');
                }}
                className="btn btn--quiet btn--sm"
              >
                <KeyRound className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                Demo Admin
              </button>
            </div>
          )}
        </div>

        {error ? (
          <div role="alert" className="pane-danger p-sm text-xs text-error font-medium">
            {error}
          </div>
        ) : null}

        <div className="stack-sm">
          <div>
            <label htmlFor="login-identifier" className="field-label">
              {portal === 'admin' ? 'Email atau username pengelola' : 'Email atau username'}
            </label>
            <input
              id="login-identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={portal === 'admin' ? 'superadmin@spk-erp.local' : 'manajer.pabrik'}
              className="inp"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="field-label" style={{ margin: 0 }}>
                Password
              </label>
              <Link
                href="/lupa-password"
                className={portal === 'admin' ? 'link-apricot text-xs' : 'link-inline text-xs'}
              >
                Lupa password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                name="password"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="inp"
                style={{ paddingRight: 44 }}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label="Tampilkan atau sembunyikan password"
                className="pass-toggle"
              >
                {showPass ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="btn btn--primary btn--touch w-full mt-1"
          >
            {submitting
              ? 'Memverifikasi kredensial...'
              : portal === 'admin'
                ? 'Masuk ke Panel Admin'
                : 'Masuk sebagai User'}
          </button>
        </div>

        {portal === 'user' ? (
          <div className="hairline-t pt-4 text-center text-xs text-muted">
            {settings.publicRegisterEnabled ? (
              <span>
                Belum memiliki akun evaluasi?{' '}
                <Link href="/register" className="link-inline">
                  Daftar akun baru
                </Link>
              </span>
            ) : (
              <span>Pendaftaran publik sedang ditutup oleh Super Admin.</span>
            )}
          </div>
        ) : null}
      </form>
    </AuthShell>
  );
}

export function RegisterFormView({ settings, kurs }: { settings: SiteSettings; kurs: number }) {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const hasLen = password.length >= 8;
  const hasAlpha = /[A-Za-z]/.test(password);
  const hasNum = /[0-9]/.test(password);
  const pwOk = hasLen && hasAlpha && hasNum;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, username, email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Pendaftaran gagal.');
        return;
      }
      router.push('/login');
      router.refresh();
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell settings={settings} kurs={kurs}>
      {!settings.publicRegisterEnabled ? (
        <div className="stack-md">
          <h1>Pendaftaran publik ditutup</h1>
          <p className="text-sm text-ink-2">
            Akses registrasi mandiri dinonaktifkan oleh Super Admin. Hubungi pengelola untuk pembuatan akun baru.
          </p>
          <Link href="/login" className="btn btn--primary btn--touch w-full">
            Kembali ke login User
          </Link>
        </div>
      ) : (
        <form className="stack-md" onSubmit={onSubmit} noValidate>
          <div className="stack-xs">
            <h1>Daftar akun User</h1>
            <p className="text-sm text-muted">
              Registrasi mandiri otomatis memberikan peran User untuk mengakses dashboard evaluasi ERP.
            </p>
          </div>

          {error ? (
            <div role="alert" className="pane-danger p-sm text-xs text-error font-medium">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg-name" className="field-label">
                Nama lengkap
              </label>
              <input
                id="reg-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
                placeholder="Nama lengkap Anda"
                required
                className="inp"
              />
            </div>
            <div>
              <label htmlFor="reg-user" className="field-label">
                Username
              </label>
              <input
                id="reg-user"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                placeholder="nama.pengguna"
                required
                className="inp num"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="field-label">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="nama@perusahaan.co.id"
              required
              className="inp"
            />
          </div>

          <div>
            <label htmlFor="reg-pass" className="field-label">
              Password baru
            </label>
            <input
              id="reg-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Minimal 8 karakter, kombinasi huruf & angka"
              required
              className="inp"
            />
            <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
              <span className={`tag ${hasLen ? 'tag--emerald' : ''}`}>
                {hasLen ? <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> : null} ≥ 8 karakter
              </span>
              <span className={`tag ${hasAlpha ? 'tag--emerald' : ''}`}>
                {hasAlpha ? <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> : null} Memuat huruf
              </span>
              <span className={`tag ${hasNum ? 'tag--emerald' : ''}`}>
                {hasNum ? <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> : null} Memuat angka
              </span>
            </div>
            <p className="sr-only">
              {pwOk
                ? 'Syarat panjang minimal dan kombinasi huruf serta angka terpenuhi.'
                : 'Gunakan minimal 8 karakter yang memuat huruf dan angka.'}
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="btn btn--primary btn--touch w-full"
          >
            {submitting ? 'Mendaftarkan akun...' : 'Buat akun User'}
          </button>

          <p className="text-xs text-center text-muted hairline-t pt-4">
            Sudah memiliki akun?{' '}
            <Link href="/login" className="link-inline">
              Masuk di sini
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

export function ForgotPasswordView({ settings, kurs }: { settings: SiteSettings; kurs: number }) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [devUrl, setDevUrl] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setDevUrl('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { error?: string; message?: string; devResetUrl?: string };
      if (!res.ok) {
        setError(data.error || 'Permintaan gagal diproses.');
        return;
      }
      setMessage(data.message || 'Permintaan reset password diproses.');
      if (data.devResetUrl) setDevUrl(data.devResetUrl);
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell settings={settings} kurs={kurs}>
      <form className="stack-md" onSubmit={onSubmit} noValidate>
        <div className="stack-xs">
          <h1>Reset password</h1>
          <p className="text-sm text-muted">
            Pemulihan akun: masukkan email terdaftar. Tautan reset berlaku selama 15 menit dan hanya dapat digunakan satu kali.
          </p>
        </div>

        <div className="pane-subtle p-sm text-xs text-ink-2 leading-relaxed">
          Pada lingkungan localhost XAMPP tanpa server SMTP, tautan reset dicetak langsung di bawah atau di terminal server development.
        </div>

        {error ? (
          <div role="alert" className="pane-danger p-sm text-xs text-error font-medium">
            {error}
          </div>
        ) : null}
        {message ? (
          <div role="status" className="pane-info p-sm stack-xs text-xs">
            <p className="text-accent font-medium">{message}</p>
            {devUrl ? (
              <p className="text-ink-2 break-all">
                Tautan pengembangan lokal:{' '}
                <Link href={devUrl.replace(/^https?:\/\/[^/]+/, '')} className="link-inline">
                  Buka halaman atur ulang password
                </Link>
              </p>
            ) : null}
          </div>
        ) : null}

        <div>
          <label htmlFor="fp-email" className="field-label">
            Email akun terdaftar
          </label>
          <input
            id="fp-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="nama@perusahaan.co.id"
            required
            className="inp"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="btn btn--primary btn--touch w-full"
        >
          {submitting ? 'Memproses...' : 'Kirim tautan reset'}
        </button>

        <Link href="/login" className="btn btn--ghost btn--sm w-full">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Kembali ke login User
        </Link>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordView({
  initialToken,
  settings,
  kurs,
}: {
  initialToken: string;
  settings: SiteSettings;
  kurs: number;
}) {
  const router = useRouter();
  const [token, setToken] = useState(initialToken);
  const [pw1, setPw1] = useState('');
  const [pw2, setPw2] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (pw1 !== pw2) {
      setError('Konfirmasi password baru tidak sama.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: pw1 }),
      });
      const data = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(data.error || 'Gagal memperbarui password.');
        return;
      }
      router.push(data.redirectTo || '/login');
      router.refresh();
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell settings={settings} kurs={kurs}>
      <form className="stack-md" onSubmit={onSubmit} noValidate>
        <div className="stack-xs">
          <h1>Tetapkan password baru</h1>
          <p className="text-sm text-muted">
            Demi keamanan akun, menyimpan password baru akan otomatis memutus seluruh sesi login lama di perangkat lain.
          </p>
        </div>

        {error ? (
          <div role="alert" className="pane-danger p-sm text-xs text-error font-medium">
            {error}
          </div>
        ) : null}

        {!initialToken ? (
          <div>
            <label htmlFor="rp-token" className="field-label">
              Token reset
            </label>
            <input
              id="rp-token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
              className="inp num"
            />
          </div>
        ) : null}

        <div>
          <label htmlFor="rp-1" className="field-label">
            Password baru
          </label>
          <input
            id="rp-1"
            type="password"
            value={pw1}
            onChange={(e) => setPw1(e.target.value)}
            autoComplete="new-password"
            placeholder="Minimal 8 karakter, huruf & angka"
            required
            className="inp"
          />
        </div>
        <div>
          <label htmlFor="rp-2" className="field-label">
            Ulangi password baru
          </label>
          <input
            id="rp-2"
            type="password"
            value={pw2}
            onChange={(e) => setPw2(e.target.value)}
            autoComplete="new-password"
            placeholder="Ketik ulang password baru"
            required
            className="inp"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="btn btn--primary btn--touch w-full"
        >
          {submitting ? 'Menyimpan...' : 'Simpan password baru'}
        </button>
      </form>
    </AuthShell>
  );
}
