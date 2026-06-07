'use client'

import { useState } from 'react'
import WalletConnectButton from './WalletConnectButton'
import { useI18n } from '@/i18n'

export default function AppHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { lang, setLang, t } = useI18n()

  const navLinks = [
    { label: t('nav.scanner'), href: '#hero' },
    { label: t('nav.liveFeed'), href: '#feed' },
    { label: t('nav.candidates'), href: '#candidates' },
    { label: t('nav.howItWorks'), href: '#how-it-works' },
    { label: t('nav.faq'), href: '#faq' },
  ]

  return (
    <header className="sticky top-0 z-50 bg-bg/80 backdrop-blur-xl border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        <a href="#" className="flex items-center gap-2.5">
          <div className="relative w-7 h-7">
            <svg viewBox="0 0 28 28" fill="none" className="w-7 h-7">
              <circle cx="14" cy="14" r="12" stroke="#22D3EE" strokeWidth="1.5" opacity="0.3" />
              <circle cx="14" cy="14" r="8" stroke="#22D3EE" strokeWidth="1.5" opacity="0.5" />
              <circle cx="14" cy="14" r="4" stroke="#22D3EE" strokeWidth="1.5" />
              <line x1="14" y1="2" x2="14" y2="14" stroke="#22D3EE" strokeWidth="1.5" className="origin-[14px_14px] animate-radar-sweep" />
              <circle cx="14" cy="6" r="1.5" fill="#22D3EE" />
            </svg>
          </div>
          <span className="text-lg font-bold tracking-tight text-text-primary">
            Ape<span className="text-accent-cyan">Guard</span>
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map(link => (
            <a
              key={link.href}
              href={link.href}
              className="px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary transition-colors rounded-lg hover:bg-bg-elevated"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-safe bg-safe/10 border border-safe/20 rounded-full">
            <span className="w-1.5 h-1.5 bg-safe rounded-full animate-pulse" />
            {t('nav.live')}
          </span>

          <div className="relative">
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as 'id' | 'en')}
              className="appearance-none bg-bg-elevated border border-border rounded-lg px-2 py-1 pr-6 text-xs text-text-secondary hover:text-text-primary focus:outline-none focus:border-accent-cyan/50 cursor-pointer transition-colors"
            >
              <option value="id">ID</option>
              <option value="en">EN</option>
            </select>
            <svg className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-text-muted pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          <WalletConnectButton />
          <button
            className="md:hidden p-2 text-text-secondary hover:text-text-primary"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              {menuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-border bg-bg-surface">
          {navLinks.map(link => (
            <a
              key={link.href}
              href={link.href}
              className="block px-4 py-3 text-sm text-text-secondary hover:text-text-primary hover:bg-bg-elevated"
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <div className="px-4 py-3 border-t border-border">
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-muted">{t('general.language')}:</span>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as 'id' | 'en')}
                className="bg-bg-elevated border border-border rounded px-2 py-1 text-xs text-text-secondary"
              >
                <option value="id">Indonesia</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
