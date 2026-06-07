'use client'

import { useEffect, useRef } from 'react'
import { useAppStore } from '@/lib/store'
import { formatNumber, shortenAddress } from '@/lib/mock-feed'
import { RiskBadge, CopyButton, SkeletonRow } from '@/components/ui'
import { FeedTokenWithStatus, FeedFilter, SortOption } from '@/types'

const FILTERS: { key: FeedFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'New' },
  { key: 'high-volume', label: 'High Volume' },
  { key: 'pump', label: 'Pump.fun' },
  { key: 'raydium', label: 'Raydium' },
  { key: 'unscanned', label: 'Unscanned' },
  { key: 'clean', label: 'Clean' },
  { key: 'watch', label: 'Watch' },
  { key: 'risky', label: 'Risky' },
  { key: 'danger', label: 'Danger' },
]

const SORTS: { key: SortOption; label: string }[] = [
  { key: 'newest', label: 'Newest' },
  { key: 'highest-vol', label: 'Highest Volume' },
  { key: 'highest-liq', label: 'Highest Liquidity' },
  { key: 'highest-mcap', label: 'Highest MCap' },
  { key: 'lowest-mcap', label: 'Lowest MCap' },
  { key: 'biggest-change', label: 'Biggest Change' },
  { key: 'most-buys', label: 'Most Buys' },
  { key: 'recently-scanned', label: 'Recently Scanned' },
]

function TokenRow({ token }: { token: FeedTokenWithStatus }) {
  const { scanFromFeed, selectedAddress, scanningAddress } = useAppStore()
  const isSelected = selectedAddress === token.address
  const isScanning = scanningAddress === token.address

  const scanBtnLabel = () => {
    if (token.scanStatus === 'scanning' || isScanning) return 'Scanning...'
    if (token.scanStatus === 'failed') return 'Retry'
    if (token.scanStatus === 'scanned') return 'Rescan'
    return 'Scan'
  }

  const priceColor = token.priceChange >= 0 ? 'text-safe' : 'text-danger'
  const pricePrefix = token.priceChange >= 0 ? '+' : ''

  return (
    <div
      className={`group flex items-center gap-3 px-4 py-3 border-b border-border/50 transition-all cursor-pointer hover:bg-bg-elevated/50 ${
        isSelected ? 'bg-accent-cyan/5 border-l-2 border-l-accent-cyan' : 'border-l-2 border-l-transparent'
      }`}
      onClick={() => useAppStore.getState().selectToken(token.address)}
    >
      <div className="flex items-center gap-2.5 min-w-0 w-36 shrink-0">
        <div className="w-8 h-8 rounded-full bg-bg-elevated border border-border flex items-center justify-center text-xs font-bold text-accent-cyan shrink-0">
          {token.symbol.charAt(0)}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-semibold text-text-primary truncate">${token.symbol}</span>
          </div>
          <p className="text-xs text-text-muted truncate">{token.name}</p>
        </div>
      </div>

      <div className="hidden sm:flex items-center gap-1 w-24 shrink-0">
        <span className="text-xs font-mono text-text-secondary">{shortenAddress(token.address)}</span>
        <CopyButton text={token.address} />
      </div>

      <span className="hidden md:block text-xs text-text-muted w-10 shrink-0">{token.age}</span>

      <span className="text-xs font-mono text-text-secondary w-16 shrink-0">{formatNumber(token.marketCap)}</span>

      <span className="text-xs font-mono text-text-secondary w-16 shrink-0">{formatNumber(token.liquidity)}</span>

      <span className="hidden lg:block text-xs font-mono text-text-secondary w-16 shrink-0">{formatNumber(token.volume5m)}</span>

      <span className="hidden lg:block text-xs text-text-muted w-16 shrink-0">
        {token.buys}/{token.sells}
      </span>

      <span className={`text-xs font-mono font-medium w-16 shrink-0 ${priceColor}`}>
        {pricePrefix}{token.priceChange}%
      </span>

      <span className="hidden md:block text-xs w-16 shrink-0">
        <span className={`px-1.5 py-0.5 rounded text-xs ${
          token.source === 'Pump.fun' ? 'bg-accent-purple/10 text-accent-purple' : 'bg-accent-cyan/10 text-accent-cyan'
        }`}>
          {token.source === 'Pump.fun' ? 'Pump' : 'Raydium'}
        </span>
      </span>

      <div className="w-16 shrink-0 flex justify-center">
        {token.scanStatus === 'scanned' && token.scanResult ? (
          <RiskBadge verdict={token.scanResult.verdict} />
        ) : (
          <span className="text-xs text-text-muted">--</span>
        )}
      </div>

      <div className="w-20 shrink-0 flex justify-end">
        <button
          onClick={e => { e.stopPropagation(); scanFromFeed(token.address) }}
          disabled={isScanning || (scanningAddress !== null && scanningAddress !== token.address)}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
            token.scanStatus === 'failed'
              ? 'bg-danger/10 text-danger border border-danger/30 hover:bg-danger/20'
              : token.scanStatus === 'scanned'
              ? 'bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/30 hover:bg-accent-cyan/20'
              : 'bg-bg-elevated text-text-primary border border-border hover:border-accent-cyan/50 hover:text-accent-cyan'
          } disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          {isScanning && (
            <svg className="animate-spin w-3 h-3 inline mr-1" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
              <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          )}
          {scanBtnLabel()}
        </button>
      </div>
    </div>
  )
}

