'use client'

import { useAppStore } from '@/lib/store'
import { getSolscanUrl } from '@/lib/jupiter'
import { RiskBadge } from './ui'
import { Verdict } from '@/types'
import { useI18n } from '@/i18n'

export default function TradeHistory() {
  const { tradeHistory } = useAppStore()
  const { t } = useI18n()

  if (tradeHistory.length === 0) return null

  return (
    <section className="mt-8">
      <div className="bg-bg-surface border border-border rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
            <svg className="w-5 h-5 text-accent-purple" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {t('history.title')}
          </h2>
          <p className="text-xs text-text-muted mt-1">
            {t('history.subtitle')}
          </p>
        </div>

        <div className="overflow-x-auto">
          <div className="hidden lg:grid lg:grid-cols-[0.5fr_1fr_0.5fr_1fr_1fr_0.5fr_1fr] gap-2 px-4 py-2 text-xs font-mono text-text-muted border-b border-border bg-bg-elevated/50">
            <span>Time</span>
            <span>Token</span>
            <span>Direction</span>
            <span>Amount</span>
            <span>Output</span>
            <span>Status</span>
            <span>TX</span>
          </div>

          {tradeHistory.slice(0, 10).map((entry) => (
            <div
              key={entry.id}
              className="lg:grid lg:grid-cols-[0.5fr_1fr_0.5fr_1fr_1fr_0.5fr_1fr] gap-2 px-4 py-3 border-b border-border/50 hover:bg-bg-elevated/30 transition-colors items-center text-sm"
            >
              <span className="text-xs text-text-muted">{getTimeAgo(entry.timestamp)}</span>
              <div>
                <span className="font-semibold text-text-primary">{entry.tokenSymbol}</span>
              </div>
              <span className={`text-xs font-mono ${entry.direction === 'buy' ? 'text-safe' : 'text-danger'}`}>
                {entry.direction.toUpperCase()}
              </span>
              <span className="font-mono text-xs">{entry.inputAmount}</span>
              <span className="font-mono text-xs">{entry.outputAmount}</span>
              <span className={`text-xs font-mono ${
                entry.status === 'success' ? 'text-safe' :
                entry.status === 'failed' ? 'text-danger' :
                'text-risk'
              }`}>
                {entry.status}
              </span>
              {entry.txSignature ? (
                <a
                  href={getSolscanUrl(entry.txSignature)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-accent-cyan hover:underline font-mono"
                >
                  {entry.txSignature.slice(0, 8)}...
                </a>
              ) : (
                <span className="text-xs text-text-muted">--</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function getTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}
