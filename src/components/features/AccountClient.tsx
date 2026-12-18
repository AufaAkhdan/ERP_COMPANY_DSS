'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, Laptop, Save } from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import type { AuthUser, UserSessionRow } from '@/lib/types';

interface AccountClientProps {
  user: AuthUser;
  sessions: UserSessionRow[];
}

export function AccountClient({ user, sessions }: AccountClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [fullName, setFullName] = useState(user.fullName);
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const initials = user.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          username,
          email,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan perubahan akun.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      notify('Profil akun berhasil diperbarui.', 'success');
      router.refresh();
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  }

  async function revokeSession(id: string) {
    const res = await fetch(`/api/auth/sessions/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      notify('Gagal memutus sesi perangkat.', 'danger');
      return;
    }
    notify('Sesi perangkat berhasil dihentikan.', 'success');
    router.refresh();
  }

  return (
    <div className="stack-lg" style={{ maxWidth: 780 }}>
      {/* Profile Hero Card */}
      <section className="pane-glass p-lg flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span
            className="inline-flex items-center justify-center rounded-xl overflow-hidden text-lg font-medium shrink-0 num"
            style={{
              width: 64,
              height: 64,
              background: 'var(--color-accent-soft)',
              color: 'var(--color-accent-deep)',
              border: 'var(--rule-hair) solid var(--color-rule)',
            }}
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={`Foto profil ${user.fullName}`}
                width={64}
                height={64}
                className="avatar-img"
              />
            ) : (
              initials || 'U'
            )}
          </span>
          <div className="stack-3xs">
            <h1>{user.fullName}</h1>
            <p className="text-sm text-muted">Pengaturan akun dan sesi</p>
            <p className="text-xs text-muted num">
              @{user.username}, {user.email}
            </p>
          </div>
        </div>
        <span className={`tag ${user.role === 'admin' ? 'tag--emerald' : ''}`}>
          {user.roleName}
        </span>
      </section>

      <form className="pane-glass p-lg stack-md" onSubmit={onSubmit} noValidate>
        <h2>Identitas Profil</h2>
        {error ? (
          <div role="alert" className="pane-danger p-sm text-xs text-error font-medium">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="ac-name" className="field-label">
              Nama lengkap
            </label>
            <input
              id="ac-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="inp"
            />
          </div>
          <div>
            <label htmlFor="ac-user" className="field-label">
              Username
            </label>
            <input
              id="ac-user"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="inp num"
            />
          </div>
        </div>

        <div>
          <label htmlFor="ac-email" className="field-label">
            Email
          </label>
          <input
            id="ac-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="inp"
          />
        </div>

        <div className="pane-subtle p-md stack-sm">
          <h3 className="text-sm inline-flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-accent" aria-hidden="true" />
            Ganti Password (Opsional)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ac-oldpw" className="field-label">
                Password saat ini
              </label>
              <input
                id="ac-oldpw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                className="inp"
              />
            </div>
            <div>
              <label htmlFor="ac-newpw" className="field-label">
                Password baru
              </label>
              <input
                id="ac-newpw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="Min. 8 karakter, huruf & angka"
                className="inp"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            aria-busy={saving}
            className="btn btn--primary"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {saving ? 'Menyimpan...' : 'Simpan profil'}
          </button>
        </div>
      </form>

      <section className="pane-glass overflow-hidden">
        <div
          className="p-md sm:px-6 hairline-b flex items-center justify-between gap-2"
          style={{ background: 'var(--color-surface-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <Laptop className="w-4 h-4 text-accent" aria-hidden="true" />
            <h2>Sesi Perangkat Aktif</h2>
          </div>
          <span className="tag tag--blue num">{sessions.length} sesi</span>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Portal</th>
                <th>Alamat IP</th>
                <th>Perangkat / Browser</th>
                <th className="text-right">Status / Aksi</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td>
                    <span
                      className={`tag ${
                        s.portal === 'admin' ? 'tag--amber' : 'tag--blue'
                      }`}
                    >
                      {s.portal === 'admin' ? 'Portal Admin' : 'Portal User'}
                    </span>
                  </td>
                  <td className="num text-xs text-muted">{s.ipAddress}</td>
                  <td className="text-xs text-ink-2 truncate" style={{ maxWidth: 260 }}>
                    {s.userAgent || 'Browser lokal'}
                  </td>
                  <td className="text-right">
                    {s.isCurrent ? (
                      <span className="tag tag--emerald">Sesi saat ini</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => revokeSession(s.id)}
                        className="btn btn--danger btn--sm"
                      >
                        Putus sesi
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
