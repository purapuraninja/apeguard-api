'use client'

import { useI18n } from '@/i18n'

export default function Footer() {
  const { t } = useI18n()
  return (
    <footer className="border-t border-border bg-bg-surface">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <svg viewBox="0 0 28 28" fill="none" className="w-6 h-6">
                <circle cx="14" cy="14" r="12" stroke="#22D3EE" strokeWidth="1.5" opacity="0.3" />
                <circle cx="14" cy="14" r="8" stroke="#22D3EE" strokeWidth="1.5" opacity="0.5" />
                <circle cx="14" cy="14" r="4" stroke="#22D3EE" strokeWidth="1.5" />
              </svg>
              <span className="text-base font-bold text-text-primary">
                Ape<span className="text-accent-cyan">Guard</span>
              </span>
            </div>
            <p className="text-sm text-text-muted leading-relaxed max-w-xs">
              Live token radar for Solana risk. Track live memecoins and scan hidden risks before entering a trade.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-text-primary mb-3">Product</h4>
            <div className="space-y-2">
              {['Scanner', 'Live Feed', 'How It Works', 'FAQ'].map(link => (
                <a key={link} href={`#${link.toLowerCase().replace(/ /g, '-')}`} className="block text-sm text-text-muted hover:text-text-primary transition-colors">
                  {link}
                </a>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-text-primary mb-3">Info</h4>
            <div className="space-y-2 text-sm text-text-muted">
              <p>Risk intelligence only.</p>
              <p>Not financial advice.</p>
              <p>Solana memecoin risk scanner.</p>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-text-muted">
            &copy; {new Date().getFullYear()} ApeGuard. {t('footer.rights')}
          </p>
          <p className="text-xs text-text-muted/60">
            {t('footer.disclaimer')}
          </p>
        </div>
      </div>
    </footer>
  )
}
