'use client'

import { useI18n } from '@/i18n'

const steps = [
  {
    num: '01',
    title: 'Paste or Select',
    desc: 'Paste a Solana token address, or click Scan on any token in the live feed.',
  },
  {
    num: '02',
    title: 'Risk Engine Runs',
    desc: 'ApeGuard analyzes contract safety, bundle risk, holder distribution, liquidity, volume, and candle momentum.',
  },
  {
    num: '03',
    title: 'Review Verdict',
    desc: 'Get a clear risk score from 0-100 with CLEAN, WATCH, RISKY, or DANGER verdict and detailed breakdown.',
  },
  {
    num: '04',
    title: 'Decide With Data',
    desc: 'Use red flags, green flags, and entry conditions to make informed decisions before entering a trade.',
  },
]

export default function HowItWorks() {
  const { t } = useI18n()
  return (
    <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
      <div className="text-center mb-10">
        <h2 className="text-2xl font-bold text-text-primary mb-2">{t('howItWorks.title')}</h2>
        <p className="text-sm text-text-muted max-w-md mx-auto">
          {t('howItWorks.subtitle')}
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {steps.map(step => (
          <div key={step.num} className="p-5 bg-bg-surface border border-border rounded-xl">
            <span className="text-3xl font-bold font-mono text-accent-cyan/20">{step.num}</span>
            <h3 className="text-base font-semibold text-text-primary mt-3 mb-1.5">{step.title}</h3>
            <p className="text-sm text-text-muted leading-relaxed">{step.desc}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
