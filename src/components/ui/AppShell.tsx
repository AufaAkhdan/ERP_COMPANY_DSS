import { Database } from 'lucide-react';
import { checkDatabaseHealth, getSiteSettings } from '@/lib/db';
import { getSelectedSpkContext } from '@/lib/period';
import type { AuthUser } from '@/lib/types';
import { PeriodBanner } from './PeriodBanner';
import { TopNav } from './TopNav';

interface AppShellProps {
  user: AuthUser;
  children: React.ReactNode;
}

export async function AppShell({ user, children }: AppShellProps) {
  const [settings, spk, db] = await Promise.all([
    getSiteSettings(),
    getSelectedSpkContext(),
    checkDatabaseHealth(),
  ]);

  return (
    <>
      <TopNav
        user={user}
        dbOk={db.ok}
        dbName={db.database}
        kurs={spk.assumptions.kurs}
        altCount={spk.alternatives.length}
        critCount={spk.criteria.length}
        period={spk.period}
        periods={spk.periods}
      />
      <main id="main-content" className="app-main">
        <PeriodBanner period={spk.period} activePeriod={spk.activePeriod} />
        {children}
      </main>
      <footer className="app-footer">
        <div
          style={{ maxWidth: 'var(--container)', marginInline: 'auto' }}
          className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted"
        >
          <span className="font-medium text-ink-2">{settings.appTitle}</span>
          <span className="num">{settings.academicFooter}</span>
          <span className="inline-flex items-center gap-2 num">
            <Database className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            <span className={`tag ${db.ok ? 'tag--emerald' : ''}`}>
              {db.ok ? 'MySQL terhubung' : 'MySQL terputus'}
            </span>
            <span>
              Periode {spk.period.code}, Kurs Rp {spk.assumptions.kurs.toLocaleString('id-ID')} / USD
            </span>
          </span>
        </div>
      </footer>
    </>
  );
}
