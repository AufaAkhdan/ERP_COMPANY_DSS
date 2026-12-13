'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save, ShieldCheck } from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import type { SiteSettings } from '@/lib/types';

export function AdminSettingsClient({ initial }: { initial: SiteSettings }) {
  const router = useRouter();
  const { notify } = useToast();
  const [appTitle, setAppTitle] = useState(initial.appTitle);
  const [caseStudy, setCaseStudy] = useState(initial.caseStudy);
  const [academicFooter, setAcademicFooter] = useState(initial.academicFooter);
  const [publicRegisterEnabled, setPublicRegisterEnabled] = useState(
    initial.publicRegisterEnabled,
  );
  const [userLoginMaxAttempts, setUserLoginMaxAttempts] = useState(
    String(initial.userLoginMaxAttempts),
  );
  const [adminLoginMaxAttempts, setAdminLoginMaxAttempts] = useState(
    String(initial.adminLoginMaxAttempts),
  );
  const [lockoutMinutes, setLockoutMinutes] = useState(String(initial.lockoutMinutes));
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appTitle,
          caseStudy,
          academicFooter,
          publicRegisterEnabled,
          userLoginMaxAttempts: Number(userLoginMaxAttempts),
          adminLoginMaxAttempts: Number(adminLoginMaxAttempts),
          lockoutMinutes: Number(lockoutMinutes),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || 'Gagal menyimpan pengaturan.', 'danger');
        return;
      }
      notify('Pengaturan website berhasil disimpan.', 'success');
      router.refresh();
    } catch {
      notify('Gagal terhubung ke server.', 'danger');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack-lg" style={{ maxWidth: 720 }}>
      <div className="page-header">
        <div className="stack-xs">
          <h1>Pengaturan Website</h1>
          <p className="text-sm text-muted">
            Konfigurasi global situs, identitas aplikasi, informasi studi kasus, kebijakan registrasi, dan proteksi brute-force login.
          </p>
        </div>
        <span className="tag tag--amber">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          Khusus Super Admin
        </span>
      </div>

      <form className="pane-glass p-lg stack-md" onSubmit={onSubmit}>
        <div className="stack-sm">
          <h2>Identitas Aplikasi & Akademik</h2>
          <div>
            <label htmlFor="s-title" className="field-label">
              Nama aplikasi
            </label>
            <input
              id="s-title"
              value={appTitle}
              onChange={(e) => setAppTitle(e.target.value)}
              required
              className="inp"
            />
          </div>
          <div>
            <label htmlFor="s-case" className="field-label">
              Keterangan studi kasus
            </label>
            <input
              id="s-case"
              value={caseStudy}
              onChange={(e) => setCaseStudy(e.target.value)}
              className="inp"
            />
          </div>
          <div>
            <label htmlFor="s-footer" className="field-label">
              Teks footer akademik
            </label>
            <input
              id="s-footer"
              value={academicFooter}
              onChange={(e) => setAcademicFooter(e.target.value)}
              className="inp"
            />
          </div>
        </div>

        <div className="pane-subtle p-md flex items-center justify-between gap-3">
          <div>
            <label htmlFor="s-pubreg" className="text-sm font-medium text-ink cursor-pointer">
              Izinkan pendaftaran publik (/register)
            </label>
            <p className="text-xs text-muted mt-0.5">
              Pendaftar mandiri otomatis memperoleh peran User (akses baca & simulasi).
            </p>
          </div>
          <input
            id="s-pubreg"
            type="checkbox"
            checked={publicRegisterEnabled}
            onChange={(e) => setPublicRegisterEnabled(e.target.checked)}
            style={{ width: 20, height: 20, accentColor: 'var(--color-accent)', cursor: 'pointer' }}
          />
        </div>

        <div className="hairline-t pt-4 stack-sm">
          <h2>Kebijakan Pembatas Login (Rate Limit)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="s-umax" className="field-label">
                Maks. gagal login User
              </label>
              <input
                id="s-umax"
                type="number"
                min="2"
                max="20"
                value={userLoginMaxAttempts}
                onChange={(e) => setUserLoginMaxAttempts(e.target.value)}
                className="inp num"
              />
            </div>
            <div>
              <label htmlFor="s-amax" className="field-label">
                Maks. gagal login Admin
              </label>
              <input
                id="s-amax"
                type="number"
                min="2"
                max="10"
                value={adminLoginMaxAttempts}
                onChange={(e) => setAdminLoginMaxAttempts(e.target.value)}
                className="inp num"
              />
            </div>
            <div>
              <label htmlFor="s-lock" className="field-label">
                Durasi kunci (menit)
              </label>
              <input
                id="s-lock"
                type="number"
                min="1"
                max="120"
                value={lockoutMinutes}
                onChange={(e) => setLockoutMinutes(e.target.value)}
                className="inp num"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            aria-busy={saving}
            className="btn btn--primary"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {saving ? 'Menyimpan...' : 'Simpan pengaturan'}
          </button>
        </div>
      </form>
    </div>
  );
}
