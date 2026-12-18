'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarRange,
  Database,
  History,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { RoleSlug } from '@/lib/types';

export function AdminSubNav({ role: _role }: { role: RoleSlug }) {
  const pathname = usePathname();

  const items = [
    { href: '/admin', label: 'Ringkasan', icon: LayoutDashboard },
    { href: '/admin/periode', label: 'Periode', icon: CalendarRange },
    { href: '/admin/pengguna', label: 'Pengguna', icon: Users },
    { href: '/admin/konten', label: 'Data & Reset', icon: Database },
    { href: '/admin/pengaturan', label: 'Pengaturan', icon: Settings },
    { href: '/admin/aktivitas', label: 'Log Aktivitas', icon: History },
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
          <span className="tag tag--emerald">Admin</span>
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
              </Link>
            );
          })}
        </nav>
      </aside>

      <nav className="ruled-tabs ruled-tabs--mobile mb-4" aria-label="Navigasi Panel Admin">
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
            </Link>
          );
        })}
      </nav>
    </>
  );
}
