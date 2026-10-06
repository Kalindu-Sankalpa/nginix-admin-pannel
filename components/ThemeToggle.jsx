'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Official shadcn/ui ModeToggle Component
 * Follows the exact shadcn/ui structure, styling, and rotation animation:
 * https://ui.shadcn.com/docs/dark-mode/next
 */
export default function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useState('system');
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem('theme') || 'system';
    setTheme(stored);
    applyTheme(stored);

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (e) => {
      const current = localStorage.getItem('theme') || 'system';
      if (current === 'system') {
        if (e.matches) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      }
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleSystemChange);
    } else {
      mediaQuery.addListener(handleSystemChange);
    }

    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleSystemChange);
      } else {
        mediaQuery.removeListener(handleSystemChange);
      }
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const applyTheme = (targetTheme) => {
    let isDark = false;
    if (targetTheme === 'dark') {
      isDark = true;
    } else if (targetTheme === 'light') {
      isDark = false;
    } else {
      isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleSelect = (mode) => {
    setTheme(mode);
    localStorage.setItem('theme', mode);
    applyTheme(mode);
    setOpen(false);
  };

  if (!mounted) {
    return (
      <Button
        variant="outline"
        size="icon"
        className={`h-8 w-8 rounded-lg text-muted-foreground ${className}`}
        aria-label="Toggle theme"
      >
        <span className="h-4 w-4" />
      </Button>
    );
  }

  return (
    <div className={`relative inline-block ${className}`} ref={dropdownRef}>
      <Button
        variant="outline"
        size="icon"
        onClick={() => setOpen(!open)}
        className="h-8 w-8 rounded-lg relative flex items-center justify-center border-border bg-background hover:bg-accent hover:text-accent-foreground text-foreground transition-all"
        aria-label="Toggle theme"
        aria-expanded={open}
      >
        <Sun className="h-[1.15rem] w-[1.15rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
        <Moon className="absolute h-[1.15rem] w-[1.15rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
        <span className="sr-only">Toggle theme</span>
      </Button>

      {/* shadcn/ui DropdownMenuContent */}
      {open && (
        <div
          className="absolute right-0 mt-2 min-w-[7.5rem] overflow-hidden rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md z-50 animate-in fade-in-80 zoom-in-95 duration-100"
          role="menu"
        >
          <button
            type="button"
            onClick={() => handleSelect('light')}
            className={`relative flex w-full cursor-pointer select-none items-center rounded-sm px-2.5 py-1.5 text-xs outline-none transition-colors hover:bg-accent hover:text-accent-foreground ${
              theme === 'light' ? 'font-semibold text-foreground bg-accent/60' : 'text-foreground/80'
            }`}
            role="menuitem"
          >
            Light
          </button>
          <button
            type="button"
            onClick={() => handleSelect('dark')}
            className={`relative flex w-full cursor-pointer select-none items-center rounded-sm px-2.5 py-1.5 text-xs outline-none transition-colors hover:bg-accent hover:text-accent-foreground ${
              theme === 'dark' ? 'font-semibold text-foreground bg-accent/60' : 'text-foreground/80'
            }`}
            role="menuitem"
          >
            Dark
          </button>
          <button
            type="button"
            onClick={() => handleSelect('system')}
            className={`relative flex w-full cursor-pointer select-none items-center rounded-sm px-2.5 py-1.5 text-xs outline-none transition-colors hover:bg-accent hover:text-accent-foreground ${
              theme === 'system' ? 'font-semibold text-foreground bg-accent/60' : 'text-foreground/80'
            }`}
            role="menuitem"
          >
            System
          </button>
        </div>
      )}
    </div>
  );
}
