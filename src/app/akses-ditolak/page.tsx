import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { AppShell } from '@/components/ui/AppShell';
import { getCurrentSession } from '@/lib/auth';
import { isManagerRole } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export default async function ForbiddenPage() {
  const session = await getCurrentSession();
  const content = (
    <section
      className="pane-glass p-lg sm:p-8 stack-md w-full"
      style={{ maxWidth: 540, margin: 'var(--space-xl) auto' }}
    >
      <div className="flex items-center gap-2">
        <ShieldAlert className="w-5 h-5 text-error" aria-hidden="true" />
        <span className="tag tag--danger">Status 403, Akses Ditolak</span>
      </div>
      <h1>Akses Halaman Dibatasi</h1>
      <p className="text-sm text-ink-2 leading-relaxed">
        {session
          ? `Akun dengan peran ${session.user.roleName} tidak memiliki izin untuk membuka halaman ini. Pembatasan hak akses diverifikasi langsung di tingkat server.`
          : 'Anda belum memiliki izin yang sesuai untuk mengakses halaman ini.'}
      </p>
      <div className="flex flex-wrap gap-2 pt-1">
        <Link href="/" className="btn btn--primary">
          Kembali ke Ringkasan
        </Link>
        {session && isManagerRole(session.user.role) ? (
          <Link href="/admin" className="btn btn--quiet">
            Buka Panel Admin
          </Link>
        ) : null}
      </div>
    </section>
  );

  if (!session) {
    return (
      <main id="main-content" className="app-main">
        {content}
      </main>
    );
  }
  return <AppShell user={session.user}>{content}</AppShell>;
}
