'use client'

import { useEffect, useCallback, useState } from 'react'
import { useAppStore } from '@/lib/store'
import { CandidateToken, BuyScore, TokenNarrative } from '@/types'
import { calculateBuyScore, getBuyScoreType, calculateSuggestedMaxBuySize, checkRouteExists, SOLANA_MINTS } from '@/lib/jupiter'
import { generateNarrativeFromCandidate, getNarrativeToneLabel, getNarrativeToneColor } from '@/lib/narrative-engine'
import { formatNumber, shortenAddress } from '@/lib/mock-feed'
import { RiskBadge, CandidateBadge, ScoreMeter, CopyButton, SkeletonRow } from './ui'
import TokenNarrativeCard from './TokenNarrativeCard'
import { useI18n } from '@/i18n'

export default function BuyRecommendationsTable() {
  const { t, lang } = useI18n()
  const {
    candidates,
    settings,
    scanningAddress,
    scanCandidate,
    selectCandidate,
    openTradePanel,
    getFilteredCandidates,
  } = useAppStore()

  const [buyRecs, setBuyRecs] = useState<Array<{ candidate: CandidateToken; buyScore: BuyScore; narrative: TokenNarrative; suggestedMax: number }>>([])
  const [loading, setLoading] = useState(false)

  const evaluateBuyRecommendations = useCallback(async () => {
    setLoading(true)
    const strongCandidates = candidates.filter(c =>
      c.candidateType === 'strong' || c.candidateType === 'watch'
    )

    const results: Array<{ candidate: CandidateToken; buyScore: BuyScore; narrative: TokenNarrative; suggestedMax: number }> = []

    for (const candidate of strongCandidates.slice(0, 20)) {
      try {
        const [routeCheck, whaleRes] = await Promise.all([
          checkRouteExists(
            SOLANA_MINTS.SOL,
            candidate.address,
            Math.floor(settings.defaultBuyAmount * 1e9).toString()
          ),
          fetch('/api/whale', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tokenAddress: candidate.address,
              tokenSymbol: candidate.symbol,
              liquidity: candidate.liquidity,
              marketCap: candidate.marketCap,
            }),
          }).then(r => r.ok ? r.json() : null).catch(() => null),
        ])

        const whaleScore = whaleRes?.whaleScore
        const whaleSignal = whaleRes?.whaleSignal

        const buyScore = calculateBuyScore(
          candidate,
          routeCheck.exists,
          routeCheck.priceImpact,
          candidate.liquidity,
          whaleScore
        )

        const suggestedMax = calculateSuggestedMaxBuySize(
          candidate.liquidity,
          candidate.riskScore,
          routeCheck.priceImpact
        )

        if (buyScore.total >= 70) {
          const narrative = generateNarrativeFromCandidate(
            candidate,
            buyScore.total,
            routeCheck.exists,
            routeCheck.priceImpact,
            whaleScore,
            whaleSignal,
            suggestedMax,
            lang
          )

          results.push({ candidate, buyScore, narrative, suggestedMax })
        }
      } catch {}
    }

    results.sort((a, b) => b.buyScore.total - a.buyScore.total)
    setBuyRecs(results)
    setLoading(false)
  }, [candidates, settings.defaultBuyAmount, lang])

  useEffect(() => {
    if (candidates.length > 0) {
      evaluateBuyRecommendations()
    }
  }, [candidates.length, evaluateBuyRecommendations])

  if (!settings.privateRecommendationMode) return null

  return (
    <section className="mt-8">
      <div className="bg-bg-surface border border-border rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
            <svg className="w-5 h-5 text-safe" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {t('buy.title')}
          </h2>
          <p className="text-xs text-text-muted mt-1">
            {t('buy.subtitle')}
          </p>
          <p className="text-[10px] text-text-muted mt-1">
            {t('candidate.footerDisclaimer')}
          </p>
        </div>

        <div className="overflow-x-auto">
          {loading && (
            <div className="p-4 space-y-1">
              {Array.from({ length: 3 }).map((_, i) => <SkeletonRow key={i} />)}
            </div>
          )}

          {!loading && buyRecs.length === 0 && (
            <div className="p-8 text-center">
              <p className="text-text-secondary">{t('buy.noRecommendations')}</p>
              <p className="text-xs text-text-muted mt-1">
                {t('buy.noRecommendationsDesc')}
              </p>
            </div>
          )}

          {!loading && buyRecs.length > 0 && (
            <>
              <div className="hidden lg:grid lg:grid-cols-[40px_1fr_0.5fr_0.5fr_0.5fr_0.4fr_0.4fr_0.4fr_0.5fr_1.5fr_0.7fr] gap-2 px-4 py-2 text-xs font-mono text-text-muted border-b border-border bg-bg-elevated/50">
                <span>{t('table.rank')}</span>
                <span>{t('table.token')}</span>
                <span>{t('table.buyScore')}</span>
                <span>{t('table.risk')}</span>
                <span>{t('table.candidate')}</span>
                <span>{t('table.marketCap')}</span>
                <span>{t('table.liquidity')}</span>
                <span>{t('table.volume5m')}</span>
                <span>{t('table.maxBuy')}</span>
                <span>{t('table.buyThesis')}</span>
                <span>{t('table.action')}</span>
              </div>

              {buyRecs.map((rec, i) => (
                <BuyRecRow
                  key={rec.candidate.address}
                  rank={i + 1}
                  candidate={rec.candidate}
                  buyScore={rec.buyScore}
                  narrative={rec.narrative}
                  suggestedMax={rec.suggestedMax}
                  isScanning={scanningAddress === rec.candidate.address}
                  onScan={scanCandidate}
                  onViewDetails={selectCandidate}
                  onBuy={(addr) => {
                    const c = candidates.find(c => c.address === addr)
                    if (c) openTradePanel(c)
                  }}
                />
              ))}
            </>
          )}
        </div>

        <div className="p-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
          <span>{t('buy.recCount', { count: buyRecs.length })}</span>
          <span>{t('buy.footerDisclaimer')}</span>
        </div>
      </div>
    </section>
  )
}

