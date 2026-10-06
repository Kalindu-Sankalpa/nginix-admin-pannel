'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Sun, Moon, Laptop, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ThemeToggle({ variant = 'dropdown', className = '' }) {
  // mode: 'light' | 'dark' | 'auto'
  const [mode, setMode] = useState('auto');
  const [systemIsDark, setSystemIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    setMounted(true);

    // Read stored preference or default to 'auto'
    const storedTheme = localStorage.getItem('theme');
    const initialMode = (storedTheme === 'light' || storedTheme === 'dark') ? storedTheme : 'auto';
    setMode(initialMode);

    // Check system preference
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemIsDark(mediaQuery.matches);

    // Apply initial theme
    applyTheme(initialMode, mediaQuery.matches);

    // Listen for OS system theme changes
    const handleSystemChange = (e) => {
      setSystemIsDark(e.matches);
      // Read current mode from localStorage to avoid stale closures
      const currentMode = localStorage.getItem('theme') || 'auto';
      if (currentMode === 'auto') {
        applyTheme('auto', e.matches);
      }
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleSystemChange);
    } else {
      mediaQuery.addListener(handleSystemChange);
    }

    // Close dropdown on click outside
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    // Close on escape key
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleSystemChange);
      } else {
        mediaQuery.removeListener(handleSystemChange);
      }
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const applyTheme = (targetMode, isSystemDark) => {
    let shouldBeDark = false;
    if (targetMode === 'dark') {
      shouldBeDark = true;
    } else if (targetMode === 'light') {
      shouldBeDark = false;
    } else {
      // auto
      shouldBeDark = isSystemDark !== undefined ? isSystemDark : window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    if (shouldBeDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleSelectMode = (newMode) => {
    setMode(newMode);
    localStorage.setItem('theme', newMode);
    applyTheme(newMode, systemIsDark);
    setIsOpen(false);
  };

  const cycleMode = () => {
    const nextMode = mode === 'light' ? 'dark' : mode === 'dark' ? 'auto' : 'light';
    handleSelectMode(nextMode);
  };

  if (!mounted) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className={`h-8 w-8 text-muted-foreground ${className}`}
        aria-label="Toggle theme"
      >
        <span className="h-4 w-4" />
      </Button>
    );
  }

  // If segmented pill variant is requested
  if (variant === 'segmented') {
    return (
      <div className={`inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5 text-muted-foreground ${className}`}>
        <button
          type="button"
          onClick={() => handleSelectMode('light')}
          className={`flex items-center space-x-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
            mode === 'light'
              ? 'bg-background text-foreground shadow-sm'
              : 'hover:text-foreground'
          }`}
          title="Light Mode"
        >
          <Sun className="h-3.5 w-3.5" />
          <span>Light</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectMode('dark')}
          className={`flex items-center space-x-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
            mode === 'dark'
              ? 'bg-background text-foreground shadow-sm'
              : 'hover:text-foreground'
          }`}
          title="Dark Mode"
        >
          <Moon className="h-3.5 w-3.5" />
          <span>Dark</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectMode('auto')}
          className={`flex items-center space-x-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
            mode === 'auto'
              ? 'bg-background text-foreground shadow-sm'
              : 'hover:text-foreground'
          }`}
          title="Auto / System Mode"
        >
          <Laptop className="h-3.5 w-3.5" />
          <span>Auto</span>
        </button>
      </div>
    );
  }

  // Active icon based on current mode
  const currentIcon = () => {
    if (mode === 'light') {
      return <Sun className="h-4 w-4 transition-transform hover:rotate-45" />;
    }
    if (mode === 'dark') {
      return <Moon className="h-4 w-4 transition-transform hover:-rotate-12" />;
    }
    // Auto mode
    return (
      <div className="relative flex items-center justify-center">
        <Laptop className="h-4 w-4" />
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-1.5 w-1.5 rounded-full ${
            systemIsDark ? 'bg-indigo-400' : 'bg-amber-400'
          }`}
          title={`Auto (System: ${systemIsDark ? 'Dark' : 'Light'})`}
        />
      </div>
    );
  };

  const getTitle = () => {
    if (mode === 'light') return 'Theme: Light (Click to switch or select)';
    if (mode === 'dark') return 'Theme: Dark (Click to switch or select)';
    return `Theme: Auto / System (${systemIsDark ? 'Dark' : 'Light'})`;
  };

  return (
    <div className={`relative inline-block ${className}`} ref={menuRef}>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen(!isOpen)}
        className="h-8 w-8 text-muted-foreground hover:text-foreground transition-transform active:scale-95"
        title={getTitle()}
        aria-label="Theme settings"
        aria-expanded={isOpen}
      >
        {currentIcon()}
      </Button>

      {/* Floating Mode Switcher Menu */}
      {isOpen && (
        <div
          className="absolute right-0 mt-2 w-36 rounded-xl border border-border bg-popover/95 backdrop-blur-md p-1 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-100"
          role="menu"
          aria-orientation="vertical"
        >
          <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider border-b border-border/50 mb-1">
            Appearance
          </div>

          <button
            type="button"
            onClick={() => handleSelectMode('light')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-colors text-left ${
              mode === 'light'
                ? 'bg-accent text-accent-foreground font-semibold'
                : 'text-foreground hover:bg-muted/70'
            }`}
            role="menuitem"
          >
            <span className="flex items-center space-x-2">
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              <span>Light</span>
            </span>
            {mode === 'light' && <Check className="h-3.5 w-3.5 text-primary" />}
          </button>

          <button
            type="button"
            onClick={() => handleSelectMode('dark')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-colors text-left ${
              mode === 'dark'
                ? 'bg-accent text-accent-foreground font-semibold'
                : 'text-foreground hover:bg-muted/70'
            }`}
            role="menuitem"
          >
            <span className="flex items-center space-x-2">
              <Moon className="h-3.5 w-3.5 text-blue-400" />
              <span>Dark</span>
            </span>
            {mode === 'dark' && <Check className="h-3.5 w-3.5 text-primary" />}
          </button>

          <button
            type="button"
            onClick={() => handleSelectMode('auto')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-colors text-left ${
              mode === 'auto'
                ? 'bg-accent text-accent-foreground font-semibold'
                : 'text-foreground hover:bg-muted/70'
            }`}
            role="menuitem"
          >
            <span className="flex items-center space-x-2">
              <Laptop className="h-3.5 w-3.5 text-primary" />
              <span>Auto (System)</span>
            </span>
            {mode === 'auto' && <Check className="h-3.5 w-3.5 text-primary" />}
          </button>

          <div className="pt-1 mt-1 border-t border-border/50 px-2 py-0.5">
            <button
              type="button"
              onClick={cycleMode}
              className="w-full text-center text-[10px] text-muted-foreground hover:text-foreground transition-colors py-0.5"
            >
              Quick Cycle ↻
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
