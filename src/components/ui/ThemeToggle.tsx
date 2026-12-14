'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const current = document.documentElement.getAttribute('data-theme');
    if (current === 'dark' || current === 'light') {
      setTheme(current);
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setTheme('dark');
    }
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('erp-smart-theme', next);
    } catch {
      // ignore storage restrictions
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="icon-btn icon-btn--sm"
      aria-pressed={mounted ? theme === 'dark' : false}
      aria-label={mounted && theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
      title={mounted && theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
    >
      {mounted && theme === 'dark' ? (
        <Sun className="w-4 h-4 text-amber" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4" aria-hidden="true" />
      )}
    </button>
  );
}
