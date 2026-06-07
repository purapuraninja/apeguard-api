'use client'

import { useI18n } from '@/i18n'

const factors = [
  { name: 'Contract Safety', weight: 20, desc: 'Mint authority, freeze authority, contract permissions' },
  { name: 'Bundle / Sniper Risk', weight: 20, desc: 'Bundled wallets, sniper activity in early transactions' },
  { name: 'Holder Distribution', weight: 15, desc: 'Top holder concentration, whale wallets, supply spread' },
  { name: 'Liquidity Quality', weight: 15, desc: 'LP depth, lock/burn status, pool health' },
  { name: 'Volume Quality', weight: 10, desc: 'Organic vs artificial volume, wash trading signals' },
  { name: 'Candle Momentum', weight: 10, desc: 'Price action quality, pump patterns, holder growth alignment' },
  { name: 'Dev Wallet Behavior', weight: 5, desc: 'Dev holdings, sell patterns, team wallet activity' },
  { name: 'Social Signal', weight: 5, desc: 'Community presence, engagement quality, narrative strength' },
]

export default function ScoringModel() {
  const { t } = useI18n()
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
      <div className="bg-bg-surface border border-border rounded-2xl p-5 sm:p-8">
        <h2 className="text-2xl font-bold text-text-primary mb-2 text-center">{t('scoring.title')}</h2>
        <p className="text-sm text-text-muted text-center mb-8 max-w-lg mx-auto">
          {t('scoring.subtitle')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto mb-8">
          {factors.map(f => (
            <div key={f.name} className="flex items-start gap-3 p-3 bg-bg-elevated border border-border rounded-xl">
              <div className="w-10 h-10 rounded-lg bg-accent-cyan/10 flex items-center justify-center shrink-0">
                <span className="text-sm font-bold font-mono text-accent-cyan">{f.weight}</span>
              </div>
              <div>
                <p className="text-sm font-medium text-text-primary">{f.name}</p>
                <p className="text-xs text-text-muted leading-relaxed">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto">
          {[
            { label: 'CLEAN', range: '80-100', color: 'text-safe', bg: 'bg-safe/10 border-safe/20' },
            { label: 'WATCH', range: '60-79', color: 'text-watch', bg: 'bg-watch/10 border-watch/20' },
            { label: 'RISKY', range: '40-59', color: 'text-risk', bg: 'bg-risk/10 border-risk/20' },
            { label: 'DANGER', range: '0-39', color: 'text-danger', bg: 'bg-danger/10 border-danger/20' },
          ].map(v => (
            <div key={v.label} className={`p-3 rounded-xl border text-center ${v.bg}`}>
              <span className={`text-sm font-bold font-mono ${v.color}`}>{v.label}</span>
              <p className="text-xs text-text-muted mt-0.5">{v.range}</p>
            </div>
          ))}
        </div>

        <p className="text-xs text-text-muted text-center mt-6 max-w-lg mx-auto">
          Critical red flags can cap the maximum score regardless of other factors. A token with active mint authority cannot score above 59. Two or more critical flags cap the score at 39.
        </p>
      </div>
    </section>
  )
}
