'use client'

import { useAppStore } from '@/lib/store'
import { RiskBadge } from '@/components/ui'
import { useI18n } from '@/i18n'

export default function RecentScans() {
  const { recentScans, selectToken, scanFromFeed, scanningAddress } = useAppStore()
  const { t } = useI18n()

  if (recentScans.length === 0) return null

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
      <div className="bg-bg-surface border border-border rounded-2xl p-4 sm:p-5">
        <h2 className="text-lg font-bold text-text-primary mb-1">{t('recentScans.title')}</h2>
        <p className="text-xs text-text-muted mb-4">{t('recentScans.subtitle')}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {recentScans.slice(0, 9).map(scan => {
            const isScanning = scanningAddress === scan.address
            const timeAgo = Math.floor((Date.now() - scan.scannedAt) / 1000)
            const timeLabel = timeAgo < 60 ? `${timeAgo}s ago` : timeAgo < 3600 ? `${Math.floor(timeAgo / 60)}m ago` : `${Math.floor(timeAgo / 3600)}h ago`

            return (
              <div
                key={scan.address}
                className="flex items-center justify-between p-3 bg-bg-elevated border border-border rounded-xl hover:border-border-subtle transition-colors cursor-pointer"
                onClick={() => selectToken(scan.address)}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-bg-surface border border-border flex items-center justify-center text-xs font-bold text-accent-cyan shrink-0">
                    {scan.symbol.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-text-primary">${scan.symbol}</span>
                      <RiskBadge verdict={scan.verdict} />
                    </div>
                    <span className="text-xs text-text-muted font-mono">{scan.totalScore}/100 {'\u00b7'} {timeLabel}</span>
                  </div>
                </div>
                <button
                  onClick={e => { e.stopPropagation(); scanFromFeed(scan.address) }}
                  disabled={isScanning || scanningAddress !== null}
                  className="px-2.5 py-1 text-xs font-medium bg-bg-surface border border-border rounded-lg text-text-secondary hover:text-accent-cyan hover:border-accent-cyan/30 disabled:opacity-40 transition-colors shrink-0 ml-2"
                >
                  {isScanning ? '...' : 'Rescan'}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
