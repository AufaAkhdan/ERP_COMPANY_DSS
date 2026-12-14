'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Shield,
  User,
} from 'lucide-react';
import type { SiteSettings } from '@/lib/types';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

interface AuthShellProps {
  isAdminPortal?: boolean;
  settings: SiteSettings;
  kurs?: number;
  footerSwitch?: React.ReactNode;
  children: React.ReactNode;
}

function AuthShell({
  isAdminPortal = false,
  settings,
  footerSwitch,
  children,
}: AuthShellProps) {
  return (
    <main id="main-content" className="auth-page">
      <div className="auth-corner">
        <ThemeToggle />
      </div>

      <section className="auth-center" aria-labelledby="auth-heading">
        <div className="auth-brand">
          <span className="auth-brand-mark">
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="7" height="7" rx="1.5" />
              <rect x="14" y="4" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <path d="M14 17.5h7M17.5 14v7" />
            </svg>
          </span>
          <span className="auth-brand-title">ERP·SMART</span>
        </div>

        <div className={`auth-dose-card ${isAdminPortal ? 'auth-dose-card--admin' : ''}`}>
          {children}
        </div>

        {footerSwitch ? <div className="auth-switch-line">{footerSwitch}</div> : null}
      </section>

      <footer className="auth-foot">{settings.academicFooter}</footer>
    </main>
  );
}

