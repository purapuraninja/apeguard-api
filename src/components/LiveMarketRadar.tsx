'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/lib/store'
import { FeedTab, FeedTokenWithStatus, FeedCategory } from '@/types'
import { formatNumber, shortenAddress } from '@/lib/mock-feed'
import { getMomentumColor, getMomentumLabelDisplay, getTrendingColor, getTrendingLabelDisplay, getCategoryDisplayName, getCategoryColor } from '@/lib/feed-engines'
import { RiskBadge, CandidateBadge, CopyButton, SkeletonRow } from './ui'
import { useI18n } from '@/i18n'

export default function LiveMarketRadar() {
  const {
    feedStatus,
    feedTab,
    feedTokens,
    autoRefreshEnabled,
    feedPaused,
    searchQuery,
    scanningAddress,
    initFeed,
    setFeedTab,
    setSearchQuery,
    setAutoRefresh,
    pauseFeed,
    resumeFeed,
    refreshFeed,
    scanFromFeed,
    selectToken,
    getFilteredTokens,
    getTokensByCategory,
  } = useAppStore()

  const { t } = useI18n()

  const tabs: { key: FeedTab; label: string; icon: string }[] = [
    { key: 'all', label: t('category.all'), icon: '◎' },
    { key: 'new-mints', label: t('category.newMints'), icon: '✦' },
    { key: 'migrated', label: t('category.newMigrated'), icon: '⇄' },
    { key: 'top-performers', label: t('category.topPerformers'), icon: '▲' },
    { key: 'trending', label: t('category.trending'), icon: '↗' },
    { key: 'candidates', label: t('category.tradeCandidates'), icon: '◉' },
    { key: 'buy-recs', label: t('category.buyRecommendations'), icon: '★' },
  ]

  const tabDescriptions: Record<FeedTab, string> = {
    'all': t('feed.subtitle'),
    'new-mints': t('feed.newMintsDesc'),
    'migrated': t('feed.migratedDesc'),
    'top-performers': t('feed.topPerformersDesc'),
    'trending': t('feed.trendingDesc'),
    'candidates': t('feed.candidatesDesc'),
    'buy-recs': t('feed.buyRecsDesc'),
  }

  const [tabCounts, setTabCounts] = useState<Record<FeedTab, number>>({
    'all': 0, 'new-mints': 0, 'migrated': 0, 'top-performers': 0, 'trending': 0, 'candidates': 0, 'buy-recs': 0,
  })

  useEffect(() => {
    if (feedTokens.length === 0) {
      initFeed()
    }
  }, [])

  useEffect(() => {
    const counts: Record<FeedTab, number> = {
      'all': feedTokens.length,
      'new-mints': feedTokens.filter(t => t.categories.includes('new_mint')).length,
      'migrated': feedTokens.filter(t => t.categories.includes('new_migrated')).length,
      'top-performers': feedTokens.filter(t => t.categories.includes('top_performer')).length,
      'trending': feedTokens.filter(t => t.categories.includes('trending')).length,
      'candidates': feedTokens.filter(t => t.categories.includes('trade_candidate')).length,
      'buy-recs': feedTokens.filter(t => t.categories.includes('buy_recommendation')).length,
    }
    setTabCounts(counts)
  }, [feedTokens])

  useEffect(() => {
    if (!autoRefreshEnabled || feedPaused) return
    const interval = setInterval(() => refreshFeed(), 30000)
    return () => clearInterval(interval)
  }, [autoRefreshEnabled, feedPaused, refreshFeed])

  const tokens = getFilteredTokens()

  return (
    <section id="feed" className="mt-8">
      <div className="bg-bg-surface border border-border rounded-xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                <svg className="w-5 h-5 text-accent-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                {t('feed.title')}
              </h2>
              <p className="text-xs text-text-muted mt-1">
                {t('feed.subtitle')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoRefreshEnabled}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                  className="rounded border-border bg-bg-elevated"
                />
                {t('feed.autoRefresh')}
              </label>
              <button
                onClick={feedPaused ? resumeFeed : pauseFeed}
                className="px-3 py-1.5 text-xs font-mono bg-bg-elevated border border-border rounded-lg hover:border-accent-cyan/50 transition-colors"
              >
                {feedPaused ? t('feed.resume') : t('feed.pause')}
              </button>
              <button
                onClick={refreshFeed}
                disabled={feedStatus === 'loading'}
                className="px-3 py-1.5 text-xs font-mono bg-bg-elevated border border-border rounded-lg hover:border-accent-cyan/50 transition-colors disabled:opacity-50"
              >
                {feedStatus === 'loading' ? t('general.loading') : t('general.refresh')}
              </button>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-border overflow-x-auto">
          <div className="flex items-center gap-0 min-w-max">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setFeedTab(tab.key)}
                className={`relative px-4 py-2.5 text-xs font-mono transition-colors border-b-2 whitespace-nowrap ${
                  feedTab === tab.key
                    ? 'text-accent-cyan border-accent-cyan bg-accent-cyan/5'
                    : 'text-text-muted border-transparent hover:text-text-secondary hover:bg-bg-elevated/50'
                }`}
              >
                <span className="mr-1.5">{tab.icon}</span>
                {tab.label}
                {tabCounts[tab.key] > 0 && (
                  <span className={`ml-1.5 px-1.5 py-0.5 text-[10px] rounded-full ${
                    feedTab === tab.key ? 'bg-accent-cyan/20 text-accent-cyan' : 'bg-bg-elevated text-text-muted'
                  }`}>
                    {tabCounts[tab.key]}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Description */}
        <div className="px-4 py-2 bg-bg-elevated/30 border-b border-border">
          <p className="text-xs text-text-muted">{tabDescriptions[feedTab]}</p>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-border">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by symbol, name, or address..."
            className="w-full px-3 py-2 text-sm font-mono bg-bg-elevated border border-border rounded-lg text-text-primary placeholder:text-text-muted focus:border-accent-cyan/50 focus:outline-none"
          />
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {feedStatus === 'loading' && tokens.length === 0 && (
            <div className="p-4 space-y-1">
              {Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)}
            </div>
          )}

          {feedStatus === 'error' && (
            <div className="p-8 text-center">
              <p className="text-text-secondary mb-3">{t('feed.error')}</p>
              <button onClick={refreshFeed} className="px-4 py-2 text-xs font-mono bg-bg-elevated border border-border rounded-lg hover:border-accent-cyan/50 transition-colors">
                {t('general.retry')}
              </button>
            </div>
          )}

          {feedStatus === 'paused' && (
            <div className="p-4 text-center">
              <p className="text-text-muted text-sm">{t('feed.paused')}</p>
              <button onClick={resumeFeed} className="mt-2 px-4 py-2 text-xs font-mono bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan rounded-lg hover:bg-accent-cyan/20 transition-colors">
                {t('feed.resume')}
              </button>
            </div>
          )}

          {tokens.length > 0 && (
            <>
              {/* Desktop Header */}
              <div className="hidden lg:grid lg:grid-cols-[1.2fr_0.8fr_0.5fr_0.5fr_0.5fr_0.4fr_0.4fr_0.5fr_0.5fr_0.6fr_0.8fr] gap-2 px-4 py-2 text-xs font-mono text-text-muted border-b border-border bg-bg-elevated/50">
                <span>{t('table.token')}</span>
                <span>{t('table.contract')}</span>
                <span>{t('table.age')}</span>
                <span>{t('table.marketCap')}</span>
                <span>{t('table.liquidity')}</span>
                <span>{t('table.volume5m')}</span>
                <span>{t('table.buysSells')}</span>
                <span>{t('table.priceChange')}</span>
                <span>{t('table.momentum')}</span>
                <span>{t('table.categories')}</span>
                <span>{t('table.action')}</span>
              </div>

              {/* Rows */}
              {tokens.slice(0, 50).map((token) => (
                <FeedRow
                  key={token.address}
                  token={token}
                  isScanning={scanningAddress === token.address}
                  onScan={scanFromFeed}
                  onSelect={selectToken}
                />
              ))}
            </>
          )}

          {feedStatus === 'ready' && tokens.length === 0 && (
            <div className="p-8 text-center">
              <p className="text-text-secondary">{t('feed.empty')}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
          <span>{t('feed.tokenCount', { count: tokens.length })}</span>
          <span>{t('feed.autoRefresh')} {autoRefreshEnabled && !feedPaused ? 'on' : 'off'}</span>
        </div>
      </div>
    </section>
  )
}

function FeedRow({
  token,
  isScanning,
  onScan,
  onSelect,
}: {
  token: FeedTokenWithStatus
  isScanning: boolean
  onScan: (address: string) => void
  onSelect: (address: string) => void
}) {
  const { t } = useI18n()

  return (
    <div className="lg:grid lg:grid-cols-[1.2fr_0.8fr_0.5fr_0.5fr_0.5fr_0.4fr_0.4fr_0.5fr_0.5fr_0.6fr_0.8fr] gap-2 px-4 py-3 border-b border-border/50 hover:bg-bg-elevated/30 transition-colors items-center text-sm">
      {/* Token */}
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-accent-cyan/10 flex items-center justify-center text-accent-cyan text-xs font-bold shrink-0">
          {token.symbol?.charAt(0) || '?'}
        </div>
        <div>
          <div className="font-semibold text-text-primary text-sm">{token.symbol}</div>
          <div className="text-xs text-text-muted truncate max-w-[100px]">{token.name}</div>
        </div>
      </div>

      {/* Contract */}
      <div className="hidden lg:flex items-center gap-1">
        <span className="font-mono text-xs text-text-secondary">{shortenAddress(token.address)}</span>
        <CopyButton text={token.address} />
      </div>

      {/* Age */}
      <span className="text-xs text-text-muted font-mono">{token.age}</span>

      {/* MCap */}
      <span className="font-mono text-xs">{formatNumber(token.marketCap)}</span>

      {/* Liq */}
      <span className="font-mono text-xs">{formatNumber(token.liquidity)}</span>

      {/* Vol 5m */}
      <span className="font-mono text-xs">{formatNumber(token.volume5m)}</span>

      {/* B/S */}
      <span className="font-mono text-xs">{token.buys}/{token.sells}</span>

      {/* Change */}
      <span className={`font-mono text-xs ${token.priceChange >= 0 ? 'text-safe' : 'text-danger'}`}>
        {token.priceChange >= 0 ? '+' : ''}{token.priceChange.toFixed(0)}%
      </span>

      {/* Momentum */}
      <div className="flex items-center gap-1">
        {token.momentumScore !== undefined && (
          <>
            <span className="font-mono text-xs">{token.momentumScore}</span>
            <span className={`text-[10px] px-1 py-0.5 rounded border ${getMomentumColor(token.momentumLabel ?? 'building')}`}>
              {getMomentumLabelDisplay(token.momentumLabel ?? 'building')}
            </span>
          </>
        )}
      </div>

      {/* Categories */}
      <div className="flex flex-wrap gap-1">
        {token.categories.slice(0, 2).map(cat => (
          <span key={cat} className={`text-[10px] px-1 py-0.5 rounded border ${getCategoryColor(cat)}`}>
            {getCategoryDisplayName(cat)}
          </span>
        ))}
        {token.boosted && (
          <span className="text-[10px] px-1 py-0.5 rounded border text-accent-purple bg-accent-purple/10 border-accent-purple/30">
            Boost
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {token.scanResult ? (
          <RiskBadge verdict={token.scanResult.verdict} />
        ) : (
          <button
            onClick={() => onScan(token.address)}
            disabled={isScanning}
            className="px-3 py-1.5 text-xs font-mono bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan rounded hover:bg-accent-cyan/20 transition-colors disabled:opacity-50"
          >
            {isScanning ? '...' : t('scan.scan')}
          </button>
        )}
        <button
          onClick={() => onSelect(token.address)}
          className="p-1.5 text-text-muted hover:text-text-primary transition-colors"
          title={t('scan.viewDetails')}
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
