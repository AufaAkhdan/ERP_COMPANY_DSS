import Link from 'next/link';
import { Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <main id="main-content" className="app-main flex items-center justify-center">
      <section
        className="pane-glass p-lg sm:p-8 stack-md w-full"
        style={{ maxWidth: 520 }}
      >
        <div className="flex items-center gap-2">
          <Compass className="w-5 h-5 text-accent" aria-hidden="true" />
          <span className="tag tag--amber">Status 404</span>
        </div>
        <h1>Halaman atau Alternatif Tidak Ditemukan</h1>
        <p className="text-sm text-ink-2">
          Rute URL atau ID sistem ERP yang Anda buka tidak tersedia di dalam basis data saat ini.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href="/" className="btn btn--primary">
            Kembali ke Ringkasan
          </Link>
          <Link href="/alternatif" className="btn btn--quiet">
            Daftar alternatif ERP
          </Link>
        </div>
      </section>
    </main>
  );
}
