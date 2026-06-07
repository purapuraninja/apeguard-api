'use client'

import { useState } from 'react'
import { useAppStore } from '@/lib/store'
import { isValidSolanaAddress } from '@/lib/scan-engine'
import { useI18n } from '@/i18n'

export default function HeroScanner() {
  const [address, setAddress] = useState('')
  const [error, setError] = useState('')
  const { scanManual, scanningAddress, selectedAddress } = useAppStore()
  const { t } = useI18n()

  const isScanning = scanningAddress !== null
  const isThisScanning = scanningAddress === address && address.length > 0

  const handleScan = async () => {
    setError('')
    const trimmed = address.trim()
    if (!trimmed) {
      setError(t('hero.inputPlaceholder'))
      return
    }
    if (!isValidSolanaAddress(trimmed)) {
      setError(t('general.retry'))
      return
    }
    try {
      await scanManual(trimmed)
    } catch {
      setError(t('general.retry'))
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleScan()
  }

  return (
    <section id="hero" className="relative overflow-hidden">
      <div className="absolute inset-0 radar-grid" />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight mb-4">
              Ape<span className="text-gradient">Guard</span>
            </h1>
            <p className="text-xl sm:text-2xl text-text-secondary font-medium mb-3">
              {t('hero.subtitle')}
            </p>
            <p className="text-text-muted text-sm sm:text-base mb-8 max-w-lg">
              {t('hero.description')}
            </p>

            <div className="flex flex-col sm:flex-row gap-3 max-w-lg">
              <div className="flex-1">
                <input
                  type="text"
                  value={address}
                  onChange={e => { setAddress(e.target.value); setError('') }}
                  onKeyDown={handleKeyDown}
                  placeholder={t('hero.inputPlaceholder')}
                  className="w-full px-4 py-3 bg-bg-surface border border-border rounded-xl text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-cyan/50 font-mono transition-colors"
                  disabled={isScanning}
                />
                {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
              </div>
              <button
                onClick={handleScan}
                disabled={isScanning || !address.trim()}
                className="px-6 py-3 bg-accent-cyan text-bg font-semibold text-sm rounded-xl hover:bg-accent-cyan/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shrink-0"
              >
                {isThisScanning ? (
                  <>
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                      <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    {t('hero.scanning')}
                  </>
                ) : (
                  t('scan.scan')
                )}
              </button>
            </div>
            <p className="mt-3 text-xs text-text-muted">
              {t('hero.pasteHint')}
            </p>
            <p className="mt-1 text-xs text-text-muted/60">
              {t('hero.disclaimer')}
            </p>
          </div>

          <div className="hidden lg:grid grid-cols-2 gap-3">
            {[
              { label: t('hero.liveFeedActive'), value: '25 tokens', icon: '25' },
              { label: t('hero.riskEngine'), value: 'Ready', icon: 'R' },
              { label: t('hero.oneClickScan'), value: 'From Feed', icon: '1' },
              { label: t('hero.riskFactors'), value: '8 Analyzed', icon: '8' },
            ].map(card => (
              <div key={card.label} className="p-4 bg-bg-surface border border-border rounded-xl">
                <div className="w-8 h-8 rounded-lg bg-accent-cyan/10 flex items-center justify-center mb-3">
                  <span className="text-accent-cyan font-mono font-bold text-sm">{card.icon}</span>
                </div>
                <p className="text-sm font-medium text-text-primary">{card.label}</p>
                <p className="text-xs text-text-muted mt-0.5">{card.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
