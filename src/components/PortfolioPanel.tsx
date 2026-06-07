'use client'

import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '@/lib/store'
import { Position, CandidateToken, ExitSignal, ExitSignalType } from '@/types'
import { formatNumber, shortenAddress } from '@/lib/mock-feed'
import { getSolscanUrl } from '@/lib/jupiter'
import { getQuote, SOLANA_MINTS } from '@/lib/jupiter'
import { getExitSignalColor, getExitSignalLabel, getExitConfigDescription } from '@/lib/exit-engine'
import { useI18n } from '@/i18n'

export default function PortfolioPanel() {
  const { t } = useI18n()
  const { positions, getOpenPositions, updatePositionPrice } = useAppStore()
  const openPositions = getOpenPositions()
  const closedPositions = positions.filter(p => p.status === 'closed')

  const refreshPrices = useCallback(async () => {
    for (const pos of openPositions) {
      try {
        const quote = await getQuote({
          walletAddress: '',
          inputMint: pos.tokenAddress,
          outputMint: SOLANA_MINTS.SOL,
          amount: Math.floor(pos.remainingTokenAmount * Math.pow(10, pos.tokenDecimals)).toString(),
          slippageBps: 100,
          mode: 'sell',
        })
        if (quote) {
          const solOutput = parseInt(quote.estimatedOutputAmount) / Math.pow(10, 9)
          const pricePerToken = pos.remainingTokenAmount > 0 ? solOutput / pos.remainingTokenAmount : 0
          updatePositionPrice(pos.id, pricePerToken)
        }
      } catch {}
    }
  }, [openPositions, updatePositionPrice])

  useEffect(() => {
    if (openPositions.length === 0) return
    refreshPrices()
    const interval = setInterval(refreshPrices, 30000)
    return () => clearInterval(interval)
  }, [openPositions.length, refreshPrices])

  if (positions.length === 0) return null

  const totalRealizedPnl = closedPositions.reduce((sum, p) => sum + (p.realizedPnlSol || 0), 0)
  const totalUnrealizedPnl = openPositions.reduce((sum, p) => sum + (p.unrealizedPnlSol || 0), 0)

  return (
    <section className="mt-8">
      <div className="bg-bg-surface border border-border rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                <svg className="w-5 h-5 text-accent-purple" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
                {t('portfolio.title')}
              </h2>
              <p className="text-xs text-text-muted mt-1">
                {t('portfolio.openCount', { open: openPositions.length, closed: closedPositions.length })}
              </p>
            </div>
            <div className="text-right space-y-1">
              {openPositions.length > 0 && (
                <div>
                  <span className="text-xs text-text-muted">{t('portfolio.unrealized')} </span>
                  <span className={`font-mono text-sm font-bold ${totalUnrealizedPnl >= 0 ? 'text-safe' : 'text-danger'}`}>
                    {totalUnrealizedPnl >= 0 ? '+' : ''}{totalUnrealizedPnl.toFixed(4)} SOL
                  </span>
                </div>
              )}
              {closedPositions.length > 0 && (
                <div>
                  <span className="text-xs text-text-muted">{t('portfolio.realized')} </span>
                  <span className={`font-mono text-sm font-bold ${totalRealizedPnl >= 0 ? 'text-safe' : 'text-danger'}`}>
                    {totalRealizedPnl >= 0 ? '+' : ''}{totalRealizedPnl.toFixed(4)} SOL
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {openPositions.length > 0 && (
          <div className="p-4">
            <h3 className="text-sm font-semibold text-text-secondary mb-3">{t('portfolio.openPositions')}</h3>
            <div className="space-y-2">
              {openPositions.map(pos => (
                <PositionRow key={pos.id} position={pos} isOpen={true} />
              ))}
            </div>
          </div>
        )}

        {closedPositions.length > 0 && (
          <div className="p-4 border-t border-border">
            <h3 className="text-sm font-semibold text-text-secondary mb-3">{t('portfolio.closedPositions')}</h3>
            <div className="space-y-2">
              {closedPositions.slice(0, 10).map(pos => (
                <PositionRow key={pos.id} position={pos} isOpen={false} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function PositionRow({ position, isOpen }: { position: Position; isOpen: boolean }) {
  const { t } = useI18n()
  const { openTradePanel } = useAppStore()
  const pnl = isOpen ? (position.unrealizedPnlSol || 0) : (position.realizedPnlSol || 0)
  const pnlPercent = isOpen ? (position.unrealizedPnlPercent || 0) : (position.realizedPnlPercent || 0)
  const pnlColor = pnl >= 0 ? 'text-safe' : 'text-danger'
  const timeAgo = getTimeAgo(isOpen ? position.entryTime : (position.exitTime || position.entryTime))

  const handleSell = () => {
    const candidateToken: CandidateToken = {
      address: position.tokenAddress,
      symbol: position.tokenSymbol,
      name: position.tokenSymbol,
      logo: null,
      candidateType: 'watch',
      candidateScore: { total: position.candidateScoreAtEntry, riskScore: position.riskScoreAtEntry, momentumScore: 50, liquidityScore: 50, volumeQualityScore: 50, buySellPressureScore: 50, freshnessScore: 50 },
      riskScore: position.riskScoreAtEntry,
      verdict: 'UNKNOWN',
      marketCap: 0,
      liquidity: 0,
      volume5m: 0,
      buys: 0,
      sells: 0,
      priceChange: 0,
      source: 'unknown',
      age: '0m',
      dataQuality: 'real',
      decimals: position.tokenDecimals,
      categories: [],
      mainReason: 'Position exit',
      entryTrigger: '',
      invalidation: '',
      greenFlags: [],
      redFlags: [],
      discoveredAt: Date.now(),
      lastUpdated: Date.now(),
    }
    openTradePanel(candidateToken, 'sell')
  }

  return (
    <div className="bg-bg-elevated rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-text-primary">{position.tokenSymbol}</span>
          <span className={`text-xs px-1.5 py-0.5 rounded border font-mono ${
            isOpen ? 'text-accent-cyan bg-accent-cyan/10 border-accent-cyan/30' : 'text-text-muted bg-text-muted/10 border-text-muted/30'
          }`}>
            {isOpen ? t('portfolio.open') : t('portfolio.closed')}
          </span>
          {position.status === 'partial' && (
            <span className="text-xs px-1.5 py-0.5 rounded border font-mono text-watch bg-watch/10 border-watch/30">
              {t('portfolio.partial')}
            </span>
          )}
        </div>
        <span className="text-xs text-text-muted">{timeAgo}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs mb-2">
        <div>
          <span className="text-text-muted">{t('portfolio.entry')}</span>
          <div className="font-mono">{position.entrySolAmount.toFixed(4)} SOL</div>
        </div>
        <div>
          <span className="text-text-muted">{t('portfolio.tokens')}</span>
          <div className="font-mono">{position.remainingTokenAmount.toFixed(2)}</div>
        </div>
        {isOpen ? (
          <>
            <div>
              <span className="text-text-muted">Unrealized PnL</span>
              <div className={`font-mono font-bold ${pnlColor}`}>
                {pnl >= 0 ? '+' : ''}{pnl.toFixed(4)} SOL
              </div>
            </div>
            <div>
              <span className="text-text-muted">%</span>
              <div className={`font-mono font-bold ${pnlColor}`}>
                {pnlPercent >= 0 ? '+' : ''}{pnlPercent.toFixed(1)}%
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <span className="text-text-muted">{t('portfolio.exit')}</span>
              <div className="font-mono">{(position.exitSolAmount || 0).toFixed(4)} SOL</div>
            </div>
            <div>
              <span className="text-text-muted">Realized PnL</span>
              <div className={`font-mono font-bold ${pnlColor}`}>
                {pnl >= 0 ? '+' : ''}{pnl.toFixed(4)} SOL ({pnlPercent >= 0 ? '+' : ''}{pnlPercent.toFixed(1)}%)
              </div>
            </div>
          </>
        )}
      </div>

      {isOpen && position.exitSignals && position.exitSignals.length > 0 && position.exitSignals[0].type !== 'none' && (
        <div className="mb-2 space-y-1">
          {position.exitSignals.filter(s => s.type !== 'none').map((signal, i) => (
            <ExitSignalBadge key={i} signal={signal} />
          ))}
        </div>
      )}

      {isOpen && (
        <div className="flex gap-2 mt-2">
          <button
            onClick={handleSell}
            className="px-3 py-1.5 text-xs font-mono bg-danger/10 border border-danger/30 text-danger rounded hover:bg-danger/20 transition-colors"
          >
            {t('portfolio.sell')}
          </button>
          <a
            href={getSolscanUrl(position.entryTx)}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 text-xs font-mono bg-bg-surface border border-border text-text-secondary rounded hover:text-text-primary transition-colors"
          >
            {t('portfolio.entryTx')}
          </a>
        </div>
      )}
    </div>
  )
}

function ExitSignalBadge({ signal }: { signal: ExitSignal }) {
  const color = getExitSignalColor(signal.type)
  const label = getExitSignalLabel(signal.type)

  return (
    <div className={`text-xs px-2 py-1 rounded border ${color}`}>
      <div className="flex items-center justify-between">
        <span className="font-mono font-semibold">{label}</span>
        {signal.threshold !== undefined && (
          <span className="font-mono">Threshold: {signal.threshold.toFixed(1)}%</span>
        )}
      </div>
      <p className="mt-0.5 text-text-secondary">{signal.message}</p>
      <p className="mt-0.5 italic">{signal.suggestedAction}</p>
    </div>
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
