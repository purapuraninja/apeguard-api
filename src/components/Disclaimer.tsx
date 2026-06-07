'use client'

import { useI18n } from '@/i18n'

export default function Disclaimer() {
  const { t } = useI18n()
  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">
      <div className="bg-bg-surface border border-danger/20 rounded-2xl p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-danger/10 flex items-center justify-center shrink-0 mt-0.5">
            <svg className="w-4 h-4 text-danger" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>
          <div>
            <h3 className="text-base font-semibold text-text-primary mb-2">{t('disclaimer.title')}</h3>
            <div className="space-y-2 text-sm text-text-muted leading-relaxed">
              <p>
                {t('disclaimer.body')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
