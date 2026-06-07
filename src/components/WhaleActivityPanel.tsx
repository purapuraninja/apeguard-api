'use client'

import { useState, useEffect, useCallback } from 'react'
import { WhaleActivityResult, WhaleEvent, WhaleSignal } from '@/types'
import { getWhaleSignalColor, getWhaleSignalLabel, getWhaleScoreColor, getWhaleScoreLabel } from '@/lib/whale-engine'
import { shortenAddress, formatNumber } from '@/lib/mock-feed'
import { ScoreMeter, CopyButton } from './ui'

interface WhaleActivityPanelProps {
  tokenAddress: string
  tokenSymbol: string
  liquidity?: number
  marketCap?: number
  scanResult?: any
  dexData?: any
}

export default function WhaleActivityPanel({
  tokenAddress,
  tokenSymbol,
  liquidity,
  marketCap,
  scanResult,
  dexData,
}: WhaleActivityPanelProps) {
  const [result, setResult] = useState<WhaleActivityResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchWhaleData = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/whale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tokenAddress,
          tokenSymbol,
          liquidity,
          marketCap,
          scanResult,
          dexData,
        }),
      })

      if (!res.ok) {
        throw new Error('Failed to fetch whale data')
      }

      const data = await res.json()
      setResult(data)
    } catch (err: any) {
      setError(err.message || 'Failed to load whale activity')
    } finally {
      setLoading(false)
    }
  }, [tokenAddress, tokenSymbol, liquidity, marketCap, scanResult, dexData])

  useEffect(() => {
    fetchWhaleData()
  }, [fetchWhaleData])

  if (loading) {
    return (
      <div className="bg-bg-elevated rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <svg className="w-5 h-5 text-accent-cyan animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm font-semibold text-text-primary">Whale Activity</span>
        </div>
        <div className="flex items-center gap-2 text-text-muted text-sm">
          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Analyzing whale activity...
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-bg-elevated rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <svg className="w-5 h-5 text-accent-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm font-semibold text-text-primary">Whale Activity</span>
        </div>
        <p className="text-text-muted text-xs">{error}</p>
        <button
          onClick={fetchWhaleData}
          className="mt-2 px-3 py-1.5 text-xs font-mono bg-bg-surface border border-border rounded hover:border-accent-cyan/50 transition-colors"
        >
          Retry
        </button>
      </div>
    )
  }

  if (!result) return null

  return (
    <div className="bg-bg-elevated rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-accent-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm font-semibold text-text-primary">Whale Activity</span>
        </div>
        <span className={`text-xs px-2 py-1 rounded border font-mono ${getWhaleSignalColor(result.whaleSignal)}`}>
          {getWhaleSignalLabel(result.whaleSignal)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-bg-surface rounded p-3 text-center">
          <div className="flex justify-center mb-1">
            <ScoreMeter score={result.whaleScore} size={40} />
          </div>
          <div className={`text-lg font-mono font-bold ${getWhaleScoreColor(result.whaleScore)}`}>
            {result.whaleScore}
          </div>
          <div className="text-xs text-text-muted">Whale Score</div>
        </div>

        <div className="bg-bg-surface rounded p-3">
          <div className="text-xs text-text-muted mb-2">Confidence</div>
          <div className={`text-sm font-mono font-semibold ${
            result.confidence === 'High' ? 'text-safe' :
            result.confidence === 'Medium' ? 'text-watch' :
            'text-text-muted'
          }`}>
            {result.confidence.charAt(0).toUpperCase() + result.confidence.slice(1)}
          </div>
          {result.confidence === 'Low' && (
            <div className="text-xs text-text-muted mt-1">
              Low confidence - data incomplete
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="bg-bg-surface rounded p-2 text-center">
          <div className={`text-sm font-mono font-bold ${
            (result.netWhaleFlowUsd || 0) >= 0 ? 'text-safe' : 'text-danger'
          }`}>
            {(result.netWhaleFlowUsd || 0) >= 0 ? '+' : ''}{formatNumber(result.netWhaleFlowUsd || 0)}
          </div>
          <div className="text-xs text-text-muted">Net Flow</div>
        </div>
        <div className="bg-bg-surface rounded p-2 text-center">
          <div className="text-sm font-mono font-bold text-safe">
            {result.whaleBuyCount || 0}
          </div>
          <div className="text-xs text-text-muted">Large Buys</div>
        </div>
        <div className="bg-bg-surface rounded p-2 text-center">
          <div className="text-sm font-mono font-bold text-danger">
            {result.whaleSellCount || 0}
          </div>
          <div className="text-xs text-text-muted">Large Sells</div>
        </div>
      </div>

      <div className="mb-4">
        <p className="text-xs text-text-secondary">{result.explanation}</p>
      </div>

      {result.warnings.length > 0 && (
        <div className="mb-4">
          <div className="text-xs text-risk mb-1">Warnings:</div>
          {result.warnings.slice(0, 3).map((warning, i) => (
            <p key={i} className="text-xs text-text-muted">- {warning}</p>
          ))}
        </div>
      )}

      {result.topEvents.length > 0 && (
        <div>
          <div className="text-xs text-text-muted mb-2">Recent Whale Events:</div>
          <div className="space-y-1">
            {result.topEvents.slice(0, 5).map((event, i) => (
              <WhaleEventRow key={i} event={event} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
        <div className="flex items-center gap-1">
          {result.dataSources.map(source => (
            <span key={source} className="text-[10px] px-1 py-0.5 bg-bg-surface border border-border rounded text-text-muted">
              {source}
            </span>
          ))}
        </div>
        <button
          onClick={fetchWhaleData}
          className="text-xs text-text-muted hover:text-accent-cyan transition-colors"
        >
          Refresh
        </button>
      </div>
    </div>
  )
}

function WhaleEventRow({ event }: { event: WhaleEvent }) {
  const typeColors: Record<string, string> = {
    large_buy: 'text-safe',
    large_sell: 'text-danger',
    large_transfer_in: 'text-accent-cyan',
    large_transfer_out: 'text-risk',
    top_holder_increase: 'text-safe',
    top_holder_decrease: 'text-risk',
    dex_swap: 'text-accent-cyan',
    cex_flow_possible: 'text-watch',
    unknown: 'text-text-muted',
  }

  const typeLabels: Record<string, string> = {
    large_buy: 'Buy',
    large_sell: 'Sell',
    large_transfer_in: 'Transfer In',
    large_transfer_out: 'Transfer Out',
    top_holder_increase: 'Holder +',
    top_holder_decrease: 'Holder -',
    dex_swap: 'Swap',
    cex_flow_possible: 'CEX Flow',
    unknown: 'Unknown',
  }

  return (
    <div className="flex items-center justify-between text-xs py-1">
      <div className="flex items-center gap-2">
        <span className={`font-mono ${typeColors[event.type] || 'text-text-muted'}`}>
          {typeLabels[event.type] || event.type}
        </span>
        {event.walletAddress && (
          <span className="text-text-muted">{shortenAddress(event.walletAddress)}</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {event.amountUsd && (
          <span className="font-mono text-text-secondary">${event.amountUsd.toFixed(0)}</span>
        )}
        {event.txHash && (
          <a
            href={`https://solscan.io/tx/${event.txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-cyan hover:underline"
          >
            TX
          </a>
        )}
      </div>
    </div>
  )
}
