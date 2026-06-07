'use client'

import { useState } from 'react'
import { useI18n } from '@/i18n'

const faqs = [
  {
    q: 'Is ApeGuard financial advice?',
    a: 'No. ApeGuard is a risk intelligence tool, not financial advice. It provides data-driven risk analysis to help you make informed decisions, but it does not tell you to buy or sell any token.',
  },
  {
    q: 'Does a CLEAN score guarantee profit?',
    a: 'No. A cleaner risk structure does not guarantee price performance. Memecoins are inherently volatile and high-risk. Always manage your risk appropriately.',
  },
  {
    q: 'What does DANGER mean?',
    a: 'DANGER means critical red flags were detected, such as unsafe contract settings, suspicious bundles, weak liquidity, or abnormal holder behavior. These tokens carry extremely high risk.',
  },
  {
    q: 'Can I scan tokens from the live feed?',
    a: 'Yes. Click the Scan button on any token row in the live feed to analyze it instantly. No need to copy and paste the address.',
  },
  {
    q: 'How does ApeGuard detect bundle risk?',
    a: 'ApeGuard analyzes early transaction patterns, wallet clustering, and funding sources to identify bundled wallets and sniper activity in the first minutes of a token\'s lifecycle.',
  },
  {
    q: 'Why does holder concentration matter?',
    a: 'When a few wallets hold a large percentage of the supply, they can crash the price by selling. High top-holder concentration is a major rug risk signal.',
  },
  {
    q: 'What is wash trading?',
    a: 'Wash trading is when the same entity buys and sells to themselves to inflate volume artificially. It creates a false impression of demand and activity.',
  },
  {
    q: 'Why does mint and freeze authority matter?',
    a: 'If mint authority is active, the creator can mint unlimited new tokens, diluting your holdings. If freeze authority is active, they can freeze your wallet and prevent you from selling.',
  },
]

export default function FAQSection() {
  const [open, setOpen] = useState<number | null>(null)
  const { t } = useI18n()

  return (
    <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">
      <h2 className="text-2xl font-bold text-text-primary mb-2 text-center">{t('faq.title')}</h2>
      <p className="text-sm text-text-muted text-center mb-8">
        {t('faq.subtitle')}
      </p>
      <div className="space-y-2">
        {faqs.map((faq, i) => (
          <div key={i} className="bg-bg-surface border border-border rounded-xl overflow-hidden">
            <button
              className="w-full flex items-center justify-between p-4 text-left"
              onClick={() => setOpen(open === i ? null : i)}
            >
              <span className="text-sm font-medium text-text-primary pr-4">{faq.q}</span>
              <svg
                className={`w-4 h-4 text-text-muted shrink-0 transition-transform ${open === i ? 'rotate-180' : ''}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {open === i && (
              <div className="px-4 pb-4">
                <p className="text-sm text-text-muted leading-relaxed">{faq.a}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
