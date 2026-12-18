'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Boxes,
  Calculator,
  CalendarRange,
  ChevronDown,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  SlidersHorizontal,
  UserCog,
  X,
} from 'lucide-react';
import type { AuthUser, EvaluationPeriod } from '@/lib/types';
import { ThemeToggle } from './ThemeToggle';

interface TopNavProps {
  user: AuthUser;
  dbOk: boolean;
  dbName: string;
  kurs: number;
  altCount: number;
  critCount: number;
  period: EvaluationPeriod;
  periods: EvaluationPeriod[];
}

const NAV_ITEMS = [
  { href: '/', label: 'Ringkasan', icon: LayoutDashboard },
  { href: '/alternatif', label: 'Alternatif', icon: Boxes },
  { href: '/kriteria', label: 'Kriteria', icon: SlidersHorizontal },
  { href: '/perhitungan', label: 'Perhitungan', icon: Calculator },
  { href: '/sensitivitas', label: 'Sensitivitas', icon: Activity },
];

function periodStatusLabel(status: EvaluationPeriod['status']): string {
  if (status === 'active') return 'Aktif';
  if (status === 'closed') return 'Selesai';
  return 'Draf';
}

export function TopNav({
  user,
  dbOk,
  dbName,
  kurs,
  altCount,
  critCount,
  period,
  periods,
}: TopNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [periodOpen, setPeriodOpen] = useState(false);
  const [dbOpen, setDbOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [switchingPeriod, setSwitchingPeriod] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const periodMenuRef = useRef<HTMLDivElement | null>(null);
  const dbMenuRef = useRef<HTMLDivElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  const isManager = user.role === 'admin';
  const inAdmin = pathname.startsWith('/admin');
  const initials = user.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPeriodOpen(false);
        setDbOpen(false);
        setUserOpen(false);
        setMobileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (periodMenuRef.current && !periodMenuRef.current.contains(target)) {
        setPeriodOpen(false);
      }
      if (dbMenuRef.current && !dbMenuRef.current.contains(target)) {
        setDbOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  async function selectPeriod(periodId: number) {
    if (periodId === period.id) {
      setPeriodOpen(false);
      setMobileOpen(false);
      return;
    }
    setSwitchingPeriod(true);
    try {
      await fetch('/api/periods/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periodId }),
      });
      setPeriodOpen(false);
      setMobileOpen(false);
      if (pathname.startsWith('/alternatif/')) {
        router.push('/alternatif');
      } else {
        router.refresh();
      }
    } finally {
      setSwitchingPeriod(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      const data = (await res.json()) as { redirectTo?: string };
      router.push(data.redirectTo || '/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="app-nav">
      <div className="app-nav-inner">
        {/* Brand */}
        <Link href="/" className="brand-btn" aria-label="Beranda ERP·SMART">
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
          <span className="flex flex-col leading-none">
            <span className="brand-name">ERP·SMART</span>
            <span className="hidden 2xl:block text-xs font-medium text-muted mt-0.5">
              Evaluasi Multi-Kriteria
            </span>
          </span>
        </Link>

        {/* Primary Pill Nav (single responsive track; icons shown on 2xl+) */}
        <nav className="nav-pill-track" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="w-3.5 h-3.5 nav-link-icon" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Period Switcher Popover */}
          <div className="relative hidden md:block" ref={periodMenuRef}>
            <button
              type="button"
              disabled={switchingPeriod}
              onClick={() => {
                setPeriodOpen((prev) => !prev);
                setDbOpen(false);
                setUserOpen(false);
              }}
              className={`period-trigger ${period.status !== 'active' ? 'is-archive' : ''}`}
              aria-expanded={periodOpen}
              aria-label={`Pilih periode evaluasi (${period.code}, ${periodStatusLabel(period.status)})`}
              title={`Periode ${period.code} (${periodStatusLabel(period.status)})`}
            >
              <span className="period-dot" aria-hidden="true" />
              <span className="num">{period.code}</span>
              <span className="hidden 2xl:inline num">· {periodStatusLabel(period.status)}</span>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            {periodOpen ? (
              <div className="nav-popover stack-xs" style={{ width: 300 }}>
                <div className="flex items-center justify-between gap-2 px-2 pb-1.5 hairline-b">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                    <CalendarRange className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    Periode Evaluasi
                  </span>
                  {isManager ? (
                    <Link
                      href="/admin/periode"
                      onClick={() => setPeriodOpen(false)}
                      className="link-inline text-xs"
                    >
                      Kelola
                    </Link>
                  ) : null}
                </div>

                <div className="stack-2xs max-h-72 overflow-y-auto">
                  {periods.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={switchingPeriod}
                      onClick={() => selectPeriod(p.id)}
                      className={`period-opt ${p.id === period.id ? 'is-selected' : ''}`}
                    >
                      <span className="flex items-center justify-between gap-2 w-full">
                        <strong className="num text-xs text-ink">{p.code}</strong>
                        <span
                          className={`tag ${
                            p.status === 'active'
                              ? 'tag--emerald'
                              : p.status === 'closed'
                                ? 'tag--amber'
                                : ''
                          }`}
                        >
                          {periodStatusLabel(p.status)}
                        </span>
                      </span>
                      <span className="text-xs text-ink-2 truncate w-full">{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <ThemeToggle />

          <div className="hidden lg:flex items-center gap-1.5">
            {/* Database & Export Popover */}
            <div className="relative" ref={dbMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setDbOpen((prev) => !prev);
                  setUserOpen(false);
                  setPeriodOpen(false);
                }}
                className="btn btn--quiet btn--sm"
                aria-expanded={dbOpen}
                aria-label={dbOk ? 'Status basis data MySQL terhubung' : 'Status basis data MySQL terputus'}
              >
                <Database
                  className={`w-3.5 h-3.5 ${dbOk ? 'text-accent' : 'text-error'}`}
                  aria-hidden="true"
                />
                <span className="hidden xl:inline">{dbOk ? 'MySQL' : 'MySQL off'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
              </button>

              {dbOpen ? (
                <div className="nav-popover stack-sm" style={{ width: 320 }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                      <Database className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                      Status Basis Data Lokal
                    </span>
                    <span className={`tag ${dbOk ? 'tag--emerald' : 'tag--danger'}`}>
                      {dbOk ? 'Terhubung' : 'Terputus'}
                    </span>
                  </div>

                  <div className="pane-subtle p-sm grid grid-cols-3 gap-2 text-center text-xs">
                    <div>
                      <span className="block text-muted text-[11px]">Alternatif</span>
                      <strong className="num text-ink">{altCount} ERP</strong>
                    </div>
                    <div>
                      <span className="block text-muted text-[11px]">Kriteria</span>
                      <strong className="num text-ink">{critCount}</strong>
                    </div>
                    <div>
                      <span className="block text-muted text-[11px]">Kurs USD</span>
                      <strong className="num text-ink">Rp {kurs.toLocaleString('id-ID')}</strong>
                    </div>
                  </div>

                  <p className="text-[11px] text-muted">
                    Skema aktif: <code className="code-badge">{dbName}</code> · Periode{' '}
                    <strong className="num text-ink">{period.code}</strong>
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <a
                      href="/api/export?format=xlsx"
                      onClick={() => setDbOpen(false)}
                      className="btn btn--primary btn--sm flex-1"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" /> Unduh Excel
                    </a>
                    <a
                      href="/api/export?format=csv"
                      onClick={() => setDbOpen(false)}
                      className="btn btn--quiet btn--sm"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" /> CSV
                    </a>
                    {isManager ? (
                      <a
                        href="http://localhost/phpmyadmin"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn--quiet btn--sm"
                        title="Buka phpMyAdmin"
                      >
                        phpMyAdmin <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Admin Panel Shortcut */}
            {isManager ? (
              <Link
                href="/admin"
                className={`btn btn--sm ${inAdmin ? 'btn--primary' : 'btn--quiet'}`}
              >
                <Shield className={`w-3.5 h-3.5 ${inAdmin ? '' : 'text-accent'}`} aria-hidden="true" />
                <span>Admin</span>
              </Link>
            ) : null}

            {/* Account Dropdown */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setUserOpen((prev) => !prev);
                  setDbOpen(false);
                  setPeriodOpen(false);
                }}
                className="btn btn--quiet btn--sm"
                style={{ paddingLeft: 6 }}
                aria-expanded={userOpen}
                aria-label="Menu akun pengguna"
              >
                <span
                  className="inline-flex items-center justify-center rounded-md overflow-hidden text-xs font-medium shrink-0"
                  style={{
                    width: 24,
                    height: 24,
                    background: 'var(--color-accent-soft)',
                    color: 'var(--color-accent-text)',
                  }}
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullName}
                      width={24}
                      height={24}
                      className="avatar-img"
                    />
                  ) : (
                    initials || 'U'
                  )}
                </span>
                <span className="hidden xl:inline max-w-[92px] truncate">
                  {user.fullName.split(' ')[0]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
              </button>

              {userOpen ? (
                <div className="nav-popover stack-sm" style={{ width: 260 }}>
                  <div className="pb-2.5 hairline-b flex items-center gap-2.5">
                    <span
                      className="inline-flex items-center justify-center rounded-lg overflow-hidden text-xs font-medium shrink-0"
                      style={{
                        width: 38,
                        height: 38,
                        background: 'var(--color-accent-soft)',
                        color: 'var(--color-accent-text)',
                      }}
                    >
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.fullName}
                          width={38}
                          height={38}
                          className="avatar-img"
                        />
                      ) : (
                        initials || 'U'
                      )}
                    </span>
                    <div className="min-w-0 flex-1 stack-3xs">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-sm text-ink truncate">{user.fullName}</strong>
                        <span className={`tag ${user.role === 'admin' ? 'tag--emerald' : ''}`}>
                          {user.roleName}
                        </span>
                      </div>
                      <span className="text-xs text-muted num truncate">{user.email}</span>
                    </div>
                  </div>

                  <div className="stack-2xs">
                    <Link
                      href="/akun"
                      onClick={() => setUserOpen(false)}
                      className="admin-rail-item"
                      style={{ minHeight: 38 }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <UserCog className="w-4 h-4 text-muted" aria-hidden="true" />
                        Pengaturan Profil & Sesi
                      </span>
                    </Link>
                    {isManager ? (
                      <Link
                        href="/admin"
                        onClick={() => setUserOpen(false)}
                        className="admin-rail-item"
                        style={{ minHeight: 38 }}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Shield className="w-4 h-4 text-accent" aria-hidden="true" />
                          Buka Panel Admin
                        </span>
                      </Link>
                    ) : null}
                  </div>

                  <div className="hairline-t pt-2">
                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className="btn btn--danger btn--sm w-full"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      {loggingOut ? 'Keluar...' : 'Keluar akun'}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Mobile Controls */}
          <div className="flex lg:hidden items-center gap-2">
            <Link
              href="/akun"
              aria-label="Buka profil akun"
              className="icon-btn icon-btn--sm overflow-hidden text-xs font-medium text-accent"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  width={32}
                  height={32}
                  className="avatar-img"
                />
              ) : (
                initials || 'U'
              )}
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Buka menu navigasi"
              aria-expanded={mobileOpen}
              className="icon-btn icon-btn--sm"
            >
              {mobileOpen ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileOpen ? (
        <nav
          aria-label="Navigasi seluler"
          className="lg:hidden p-md hairline-t stack-xs"
          style={{ background: 'var(--color-paper-2)' }}
        >
          <div className="pane-subtle p-sm mb-1 stack-xs text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className={`tag ${dbOk ? 'tag--emerald' : ''}`}>
                <Database className="w-3 h-3" aria-hidden="true" />
                {dbOk ? `MySQL terhubung (${dbName})` : `MySQL terputus (${dbName})`}
              </span>
              <span className="num text-muted">
                {altCount} ERP, Rp {kurs.toLocaleString('id-ID')}
              </span>
            </div>
            <div>
              <label htmlFor="mobile-period-select" className="field-label">
                Periode evaluasi aktif
              </label>
              <select
                id="mobile-period-select"
                value={period.id}
                disabled={switchingPeriod}
                onChange={(e) => selectPeriod(Number(e.target.value))}
                className="inp num"
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name} ({periodStatusLabel(p.status)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`admin-rail-item ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  {item.label}
                </span>
              </Link>
            );
          })}

          <div className="hairline-t pt-3 mt-1 flex flex-wrap gap-2">
            {isManager ? (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="btn btn--apricot btn--touch flex-1"
              >
                <Shield className="w-4 h-4" aria-hidden="true" />
                Panel Admin
              </Link>
            ) : null}
            <a href="/api/export?format=xlsx" className="btn btn--quiet btn--touch flex-1">
              <Download className="w-4 h-4" aria-hidden="true" />
              Unduh Excel
            </a>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="btn btn--danger btn--touch w-full"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              {loggingOut ? 'Keluar...' : 'Keluar akun'}
            </button>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
