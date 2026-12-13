'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Database,
  History,
  LayoutDashboard,
  Lock,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { RoleSlug } from '@/lib/types';

export function AdminSubNav({ role }: { role: RoleSlug }) {
  const pathname = usePathname();
  const isSA = role === 'super_admin';

  const items = [
    { href: '/admin', label: 'Ringkasan', icon: LayoutDashboard, locked: false },
    { href: '/admin/pengguna', label: 'Pengguna', icon: Users, locked: false },
    { href: '/admin/konten', label: 'Data & Reset', icon: Database, locked: false },
    { href: '/admin/pengaturan', label: 'Pengaturan', icon: Settings, locked: !isSA },
    { href: '/admin/aktivitas', label: 'Log Aktivitas', icon: History, locked: false },
  ];

  return (
    <>
      <aside
        className="hidden lg:flex flex-col gap-3 shrink-0 admin-rail-card"
        style={{ width: 244 }}
        aria-label="Navigasi Panel Admin"
      >
        <div className="px-3 py-2 hairline-b flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            Panel Admin
          </span>
          <span className={`tag ${isSA ? 'tag--emerald' : 'tag--blue'}`}>
            {isSA ? 'Super Admin' : 'Admin'}
          </span>
        </div>

        <nav className="flex flex-col gap-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`admin-rail-item ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.locked ? <Lock className="w-3.5 h-3.5 text-muted" aria-hidden="true" /> : null}
              </Link>
            );
          })}
        </nav>
      </aside>

      <nav className="lg:hidden ruled-tabs mb-4" aria-label="Navigasi Panel Admin">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="ruled-tab"
              aria-current={active ? 'page' : undefined}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{item.label}</span>
              {item.locked ? <Lock className="w-3 h-3" aria-hidden="true" /> : null}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