function FieldHelp({ id, message }: { id: string; message?: string }) {
  return (
    <p
      id={id}
      className={`auth-field-help ${message ? 'auth-field-help--invalid' : ''}`}
      aria-live="polite"
    >
      {message ? (
        <>
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </>
      ) : null}
    </p>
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
  const [touched, setTouched] = useState<{ id?: boolean; pw?: boolean }>({});

  const idRef = useRef<HTMLInputElement | null>(null);
  const pwRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = portal === 'admin';
  const idErr = touched.id && !identifier.trim() ? 'Kolom ini wajib diisi.' : '';
  const pwErr = touched.pw && !password.trim() ? 'Kolom ini wajib diisi.' : '';

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setTouched({ id: true, pw: true });

    if (!identifier.trim()) {
      idRef.current?.focus();
      return;
    }
    if (!password.trim()) {
      pwRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, portal, next: nextPath }),
      });
      const data = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(data.error || 'Gagal masuk. Periksa kembali akun dan password Anda.');
        return;
      }
      router.push(data.redirectTo || (isAdmin ? '/admin' : '/'));
      router.refresh();
    } catch {
      setError('Tidak dapat terhubung ke server. Pastikan server lokal dan MySQL XAMPP berjalan.');
    } finally {
      setSubmitting(false);
    }
  }

  const footerSwitch = isAdmin ? (
    <span>
      Bukan pengelola?{' '}
      <Link href="/login" className="auth-link-btn">
        Masuk sebagai user
      </Link>
    </span>
  ) : settings.publicRegisterEnabled ? (
    <span>
      Belum punya akun?{' '}
      <Link href="/register" className="auth-link-btn">
        Daftar akun baru
      </Link>
    </span>
  ) : (
    <span>Pendaftaran publik sedang ditutup oleh Super Admin.</span>
  );

  return (
    <AuthShell isAdminPortal={isAdmin} settings={settings} kurs={kurs} footerSwitch={footerSwitch}>
      <nav className="auth-portal-switch" aria-label="Pilih portal masuk">
        <Link
          href="/login"
          className="auth-portal-tab"
          aria-current={!isAdmin ? 'page' : undefined}
        >
          <User className="w-4 h-4" aria-hidden="true" />
          <span>Portal User</span>
        </Link>
        <Link
          href="/admin/login"
          className="auth-portal-tab"
          aria-current={isAdmin ? 'page' : undefined}
        >
          <Shield className="w-4 h-4" aria-hidden="true" />
          <span>Portal Admin</span>
        </Link>
      </nav>

      <div className="auth-head-row">
        <div className="auth-head-copy">
          <h1 id="auth-heading">{isAdmin ? 'Masuk panel admin' : 'Masuk'}</h1>
          <p className="auth-sub-copy">
            {isAdmin
              ? 'Khusus akun dengan peran Admin atau Super Admin.'
              : 'Evaluasi peringkat 15 sistem ERP manufaktur.'}
          </p>
        </div>
        {isAdmin ? <span className="stamp">Pengelola</span> : null}
      </div>

      {error ? (
        <div role="alert" className="auth-notice">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-ink" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <div className="auth-field">
          <label htmlFor="login-identifier" className="field-label" style={{ margin: 0 }}>
            {isAdmin ? 'Email atau username pengelola' : 'Email atau username'}{' '}
            <span className="auth-req">(wajib)</span>
          </label>
          <div className="auth-inp-box">
            <span className="auth-inp-icon" aria-hidden="true">
              <User className="w-4 h-4" />
            </span>
            <input
              ref={idRef}
              id="login-identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              required
              aria-required="true"
              aria-invalid={Boolean(idErr)}
              aria-describedby="login-id-help"
              disabled={submitting}
              value={identifier}
              onBlur={() => setTouched((prev) => ({ ...prev, id: true }))}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={isAdmin ? 'superadmin@spk-erp.local' : 'manajer.pabrik'}
              className="auth-inp auth-inp--icon"
            />
          </div>
          <FieldHelp id="login-id-help" message={idErr} />
        </div>

        <div className="auth-field">
          <div className="auth-field-top">
            <label htmlFor="login-password" className="field-label" style={{ margin: 0 }}>
              Password <span className="auth-req">(wajib)</span>
            </label>
            <Link href="/lupa-password" className="auth-link-btn">
              Lupa password?
            </Link>
          </div>
          <div className="auth-inp-box">
            <span className="auth-inp-icon" aria-hidden="true">
              <Lock className="w-4 h-4" />
            </span>
            <input
              ref={pwRef}
              id="login-password"
              name="password"
              type={showPass ? 'text' : 'password'}
              autoComplete="current-password"
              required
              aria-required="true"
              aria-invalid={Boolean(pwErr)}
              aria-describedby="login-pw-help"
              disabled={submitting}
              value={password}
              onBlur={() => setTouched((prev) => ({ ...prev, pw: true }))}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="auth-inp auth-inp--icon auth-inp--pw"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              disabled={submitting}
              aria-pressed={showPass}
              aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'}
              className="auth-pw-btn"
            >
              {showPass ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <FieldHelp id="login-pw-help" message={pwErr} />
        </div>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="btn btn--primary btn--touch w-full"
        >
          {submitting ? (
            <span className="auth-spinner keep-motion" aria-hidden="true" />
          ) : null}
          <span>
            {submitting
              ? 'Memverifikasi...'
              : isAdmin
                ? 'Masuk ke panel admin'
                : 'Masuk'}
          </span>
          {!submitting ? <ArrowRight className="w-4 h-4" aria-hidden="true" /> : null}
        </button>
      </form>

      <div className="auth-ticket-stub">
        <span className="auth-stub-label">Akun demo</span>
        {portal === 'user' ? (
          <div className="auth-stub-pills">
            <button
              type="button"
              disabled={submitting}
              onClick={() => { setIdentifier('manajer.pabrik'); setPassword('Manufaktur2026'); }}
              className={`auth-pill-key ${identifier === 'manajer.pabrik' ? 'auth-pill-key--done' : ''}`}
            >
              manajer.pabrik
            </button>
          </div>
        ) : (
          <div className="auth-stub-pills">
            <button
              type="button"
              disabled={submitting}
              onClick={() => { setIdentifier('superadmin'); setPassword('SuperAdmin#2026'); }}
              className={`auth-pill-key ${identifier === 'superadmin' ? 'auth-pill-key--done' : ''}`}
            >
              superadmin
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => { setIdentifier('admin.erp'); setPassword('AdminErp#2026'); }}
              className={`auth-pill-key ${identifier === 'admin.erp' ? 'auth-pill-key--done' : ''}`}
            >
              admin.erp
            </button>
          </div>
        )}
      </div>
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
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const nameRef = useRef<HTMLInputElement | null>(null);
  const userRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const passRef = useRef<HTMLInputElement | null>(null);

  const hasLen = password.length >= 8;
  const hasAlpha = /[A-Za-z]/.test(password);
  const hasNum = /[0-9]/.test(password);
  const pwOk = hasLen && hasAlpha && hasNum;
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const nameErr = touched.name && !fullName.trim() ? 'Kolom ini wajib diisi.' : '';
  const userErr = touched.user && !username.trim() ? 'Kolom ini wajib diisi.' : '';
  const emailErr =
    touched.email && !email.trim()
      ? 'Kolom ini wajib diisi.'
      : touched.email && !emailValid
        ? 'Tulis alamat email lengkap seperti nama@domain.id.'
        : '';
  const passErr =
    touched.pass && !password
      ? 'Kolom ini wajib diisi.'
      : touched.pass && !pwOk
        ? 'Gunakan minimal 8 karakter kombinasi huruf dan angka.'
        : '';

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setTouched({ name: true, user: true, email: true, pass: true });

    if (!fullName.trim()) {
      nameRef.current?.focus();
      return;
    }
    if (!username.trim()) {
      userRef.current?.focus();
      return;
    }
    if (!email.trim() || !emailValid) {
      emailRef.current?.focus();
      return;
    }
    if (!pwOk) {
      passRef.current?.focus();
      return;
    }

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
    <AuthShell
      settings={settings}
      kurs={kurs}
      footerSwitch={
        <span>
          Sudah punya akun?{' '}
          <Link href="/login" className="auth-link-btn">
            Masuk di sini
          </Link>
        </span>
      }
    >
      {!settings.publicRegisterEnabled ? (
        <div className="stack-md">
          <div className="auth-head-copy">
            <h1 id="auth-heading">Pendaftaran publik ditutup</h1>
            <p className="auth-sub-copy">
              Akses registrasi mandiri dinonaktifkan oleh Super Admin. Hubungi pengelola untuk pembuatan akun baru.
            </p>
          </div>
          <Link href="/login" className="btn btn--primary btn--touch w-full">
            Kembali ke login user
          </Link>
        </div>
      ) : (
        <>
          <div className="auth-head-copy">
            <h1 id="auth-heading">Buat akun baru</h1>
            <p className="auth-sub-copy">
              Akun baru langsung mendapat akses evaluasi dan simulasi ERP.
            </p>
          </div>

          {error ? (
            <div role="alert" className="auth-notice">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-ink" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <form className="auth-form" onSubmit={onSubmit} noValidate>
            <div className="auth-grid-2">
              <div className="auth-field">
                <label htmlFor="reg-name" className="field-label" style={{ margin: 0 }}>
                  Nama lengkap <span className="auth-req">(wajib)</span>
                </label>
                <input
                  ref={nameRef}
                  id="reg-name"
                  name="fullName"
                  type="text"
                  value={fullName}
                  disabled={submitting}
                  onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  placeholder="Aufa Akhdan"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(nameErr)}
                  aria-describedby="reg-name-help"
                  className="auth-inp"
                />
                <FieldHelp id="reg-name-help" message={nameErr} />
              </div>

              <div className="auth-field">
                <label htmlFor="reg-user" className="field-label" style={{ margin: 0 }}>
                  Username <span className="auth-req">(wajib)</span>
                </label>
                <input
                  ref={userRef}
                  id="reg-user"
                  name="username"
                  type="text"
                  value={username}
                  disabled={submitting}
                  onBlur={() => setTouched((prev) => ({ ...prev, user: true }))}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="aufa.erp"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(userErr)}
                  aria-describedby="reg-user-help"
                  className="auth-inp"
                />
                <FieldHelp id="reg-user-help" message={userErr} />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="reg-email" className="field-label" style={{ margin: 0 }}>
                Email <span className="auth-req">(wajib)</span>
              </label>
              <input
                ref={emailRef}
                id="reg-email"
                name="email"
                type="email"
                value={email}
                disabled={submitting}
                onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="aufa@kampus.ac.id"
                required
                aria-required="true"
                aria-invalid={Boolean(emailErr)}
                aria-describedby="reg-email-help"
                className="auth-inp"
              />
              <FieldHelp id="reg-email-help" message={emailErr} />
            </div>

            <div className="auth-field">
              <label htmlFor="reg-pass" className="field-label" style={{ margin: 0 }}>
                Password baru <span className="auth-req">(wajib)</span>
              </label>
              <input
                ref={passRef}
                id="reg-pass"
                name="newPassword"
                type="password"
                value={password}
                disabled={submitting}
                onBlur={() => setTouched((prev) => ({ ...prev, pass: true }))}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="••••••••"
                required
                aria-required="true"
                aria-invalid={Boolean(passErr)}
                aria-describedby="reg-pass-help"
                className="auth-inp"
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <span className={`tag ${hasLen ? 'tag--emerald' : ''}`}>
                  {hasLen ? <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> : null} 8+ karakter
                </span>
                <span className={`tag ${hasAlpha && hasNum ? 'tag--emerald' : ''}`}>
                  {hasAlpha && hasNum ? (
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  ) : null}{' '}
                  Huruf & angka
                </span>
              </div>
              <FieldHelp id="reg-pass-help" message={passErr} />
            </div>

            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className="btn btn--primary btn--touch w-full"
            >
              {submitting ? (
                <span className="auth-spinner keep-motion" aria-hidden="true" />
              ) : null}
              <span>{submitting ? 'Mendaftarkan akun...' : 'Buat akun user'}</span>
            </button>
          </form>
        </>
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
  const [touched, setTouched] = useState(false);

  const emailRef = useRef<HTMLInputElement | null>(null);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const emailErr =
    touched && !email.trim()
      ? 'Kolom ini wajib diisi.'
      : touched && !emailValid
        ? 'Tulis alamat email lengkap seperti nama@domain.id.'
        : '';

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setDevUrl('');
    setTouched(true);

    if (!email.trim() || !emailValid) {
      emailRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        devResetUrl?: string;
      };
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
    <AuthShell
      settings={settings}
      kurs={kurs}
      footerSwitch={
        <span>
          Ingat password Anda?{' '}
          <Link href="/login" className="auth-link-btn">
            Kembali ke login
          </Link>
        </span>
      }
    >
      <div className="auth-head-copy">
        <h1 id="auth-heading">Atur ulang password</h1>
        <p className="auth-sub-copy">
          Tautan reset berlaku 15 menit (dicetak langsung pada lingkungan lokal).
        </p>
      </div>

      {error ? (
        <div role="alert" className="auth-notice">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-ink" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {message ? (
        <div role="status" className="auth-notice auth-notice--mint">
          <div className="stack-xs">
            <p className="text-accent font-medium">{message}</p>
            {devUrl ? (
              <p className="text-ink-2 break-all">
                Tautan lokal:{' '}
                <Link href={devUrl.replace(/^https?:\/\/[^/]+/, '')} className="auth-link-btn">
                  Buka halaman atur ulang password
                </Link>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <div className="auth-field">
          <label htmlFor="fp-email" className="field-label" style={{ margin: 0 }}>
            Email terdaftar <span className="auth-req">(wajib)</span>
          </label>
          <input
            ref={emailRef}
            id="fp-email"
            name="email"
            type="email"
            value={email}
            disabled={submitting}
            onBlur={() => setTouched(true)}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="nama@perusahaan.co.id"
            required
            aria-required="true"
            aria-invalid={Boolean(emailErr)}
            aria-describedby="fp-email-help"
            className="auth-inp"
          />
          <FieldHelp id="fp-email-help" message={emailErr} />
        </div>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="btn btn--primary btn--touch w-full"
        >
          {submitting ? (
            <span className="auth-spinner keep-motion" aria-hidden="true" />
          ) : null}
          <span>{submitting ? 'Memproses...' : 'Kirim tautan reset'}</span>
        </button>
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
  const [touched, setTouched] = useState<{ tok?: boolean; p1?: boolean; p2?: boolean }>({});

  const tokRef = useRef<HTMLInputElement | null>(null);
  const p1Ref = useRef<HTMLInputElement | null>(null);
  const p2Ref = useRef<HTMLInputElement | null>(null);

  const pw1Valid = pw1.length >= 8 && /[A-Za-z]/.test(pw1) && /[0-9]/.test(pw1);
  const tokErr = !initialToken && touched.tok && !token.trim() ? 'Token wajib diisi.' : '';
  const pw1Err =
    touched.p1 && !pw1
      ? 'Kolom ini wajib diisi.'
      : touched.p1 && !pw1Valid
        ? 'Gunakan minimal 8 karakter kombinasi huruf dan angka.'
        : '';
  const pw2Err =
    touched.p2 && !pw2
      ? 'Kolom ini wajib diisi.'
      : touched.p2 && pw1 !== pw2
        ? 'Konfirmasi password baru tidak sama.'
        : '';

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setTouched({ tok: true, p1: true, p2: true });

    if (!initialToken && !token.trim()) {
      tokRef.current?.focus();
      return;
    }
    if (!pw1Valid) {
      p1Ref.current?.focus();
      return;
    }
    if (pw1 !== pw2) {
      p2Ref.current?.focus();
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
    <AuthShell
      settings={settings}
      kurs={kurs}
      footerSwitch={
        <Link href="/login" className="auth-link-btn">
          Kembali ke login
        </Link>
      }
    >
      <div className="auth-head-copy">
        <h1 id="auth-heading">Tetapkan password baru</h1>
        <p className="auth-sub-copy">
          Menyimpan password baru otomatis memutus seluruh sesi lama di perangkat lain.
        </p>
      </div>

      {error ? (
        <div role="alert" className="auth-notice">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-ink" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <form className="auth-form" onSubmit={onSubmit} noValidate>
        {!initialToken ? (
          <div className="auth-field">
            <label htmlFor="rp-token" className="field-label" style={{ margin: 0 }}>
              Token reset <span className="auth-req">(wajib)</span>
            </label>
            <input
              ref={tokRef}
              id="rp-token"
              name="token"
              type="text"
              value={token}
              disabled={submitting}
              onBlur={() => setTouched((prev) => ({ ...prev, tok: true }))}
              onChange={(e) => setToken(e.target.value)}
              required
              aria-required="true"
              aria-invalid={Boolean(tokErr)}
              aria-describedby="rp-token-help"
              className="auth-inp num"
            />
            <FieldHelp id="rp-token-help" message={tokErr} />
          </div>
        ) : null}

        <div className="auth-field">
          <label htmlFor="rp-1" className="field-label" style={{ margin: 0 }}>
            Password baru <span className="auth-req">(wajib)</span>
          </label>
          <input
            ref={p1Ref}
            id="rp-1"
            name="newPassword"
            type="password"
            value={pw1}
            disabled={submitting}
            onBlur={() => setTouched((prev) => ({ ...prev, p1: true }))}
            onChange={(e) => setPw1(e.target.value)}
            autoComplete="new-password"
            placeholder="••••••••"
            required
            aria-required="true"
            aria-invalid={Boolean(pw1Err)}
            aria-describedby="rp-1-help"
            className="auth-inp"
          />
          <FieldHelp id="rp-1-help" message={pw1Err} />
        </div>

        <div className="auth-field">
          <label htmlFor="rp-2" className="field-label" style={{ margin: 0 }}>
            Ulangi password baru <span className="auth-req">(wajib)</span>
          </label>
          <input
            ref={p2Ref}
            id="rp-2"
            name="confirmPassword"
            type="password"
            value={pw2}
            disabled={submitting}
            onBlur={() => setTouched((prev) => ({ ...prev, p2: true }))}
            onChange={(e) => setPw2(e.target.value)}
            autoComplete="new-password"
            placeholder="••••••••"
            required
            aria-required="true"
            aria-invalid={Boolean(pw2Err)}
            aria-describedby="rp-2-help"
            className="auth-inp"
          />
          <FieldHelp id="rp-2-help" message={pw2Err} />
        </div>

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="btn btn--primary btn--touch w-full"
        >
          {submitting ? (
            <span className="auth-spinner keep-motion" aria-hidden="true" />
          ) : null}
          <span>{submitting ? 'Menyimpan...' : 'Simpan password baru'}</span>
        </button>
      </form>
    </AuthShell>
  );
}