function BuyRecRow({
  rank,
  candidate,
  buyScore,
  narrative,
  suggestedMax,
  isScanning,
  onScan,
  onViewDetails,
  onBuy,
}: {
  rank: number
  candidate: CandidateToken
  buyScore: BuyScore
  narrative: TokenNarrative
  suggestedMax: number
  isScanning: boolean
  onScan: (addr: string) => void
  onViewDetails: (addr: string) => void
  onBuy: (addr: string) => void
}) {
  const { t } = useI18n()
  const buyScoreType = getBuyScoreType(buyScore.total)

  const scoreColor = buyScoreType === 'strong' ? 'text-safe' :
    buyScoreType === 'standard' ? 'text-accent-cyan' :
    buyScoreType === 'watch' ? 'text-watch' : 'text-text-muted'

  return (
    <div className="lg:grid lg:grid-cols-[40px_1fr_0.5fr_0.5fr_0.5fr_0.4fr_0.4fr_0.4fr_0.5fr_1.5fr_0.7fr] gap-2 px-4 py-3 border-b border-border/50 hover:bg-bg-elevated/30 transition-colors items-center text-sm">
      {/* Rank */}
      <span className="text-text-muted font-mono text-xs">{rank}</span>

      {/* Token */}
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-safe/10 flex items-center justify-center text-safe text-xs font-bold shrink-0">
          {candidate.symbol?.charAt(0) || '?'}
        </div>
        <div>
          <div className="font-semibold text-text-primary text-sm">{candidate.symbol}</div>
          <div className="text-xs text-text-muted truncate max-w-[100px]">{shortenAddress(candidate.address)}</div>
        </div>
      </div>

      {/* Buy Score */}
      <div className="flex items-center gap-1.5">
        <ScoreMeter score={buyScore.total} size={28} />
        <span className={`font-mono text-xs font-bold ${scoreColor}`}>{buyScore.total}</span>
      </div>

      {/* Risk */}
      <span className="font-mono text-xs">{candidate.riskScore}</span>

      {/* Candidate */}
      <span className="font-mono text-xs">{candidate.candidateScore.total}</span>

      {/* MCap */}
      <span className="font-mono text-xs">{formatNumber(candidate.marketCap)}</span>

      {/* Liq */}
      <span className="font-mono text-xs">{formatNumber(candidate.liquidity)}</span>

      {/* Vol 5m */}
      <span className="font-mono text-xs">{formatNumber(candidate.volume5m)}</span>

      {/* Suggested Max */}
      <span className="font-mono text-xs text-watch">{suggestedMax.toFixed(2)} SOL</span>

      {/* Buy Thesis */}
      <div className="text-xs text-text-secondary truncate" title={narrative.finalInterpretation}>
        {narrative.finalInterpretation}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => onBuy(candidate.address)}
          className="px-3 py-1.5 text-xs font-mono bg-safe/10 border border-safe/30 text-safe rounded hover:bg-safe/20 transition-colors"
        >
          {t('buy.buyButton')}
        </button>
        <button
          onClick={() => onViewDetails(candidate.address)}
          className="p-1.5 text-text-muted hover:text-text-primary transition-colors"
          title="View Details"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
        </button>
      </div>
    </div>
  )
}