export default function LiveTokenFeedTable() {
  const {
    feedStatus,
    feedPaused,
    feedFilter,
    sortOption,
    searchQuery,
    autoRefreshEnabled,
    lastFeedUpdatedAt,
    initFeed,
    refreshFeed,
    pauseFeed,
    resumeFeed,
    setAutoRefresh,
    setFeedFilter,
    setSortOption,
    setSearchQuery,
    getFilteredTokens,
  } = useAppStore()

  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    initFeed()
  }, [initFeed])

  useEffect(() => {
    if (autoRefreshEnabled && !feedPaused) {
      intervalRef.current = setInterval(() => {
        refreshFeed()
      }, 30000)
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [autoRefreshEnabled, feedPaused, refreshFeed])

  const tokens = getFilteredTokens()

  const timeSince = lastFeedUpdatedAt
    ? `${Math.floor((Date.now() - lastFeedUpdatedAt) / 1000)}s ago`
    : '--'

  return (
    <section id="feed">
      <div className="bg-bg-surface border border-border rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold text-text-primary">Live Token Feed</h2>
              <p className="text-xs text-text-muted mt-0.5">Scan tokens directly from the table. No copy-paste needed.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setAutoRefresh(!autoRefreshEnabled)}
                className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors ${
                  autoRefreshEnabled
                    ? 'bg-safe/10 text-safe border-safe/30'
                    : 'bg-bg-elevated text-text-muted border-border'
                }`}
              >
                Auto {autoRefreshEnabled ? 'On' : 'Off'}
              </button>
              <button
                onClick={feedPaused ? resumeFeed : pauseFeed}
                className={`px-2.5 py-1.5 text-xs rounded-lg border transition-colors ${
                  feedPaused
                    ? 'bg-watch/10 text-watch border-watch/30'
                    : 'bg-bg-elevated text-text-secondary border-border hover:text-text-primary'
                }`}
              >
                {feedPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                onClick={refreshFeed}
                disabled={feedPaused}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-border bg-bg-elevated text-text-secondary hover:text-text-primary disabled:opacity-40 transition-colors"
              >
                Refresh
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by symbol, name, or address..."
              className="flex-1 px-3 py-2 bg-bg border border-border rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-cyan/50 font-mono"
            />
            <select
              value={sortOption}
              onChange={e => setSortOption(e.target.value as SortOption)}
              className="px-3 py-2 bg-bg border border-border rounded-lg text-sm text-text-secondary focus:outline-none cursor-pointer"
            >
              {SORTS.map(s => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5 mt-3">
            {FILTERS.map(f => (
              <button
                key={f.key}
                onClick={() => setFeedFilter(f.key)}
                className={`px-2.5 py-1 text-xs rounded-lg transition-colors ${
                  feedFilter === f.key
                    ? 'bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/30'
                    : 'text-text-muted hover:text-text-secondary border border-transparent hover:border-border'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="hidden lg:grid grid-cols-[144px_96px_40px_64px_64px_64px_64px_64px_64px_64px_80px_80px] gap-3 px-4 py-2 bg-bg-elevated/50 text-xs text-text-muted font-medium border-b border-border/50">
          <span>Token</span>
          <span>Contract</span>
          <span>Age</span>
          <span>MCap</span>
          <span>Liq</span>
          <span>Vol 5m</span>
          <span>B/S</span>
          <span>Change</span>
          <span>Source</span>
          <span className="text-center">Risk</span>
          <span className="text-right">Action</span>
        </div>

        <div className="min-h-[400px]">
          {feedStatus === 'loading' && (
            <div className="p-4 space-y-1">
              {Array.from({ length: 8 }).map((_, i) => (
                <SkeletonRow key={i} />
              ))}
              <p className="text-center text-xs text-text-muted py-4">Loading live token feed...</p>
            </div>
          )}

          {feedStatus === 'error' && (
            <div className="flex flex-col items-center justify-center py-16">
              <p className="text-sm text-text-muted mb-3">Live feed is temporarily unavailable.</p>
              <button onClick={refreshFeed} className="px-4 py-2 text-xs bg-bg-elevated border border-border rounded-lg text-text-primary hover:border-accent-cyan/50">
                Retry
              </button>
            </div>
          )}

          {feedStatus === 'paused' && (
            <div className="flex flex-col items-center justify-center py-16">
              <span className="px-3 py-1 text-xs bg-watch/10 text-watch border border-watch/30 rounded-full mb-3">Feed paused</span>
              <button onClick={resumeFeed} className="px-4 py-2 text-xs bg-bg-elevated border border-border rounded-lg text-text-primary hover:border-accent-cyan/50">
                Resume
              </button>
            </div>
          )}

          {feedStatus === 'ready' && tokens.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16">
              <p className="text-sm text-text-muted mb-3">No tokens match your filters.</p>
              <button onClick={() => { setFeedFilter('all'); setSearchQuery('') }} className="px-4 py-2 text-xs bg-bg-elevated border border-border rounded-lg text-text-primary hover:border-accent-cyan/50">
                Clear Filters
              </button>
            </div>
          )}

          {feedStatus === 'ready' && tokens.length > 0 && (
            <div>
              {tokens.map(token => (
                <TokenRow key={token.address} token={token} />
              ))}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-border/50 flex items-center justify-between text-xs text-text-muted">
          <span>{tokens.length} tokens</span>
          <span>Updated {timeSince}</span>
        </div>
      </div>
    </section>
  )
}
