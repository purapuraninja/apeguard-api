'use client'

import { useEffect, useCallback } from 'react'
import { useAppStore } from '@/lib/store'
import { CandidateFilter, CandidateSort, CandidateToken } from '@/types'
import { RiskBadge, CandidateBadge, ScoreMeter, CopyButton, SkeletonRow } from './ui'
import { formatNumber, shortenAddress } from '@/lib/mock-feed'
import { useI18n } from '@/i18n'

export default function TradeCandidatesTable() {
  const {
    candidateStatus,
    candidateFilter,
    candidateSort,
    candidateConfig,
    autoRefreshCandidates,
    lastCandidateUpdate,
    scanningAddress,
    setCandidateFilter,
    setCandidateSort,
    setCandidateConfig,
    setAutoRefreshCandidates,
    refreshCandidates,
    scanCandidate,
    selectCandidate,
    getFilteredCandidates,
    pinCandidate,
    unpinCandidate,
  } = useAppStore()

  const { t } = useI18n()

  const candidateFilters: { key: CandidateFilter; label: string }[] = [
    { key: 'all', label: t('candidate.allCandidates') },
    { key: 'strong', label: t('candidate.strong') },
    { key: 'watch', label: t('candidate.watch') },
    { key: 'speculative', label: t('candidate.speculative') },
    { key: 'high-liq', label: t('candidate.highLiquidity') },
    { key: 'high-vol', label: t('candidate.highVolume') },
    { key: 'new', label: t('candidate.newTokens') },
    { key: 'pump', label: t('candidate.pump') },
    { key: 'raydium', label: t('candidate.raydium') },
    { key: 'clean', label: t('candidate.cleanOnly') },
    { key: 'watch-verdict', label: t('candidate.watchOnly') },
    { key: 'recently-scanned', label: t('candidate.recentlyScanned') },
  ]

  const sortOptions: { key: CandidateSort; label: string }[] = [
    { key: 'highest-score', label: 'Highest Candidate Score' },
    { key: 'highest-risk', label: 'Highest Risk Score' },
    { key: 'highest-vol', label: 'Highest 5m Volume' },
    { key: 'highest-liq', label: 'Highest Liquidity' },
    { key: 'newest', label: 'Newest' },
    { key: 'biggest-change', label: 'Biggest Price Change' },
    { key: 'best-bs-ratio', label: 'Best Buy/Sell Ratio' },
    { key: 'last-updated', label: 'Last Updated' },
  ]

  const candidates = getFilteredCandidates()

  useEffect(() => {
    if (!autoRefreshCandidates) return
    const interval = setInterval(() => {
      refreshCandidates()
    }, 30000)
    return () => clearInterval(interval)
  }, [autoRefreshCandidates, refreshCandidates])

  const handleScan = useCallback((address: string) => {
    scanCandidate(address)
  }, [scanCandidate])

  const handleViewDetails = useCallback((address: string) => {
    selectCandidate(address)
  }, [selectCandidate])

  return (
    <section className="mt-8">
      <div className="bg-bg-surface border border-border rounded-xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                <svg className="w-5 h-5 text-accent-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {t('category.tradeCandidates')}
              </h2>
              <p className="text-xs text-text-muted mt-1">
                {t('candidate.noCandidatesDesc')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoRefreshCandidates}
                  onChange={(e) => setAutoRefreshCandidates(e.target.checked)}
                  className="rounded border-border bg-bg-elevated"
                />
                {t('candidate.autoRefresh')}
              </label>
              <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={candidateConfig.showSpeculative}
                  onChange={(e) => setCandidateConfig({ showSpeculative: e.target.checked })}
                  className="rounded border-border bg-bg-elevated"
                />
                {t('candidate.showSpeculative')}
              </label>
              <button
                onClick={refreshCandidates}
                className="px-3 py-1.5 text-xs font-mono bg-bg-elevated border border-border rounded-lg hover:border-accent-cyan/50 transition-colors"
              >
                {t('general.refresh')}
              </button>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="p-3 border-b border-border overflow-x-auto">
          <div className="flex items-center gap-2 flex-wrap">
            {candidateFilters.map(f => (
              <button
                key={f.key}
                onClick={() => setCandidateFilter(f.key)}
                className={`px-3 py-1 text-xs font-mono rounded-full border transition-colors ${
                  candidateFilter === f.key
                    ? 'bg-accent-cyan/10 border-accent-cyan/50 text-accent-cyan'
                    : 'bg-bg-elevated border-border text-text-secondary hover:text-text-primary'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sort & Config */}
        <div className="p-3 border-b border-border flex flex-col sm:flex-row gap-3">
          <select
            value={candidateSort}
            onChange={(e) => setCandidateSort(e.target.value as CandidateSort)}
            className="px-3 py-1.5 text-xs font-mono bg-bg-elevated border border-border rounded-lg text-text-secondary"
          >
            {sortOptions.map(o => (
              <option key={o.key} value={o.key}>{o.label}</option>
            ))}
          </select>
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <span>Min Score:</span>
            <input
              type="range"
              min={0}
              max={100}
              value={candidateConfig.minCandidateScore}
              onChange={(e) => setCandidateConfig({ minCandidateScore: parseInt(e.target.value) })}
              className="w-24"
            />
            <span className="font-mono text-text-secondary w-8">{candidateConfig.minCandidateScore}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <span>Min Liq:</span>
            <input
              type="number"
              value={candidateConfig.minLiquidity}
              onChange={(e) => setCandidateConfig({ minLiquidity: parseInt(e.target.value) || 0 })}
              className="w-20 px-2 py-1 text-xs font-mono bg-bg-elevated border border-border rounded"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {candidateStatus === 'loading' && (
            <div className="p-8 text-center">
              <div className="inline-flex items-center gap-2 text-text-secondary">
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                {t('feed.loading')}
              </div>
            </div>
          )}

          {candidateStatus === 'error' && (
            <div className="p-8 text-center">
              <p className="text-text-secondary mb-3">{t('feed.error')}</p>
              <button
                onClick={refreshCandidates}
                className="px-4 py-2 text-xs font-mono bg-bg-elevated border border-border rounded-lg hover:border-accent-cyan/50 transition-colors"
              >
                {t('general.retry')}
              </button>
            </div>
          )}

          {candidateStatus === 'empty' && (
            <div className="p-8 text-center">
              <p className="text-text-secondary mb-2">{t('candidate.noCandidates')}</p>
              <p className="text-xs text-text-muted">
                {t('candidate.noCandidatesDesc')}
              </p>
            </div>
          )}

          {candidateStatus === 'ready' && candidates.length > 0 && (
            <>
              {/* Desktop Table Header */}
              <div className="hidden lg:grid lg:grid-cols-[40px_1fr_0.7fr_0.7fr_0.5fr_0.5fr_0.5fr_0.4fr_0.4fr_0.4fr_1.2fr_0.7fr] gap-2 px-4 py-2 text-xs font-mono text-text-muted border-b border-border bg-bg-elevated/50">
                <span>#</span>
                <span>{t('table.token')}</span>
                <span>{t('table.contract')}</span>
                <span>{t('table.candidateType')}</span>
                <span>{t('table.score')}</span>
                <span>{t('table.risk')}</span>
                <span>{t('table.verdict')}</span>
                <span>{t('table.mcap')}</span>
                <span>{t('table.liq')}</span>
                <span>{t('table.vol5m')}</span>
                <span>{t('table.whyListed')}</span>
                <span>{t('table.actions')}</span>
              </div>

              {/* Rows */}
              {candidates.map((candidate, i) => (
                <CandidateRow
                  key={candidate.address}
                  candidate={candidate}
                  rank={i + 1}
                  isScanning={scanningAddress === candidate.address}
                  onScan={handleScan}
                  onViewDetails={handleViewDetails}
                  onPin={pinCandidate}
                  onUnpin={unpinCandidate}
                />
              ))}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
          <span>{t('candidate.candidateCount', { count: candidates.length })}</span>
          <span>{t('candidate.footerDisclaimer')}</span>
        </div>
      </div>
    </section>
  )
}

function CandidateRow({
  candidate,
  rank,
  isScanning,
  onScan,
  onViewDetails,
  onPin,
  onUnpin,
}: {
  candidate: CandidateToken
  rank: number
  isScanning: boolean
  onScan: (address: string) => void
  onViewDetails: (address: string) => void
  onPin: (address: string) => void
  onUnpin: (address: string) => void
}) {
  const { t } = useI18n()
  const timeAgo = getTimeAgo(candidate.lastUpdated)

  return (
    <div className="lg:grid lg:grid-cols-[40px_1fr_0.7fr_0.7fr_0.5fr_0.5fr_0.5fr_0.4fr_0.4fr_0.4fr_1.2fr_0.7fr] gap-2 px-4 py-3 border-b border-border/50 hover:bg-bg-elevated/30 transition-colors items-center text-sm">
      {/* Rank */}
      <span className="text-text-muted font-mono text-xs">{rank}</span>

      {/* Token */}
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-accent-cyan/10 flex items-center justify-center text-accent-cyan text-xs font-bold shrink-0">
          {candidate.symbol?.charAt(0) || '?'}
        </div>
        <div>
          <div className="font-semibold text-text-primary text-sm">{candidate.symbol}</div>
          <div className="text-xs text-text-muted truncate max-w-[120px]">{candidate.name}</div>
        </div>
      </div>

      {/* Contract */}
      <div className="hidden lg:flex items-center gap-1">
        <span className="font-mono text-xs text-text-secondary">{shortenAddress(candidate.address)}</span>
        <CopyButton text={candidate.address} />
      </div>

      {/* Candidate Type */}
      <div>
        <CandidateBadge type={candidate.candidateType} />
      </div>

      {/* Score */}
      <div className="flex items-center gap-1.5">
        <ScoreMeter score={candidate.candidateScore.total} size={32} />
        <span className="font-mono text-xs font-semibold">{candidate.candidateScore.total}</span>
      </div>

      {/* Risk */}
      <span className="font-mono text-xs">{candidate.riskScore}</span>

      {/* Verdict */}
      <RiskBadge verdict={candidate.verdict} />

      {/* MCap */}
      <span className="font-mono text-xs">{formatNumber(candidate.marketCap)}</span>

      {/* Liq */}
      <span className="font-mono text-xs">{formatNumber(candidate.liquidity)}</span>

      {/* Vol 5m */}
      <span className="font-mono text-xs">{formatNumber(candidate.volume5m)}</span>

      {/* Why Listed */}
      <div className="text-xs text-text-secondary truncate" title={candidate.narrative?.finalInterpretation || candidate.mainReason}>
        {candidate.narrative?.finalInterpretation || candidate.mainReason}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => onScan(candidate.address)}
          disabled={isScanning}
          className="px-3 py-1.5 text-xs font-mono bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan rounded hover:bg-accent-cyan/20 transition-colors disabled:opacity-50"
        >
          {isScanning ? (
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              {t('scan.scanning')}
            </span>
          ) : t('scan.scan')}
        </button>
        <button
          onClick={() => onViewDetails(candidate.address)}
          className="px-3 py-1.5 text-xs font-mono bg-bg-elevated border border-border text-text-secondary rounded hover:text-text-primary transition-colors"
        >
          {t('scan.details')}
        </button>
        <button
          onClick={() => candidate.pinned ? onUnpin(candidate.address) : onPin(candidate.address)}
          className={`p-1.5 rounded transition-colors ${
            candidate.pinned
              ? 'text-accent-purple bg-accent-purple/10'
              : 'text-text-muted hover:text-text-secondary'
          }`}
          title={candidate.pinned ? t('scan.unpin') : t('scan.pin')}
        >
          <svg className="w-3.5 h-3.5" fill={candidate.pinned ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
          </svg>
        </button>
      </div>
    </div>
  )
}

function getTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ago`
}
