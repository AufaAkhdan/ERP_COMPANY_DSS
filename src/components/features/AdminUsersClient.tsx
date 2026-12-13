'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, Plus, Settings2, X } from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import type { AdminUserListItem, RoleSlug } from '@/lib/types';

interface AdminUsersClientProps {
  users: AdminUserListItem[];
  actorRole: RoleSlug;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}

export function AdminUsersClient({ users, actorRole }: AdminUsersClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const isSA = actorRole === 'super_admin';

  const [roleFilter, setRoleFilter] = useState<'all' | RoleSlug>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RoleSlug>('user');
  const [formErr, setFormErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Manage target modal (role / force reset password for Super Admin)
  const [manageTarget, setManageTarget] = useState<AdminUserListItem | null>(null);
  const [nextRole, setNextRole] = useState<RoleSlug>('user');
  const [resetPw, setResetPw] = useState('');

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter === 'active' && !u.isActive) return false;
      if (statusFilter === 'inactive' && u.isActive) return false;
      return true;
    });
  }, [users, roleFilter, statusFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormErr('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, username, email, password, role }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormErr(data.error || 'Gagal membuat akun.');
        return;
      }
      setCreateOpen(false);
      setFullName('');
      setUsername('');
      setEmail('');
      setPassword('');
      notify(`Akun ${username} berhasil dibuat.`, 'success');
      router.refresh();
    } catch {
      setFormErr('Gagal terhubung ke server.');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(u: AdminUserListItem) {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      notify(data.error || 'Gagal memperbarui status akun.', 'danger');
      return;
    }
    notify(`Status akun ${u.username} berhasil diperbarui.`, 'success');
    router.refresh();
  }

  async function saveRoleChange() {
    if (!manageTarget) return;
    const res = await fetch(`/api/admin/users/${manageTarget.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      notify(data.error || 'Gagal mengubah peran.', 'danger');
      return;
    }
    notify(`Peran ${manageTarget.username} diperbarui menjadi ${nextRole}.`, 'success');
    setManageTarget(null);
    router.refresh();
  }

  async function saveForceReset() {
    if (!manageTarget || !resetPw) return;
    const res = await fetch(`/api/admin/users/${manageTarget.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword: resetPw }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      notify(data.error || 'Gagal mereset password.', 'danger');
      return;
    }
    notify(`Password ${manageTarget.username} direset dan sesi lamanya dihentikan.`, 'success');
    setResetPw('');
    setManageTarget(null);
    router.refresh();
  }

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div className="stack-xs">
          <h1>Manajemen Pengguna</h1>
          <p className="text-sm text-muted">
            {isSA
              ? 'Kontrol akses berbasis peran (RBAC). Super Admin dapat membuat akun, mengubah peran, mereset password, serta mengaktifkan atau menonaktifkan pengguna.'
              : 'Kontrol akses berbasis peran (RBAC). Admin dapat mengaktifkan atau menonaktifkan akun dengan peran User. Akun pengelola lain terkunci.'}
          </p>
        </div>
        {isSA ? (
          <button type="button" onClick={() => setCreateOpen(true)} className="btn btn--primary">
            <Plus className="w-4 h-4" aria-hidden="true" /> Buat akun
          </button>
        ) : null}
      </div>

      <div className="pane-slate p-md grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="u-role-filter" className="field-label">
            Filter peran
          </label>
          <select
            id="u-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | RoleSlug)}
            className="inp"
          >
            <option value="all">Semua peran ({users.length})</option>
            <option value="super_admin">Super Admin</option>
            <option value="admin">Admin</option>
            <option value="user">User</option>
          </select>
        </div>
        <div>
          <label htmlFor="u-status-filter" className="field-label">
            Filter status akun
          </label>
          <select
            id="u-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="inp"
          >
            <option value="all">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {filtered.map((u) => (
          <article key={u.id} className="pane-slate p-md stack-xs text-xs">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm text-ink">{u.fullName}</strong>
              <span
                className={`tag ${
                  u.role === 'super_admin'
                    ? 'tag--emerald'
                    : u.role === 'admin'
                      ? 'tag--blue'
                      : ''
                }`}
              >
                {u.roleName}
              </span>
            </div>
            <p className="text-muted num">
              {u.email} (@{u.username})
            </p>
            <div>
              <span className={`tag ${u.isActive ? 'tag--emerald' : 'tag--danger'}`}>
                {u.isActive ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {isSA ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setManageTarget(u);
                      setNextRole(u.role);
                      setResetPw('');
                    }}
                    className="btn btn--quiet btn--touch flex-1"
                  >
                    Kelola
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(u)}
                    className="btn btn--quiet btn--touch flex-1"
                  >
                    {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </>
              ) : u.role === 'user' ? (
                <button
                  type="button"
                  onClick={() => toggleActive(u)}
                  className="btn btn--quiet btn--touch w-full"
                >
                  {u.isActive ? 'Nonaktifkan User' : 'Aktifkan User'}
                </button>
              ) : (
                <span className="text-muted">Terkunci untuk peran Admin</span>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block pane-glass overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Pengguna</th>
              <th>Peran</th>
              <th>Status</th>
              <th>Login terakhir</th>
              <th className="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <span
                      className="inline-flex items-center justify-center rounded-lg text-xs font-medium shrink-0 num"
                      style={{
                        width: 34,
                        height: 34,
                        background: 'var(--color-accent-soft)',
                        color: 'var(--color-accent-text)',
                      }}
                    >
                      {getInitials(u.fullName) || 'U'}
                    </span>
                    <div>
                      <div className="font-medium text-ink">{u.fullName}</div>
                      <div className="text-xs text-muted num">
                        @{u.username}, {u.email}
                      </div>
                    </div>
                  </div>
                </td>
                <td>
                  <span
                    className={`tag ${
                      u.role === 'super_admin'
                        ? 'tag--emerald'
                        : u.role === 'admin'
                          ? 'tag--blue'
                          : ''
                    }`}
                  >
                    {u.roleName}
                  </span>
                </td>
                <td>
                  <span className={`tag ${u.isActive ? 'tag--emerald' : 'tag--danger'}`}>
                    {u.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="num text-xs text-muted">
                  {u.lastLoginAt
                    ? new Date(u.lastLoginAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Belum pernah'}
                </td>
                <td className="text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    {isSA ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setManageTarget(u);
                            setNextRole(u.role);
                            setResetPw('');
                          }}
                          className="btn btn--quiet btn--sm"
                        >
                          <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Kelola
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(u)}
                          className={`btn btn--ghost btn--sm ${
                            u.isActive ? 'text-error' : 'text-accent'
                          }`}
                        >
                          {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </>
                    ) : u.role === 'user' ? (
                      <button
                        type="button"
                        onClick={() => toggleActive(u)}
                        className="btn btn--quiet btn--sm"
                      >
                        {u.isActive ? 'Nonaktifkan User' : 'Aktifkan User'}
                      </button>
                    ) : (
                      <span className="tag">Terkunci</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create User Modal (Super Admin) */}
      {createOpen ? (
        <div
          className="scrim"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-user-title"
        >
          <form className="modal-panel stack-md" onSubmit={handleCreate}>
            <div className="flex items-center justify-between gap-2 hairline-b pb-3">
              <div>
                <h2 id="create-user-title">Buat Akun Pengguna Baru</h2>
                <p className="text-xs text-muted mt-0.5">Hak akses Super Admin</p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Tutup dialog"
                className="icon-btn icon-btn--sm"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {formErr ? (
              <div role="alert" className="pane-danger p-sm text-xs text-error font-medium">
                {formErr}
              </div>
            ) : null}
            <div>
              <label htmlFor="cu-name" className="field-label">
                Nama lengkap
              </label>
              <input
                id="cu-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="inp"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cu-user" className="field-label">
                  Username
                </label>
                <input
                  id="cu-user"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="inp num"
                />
              </div>
              <div>
                <label htmlFor="cu-role" className="field-label">
                  Peran
                </label>
                <select
                  id="cu-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as RoleSlug)}
                  className="inp"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="cu-email" className="field-label">
                Email
              </label>
              <input
                id="cu-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="inp"
              />
            </div>
            <div>
              <label htmlFor="cu-pw" className="field-label">
                Password awal (minimal 8 karakter, huruf dan angka)
              </label>
              <input
                id="cu-pw"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="inp"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="btn btn--quiet"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                aria-busy={submitting}
                className="btn btn--primary"
              >
                {submitting ? 'Menyimpan...' : 'Simpan akun'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Manage Role & Reset Password Modal (Super Admin) */}
      {manageTarget ? (
        <div
          className="scrim"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-user-title"
        >
          <div className="modal-panel stack-md">
            <div className="flex items-center justify-between gap-2 hairline-b pb-3">
              <div>
                <h2 id="manage-user-title">Kelola {manageTarget.fullName}</h2>
                <p className="text-xs text-muted mt-0.5">Pengaturan akun dan peran</p>
              </div>
              <button
                type="button"
                onClick={() => setManageTarget(null)}
                aria-label="Tutup dialog"
                className="icon-btn icon-btn--sm"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="stack-xs">
              <label htmlFor="mu-role" className="field-label">
                Ubah peran hak akses
              </label>
              <div className="flex gap-2">
                <select
                  id="mu-role"
                  value={nextRole}
                  onChange={(e) => setNextRole(e.target.value as RoleSlug)}
                  className="inp flex-1"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>
                <button type="button" onClick={saveRoleChange} className="btn btn--primary">
                  Simpan peran
                </button>
              </div>
            </div>

            <div className="pane-subtle p-md stack-xs">
              <label htmlFor="mu-pw" className="field-label inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber" aria-hidden="true" />
                Reset password paksa (min. 8 karakter, huruf & angka)
              </label>
              <div className="flex gap-2">
                <input
                  id="mu-pw"
                  type="password"
                  value={resetPw}
                  onChange={(e) => setResetPw(e.target.value)}
                  placeholder="Password baru"
                  className="inp flex-1"
                />
                <button
                  type="button"
                  onClick={saveForceReset}
                  disabled={!resetPw}
                  className="btn btn--apricot"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setManageTarget(null)}
                className="btn btn--quiet"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
