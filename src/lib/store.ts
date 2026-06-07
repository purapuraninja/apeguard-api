import { create } from 'zustand'
import {
  FeedTokenWithStatus,
  ScanResult,
  FeedFilter,
  SortOption,
  FeedTab,
  FeedCategory,
  CandidateToken,
  CandidateFilter,
  CandidateSort,
  CandidateConfig,
  TradeHistoryEntry,
  TradeDirection,
  AppSettings,
  DexMarketData,
  WhaleActivityResult,
  WhaleAlert,
  WhaleConfig,
  Position,
} from '@/types'
import { generateMockTokens } from './mock-feed'
import { scanToken } from './scan-engine'
import { evaluateAllCandidates, DEFAULT_CONFIG } from './candidate-engine'
import { evaluateExitSignals } from './exit-engine'

interface AppState {
  feedTokens: FeedTokenWithStatus[]
  selectedAddress: string | null
  scanningAddress: string | null
  scanResultsByAddress: Record<string, ScanResult>
  recentScans: ScanResult[]
  feedStatus: 'loading' | 'ready' | 'error' | 'paused'
  autoRefreshEnabled: boolean
  feedPaused: boolean
  feedFilter: FeedFilter
  feedTab: FeedTab
  sortOption: SortOption
  searchQuery: string
  lastFeedUpdatedAt: number
  scanCooldowns: Record<string, number>

  candidates: CandidateToken[]
  candidateFilter: CandidateFilter
  candidateSort: CandidateSort
  candidateConfig: CandidateConfig
  candidateStatus: 'loading' | 'ready' | 'error' | 'empty'
  selectedCandidateAddress: string | null
  autoRefreshCandidates: boolean
  lastCandidateUpdate: number

  dexMarketData: Map<string, DexMarketData>
  tradeHistory: TradeHistoryEntry[]
  tradePanelToken: CandidateToken | null
  tradePanelDirection: TradeDirection
  settings: AppSettings
  settingsOpen: boolean

  whaleData: Map<string, WhaleActivityResult>
  whaleAlerts: WhaleAlert[]
  whaleConfig: WhaleConfig

  positions: Position[]

  initFeed: () => Promise<void>
  refreshFeed: () => Promise<void>
  pauseFeed: () => void
  resumeFeed: () => void
  setAutoRefresh: (enabled: boolean) => void
  setFeedFilter: (filter: FeedFilter) => void
  setFeedTab: (tab: FeedTab) => void
  setSortOption: (option: SortOption) => void
  setSearchQuery: (query: string) => void
  selectToken: (address: string | null) => void
  scanFromFeed: (address: string) => Promise<void>
  scanManual: (address: string) => Promise<void>
  rescanToken: (address: string) => Promise<void>
  getFilteredTokens: () => FeedTokenWithStatus[]
  getTokensByCategory: (category: FeedCategory) => FeedTokenWithStatus[]

  refreshCandidates: () => void
  setCandidateFilter: (filter: CandidateFilter) => void
  setCandidateSort: (sort: CandidateSort) => void
  setCandidateConfig: (config: Partial<CandidateConfig>) => void
  selectCandidate: (address: string | null) => void
  setAutoRefreshCandidates: (enabled: boolean) => void
  scanCandidate: (address: string) => Promise<void>
  getFilteredCandidates: () => CandidateToken[]
  pinCandidate: (address: string) => void
  unpinCandidate: (address: string) => void

  setDexMarketData: (address: string, data: DexMarketData) => void
  getDexMarketData: (address: string) => DexMarketData | undefined
  addTradeHistory: (entry: TradeHistoryEntry) => void
  openTradePanel: (token: CandidateToken, direction?: TradeDirection) => void
  closeTradePanel: () => void
  updateSettings: (settings: Partial<AppSettings>) => void
  toggleSettings: () => void
  advancedMode: boolean
  toggleAdvancedMode: () => void

  setWhaleData: (address: string, data: WhaleActivityResult) => void
  getWhaleData: (address: string) => WhaleActivityResult | undefined
  addWhaleAlert: (alert: WhaleAlert) => void
  markWhaleAlertRead: (id: string) => void
  updateWhaleConfig: (config: Partial<WhaleConfig>) => void

  openPosition: (position: Omit<Position, 'id' | 'status' | 'remainingTokenAmount'>) => void
  closePosition: (id: string, exitTx: string, exitSolAmount: number, exitTokenAmount: number) => void
  partialClosePosition: (id: string, exitTx: string, exitSolAmount: number, exitTokenAmount: number) => void
  updatePositionPrice: (id: string, currentPriceSolPerToken: number) => void
  updatePosition: (id: string, updates: Partial<Position>) => void
  getOpenPositions: () => Position[]
  getPositionByToken: (tokenAddress: string) => Position | undefined
}

const SCAN_COOLDOWN_MS = 5000

export const useAppStore = create<AppState>((set, get) => ({
  feedTokens: [],
  selectedAddress: null,
  scanningAddress: null,
  scanResultsByAddress: {},
  recentScans: [],
  feedStatus: 'loading',
  autoRefreshEnabled: true,
  feedPaused: false,
  feedFilter: 'all',
  feedTab: 'all',
  sortOption: 'newest',
  searchQuery: '',
  lastFeedUpdatedAt: 0,
  scanCooldowns: {},

  candidates: [],
  candidateFilter: 'all',
  candidateSort: 'highest-score',
  candidateConfig: { ...DEFAULT_CONFIG },
  candidateStatus: 'empty',
  selectedCandidateAddress: null,
  autoRefreshCandidates: true,
  lastCandidateUpdate: 0,

  dexMarketData: new Map(),
  tradeHistory: [],
  tradePanelToken: null,
  tradePanelDirection: 'buy',
  settings: {
    defaultBuyAmount: 0.1,
    maxBuyAmount: 1,
    defaultSlippage: 3,
    maxSlippage: 15,
    defaultQuoteToken: 'SOL',
    minRiskScoreForBuy: 70,
    minCandidateScoreForBuy: 80,
    minLiquidityForBuy: 10000,
    maxPriceImpact: 5,
    advancedMode: false,
    privateRecommendationMode: true,
    jupiterQuoteCheckEnabled: true,
    dexScreenerEnabled: true,
    autoRefreshInterval: 30000,
    dryRunEnabled: true,
    exitLogicEnabled: true,
    takeProfitPct: 50,
    stopLossPct: 30,
    trailingStopPct: 20,
    maxHoldMinutes: 60,
    partialSellPct: 50,
  },
  settingsOpen: false,
  advancedMode: false,

  whaleData: new Map(),
  whaleAlerts: [],
  whaleConfig: {
    enabled: true,
    okxEnabled: true,
    onChainEnabled: true,
    windowMinutes: 15,
    largeTxUsdThreshold: 1000,
    largeTxLiquidityPct: 1,
    topHolderCount: 10,
    minConfidenceForBoost: 'Medium',
    alertOnAccumulation: true,
    alertOnSelling: true,
    alertOnDevSelling: true,
    alertOnTopHolderDistribution: true,
  },

  positions: [],

  initFeed: async () => {
    set({ feedStatus: 'loading' })
    try {
      const dexScreenerEnabled = get().settings.dexScreenerEnabled
      const tokens = await generateMockTokens(25, dexScreenerEnabled)
      const feedTokens: FeedTokenWithStatus[] = tokens.map(t => ({
        ...t,
        scanStatus: 'idle' as const,
      }))
      set({ feedTokens, feedStatus: 'ready', lastFeedUpdatedAt: Date.now() })
    } catch {
      set({ feedStatus: 'error' })
    }
  },

  refreshFeed: async () => {
    const state = get()
    if (state.feedPaused) return
    set({ feedStatus: 'loading' })
    try {
      const dexScreenerEnabled = state.settings.dexScreenerEnabled
      const tokens = await generateMockTokens(25, dexScreenerEnabled)
      const existingResults = state.scanResultsByAddress
      const feedTokens: FeedTokenWithStatus[] = tokens.map(t => {
        const existing = existingResults[t.address]
        return {
          ...t,
          scanStatus: existing ? 'scanned' as const : 'idle' as const,
          scanResult: existing,
        }
      })
      const candidates = evaluateAllCandidates(feedTokens, state.candidateConfig)
      set({
        feedTokens,
        feedStatus: 'ready',
        lastFeedUpdatedAt: Date.now(),
        candidates,
        candidateStatus: candidates.length > 0 ? 'ready' : 'empty',
        lastCandidateUpdate: Date.now(),
      })
    } catch {
      set({ feedStatus: 'error' })
    }
  },

  pauseFeed: () => set({ feedPaused: true, feedStatus: 'paused' }),
  resumeFeed: () => {
    set({ feedPaused: false, feedStatus: 'ready' })
    get().refreshFeed()
  },

  setAutoRefresh: (enabled) => set({ autoRefreshEnabled: enabled }),
  setFeedFilter: (filter) => set({ feedFilter: filter }),
  setFeedTab: (tab) => set({ feedTab: tab }),
  setSortOption: (option) => set({ sortOption: option }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  selectToken: (address) => set({ selectedAddress: address }),

  scanFromFeed: async (address: string) => {
    const state = get()
    const cooldown = state.scanCooldowns[address]
    if (cooldown && Date.now() - cooldown < SCAN_COOLDOWN_MS) return
    if (state.scanningAddress) return

    set({
      scanningAddress: address,
      selectedAddress: address,
      feedTokens: state.feedTokens.map(t =>
        t.address === address ? { ...t, scanStatus: 'scanning' as const } : t
      ),
      scanCooldowns: { ...state.scanCooldowns, [address]: Date.now() },
    })

    try {
      const result = await scanToken(address)
      set(s => {
        const updatedTokens = s.feedTokens.map(t =>
          t.address === address ? { ...t, scanStatus: 'scanned' as const, scanResult: result } : t
        )
        const candidates = evaluateAllCandidates(updatedTokens, s.candidateConfig)
        return {
          scanningAddress: null,
          scanResultsByAddress: { ...s.scanResultsByAddress, [address]: result },
          recentScans: [result, ...s.recentScans.filter(r => r.address !== address)].slice(0, 20),
          feedTokens: updatedTokens,
          candidates,
          candidateStatus: candidates.length > 0 ? 'ready' : 'empty',
          lastCandidateUpdate: Date.now(),
        }
      })
    } catch {
      set(s => ({
        scanningAddress: null,
        feedTokens: s.feedTokens.map(t =>
          t.address === address ? { ...t, scanStatus: 'failed' as const } : t
        ),
      }))
    }
  },

  scanManual: async (address: string) => {
    const state = get()
    if (state.scanningAddress) return

    set({ scanningAddress: address, selectedAddress: address })

    try {
      const result = await scanToken(address)
      set(s => {
        const updatedTokens = s.feedTokens.map(t =>
          t.address === address ? { ...t, scanStatus: 'scanned' as const, scanResult: result } : t
        )
        const candidates = evaluateAllCandidates(updatedTokens, s.candidateConfig)
        return {
          scanningAddress: null,
          scanResultsByAddress: { ...s.scanResultsByAddress, [address]: result },
          recentScans: [result, ...s.recentScans.filter(r => r.address !== address)].slice(0, 20),
          feedTokens: updatedTokens,
          candidates,
          candidateStatus: candidates.length > 0 ? 'ready' : 'empty',
          lastCandidateUpdate: Date.now(),
        }
      })
    } catch {
      set({ scanningAddress: null })
      throw new Error('Scan failed. Please try again.')
    }
  },

  rescanToken: async (address: string) => {
    return get().scanFromFeed(address)
  },

  getFilteredTokens: () => {
    const state = get()
    let tokens = [...state.feedTokens]

    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase()
      tokens = tokens.filter(t =>
        t.symbol.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.address.toLowerCase().includes(q)
      )
    }

    switch (state.feedTab) {
      case 'new-mints':
        tokens = tokens.filter(t => t.categories.includes('new_mint'))
        break
      case 'migrated':
        tokens = tokens.filter(t => t.categories.includes('new_migrated'))
        break
      case 'top-performers':
        tokens = tokens.filter(t => t.categories.includes('top_performer'))
        tokens.sort((a, b) => (b.momentumScore ?? 0) - (a.momentumScore ?? 0))
        break
      case 'trending':
        tokens = tokens.filter(t => t.categories.includes('trending'))
        tokens.sort((a, b) => (b.trendingScore ?? 0) - (a.trendingScore ?? 0))
        break
      case 'candidates':
        tokens = tokens.filter(t => t.categories.includes('trade_candidate'))
        break
      case 'buy-recs':
        tokens = tokens.filter(t => t.categories.includes('buy_recommendation'))
        break
    }

    switch (state.feedFilter) {
      case 'pump':
        tokens = tokens.filter(t => t.source === 'Pump.fun')
        break
      case 'raydium':
        tokens = tokens.filter(t => t.source === 'Raydium')
        break
      case 'unscanned':
        tokens = tokens.filter(t => t.scanStatus === 'idle')
        break
      case 'clean':
        tokens = tokens.filter(t => t.scanResult?.verdict === 'CLEAN')
        break
      case 'watch':
        tokens = tokens.filter(t => t.scanResult?.verdict === 'WATCH')
        break
      case 'risky':
        tokens = tokens.filter(t => t.scanResult?.verdict === 'RISKY')
        break
      case 'danger':
        tokens = tokens.filter(t => t.scanResult?.verdict === 'DANGER')
        break
      case 'high-volume':
        tokens.sort((a, b) => b.volume5m - a.volume5m)
        break
      case 'low-mcap':
        tokens.sort((a, b) => a.marketCap - b.marketCap)
        break
      case 'high-liq':
        tokens.sort((a, b) => b.liquidity - a.liquidity)
        break
      case 'new':
        tokens.sort((a, b) => b.discoveredAt - a.discoveredAt)
        break
      case 'new-mint':
        tokens = tokens.filter(t => t.categories.includes('new_mint'))
        break
      case 'migrated':
        tokens = tokens.filter(t => t.categories.includes('new_migrated'))
        break
      case 'top-performer':
        tokens = tokens.filter(t => t.categories.includes('top_performer'))
        break
      case 'trending':
        tokens = tokens.filter(t => t.categories.includes('trending'))
        break
      case 'boosted':
        tokens = tokens.filter(t => t.boosted)
        break
      case 'dex-paid':
        tokens = tokens.filter(t => t.dexPaid)
        break
    }

    switch (state.sortOption) {
      case 'newest':
        tokens.sort((a, b) => b.discoveredAt - a.discoveredAt)
        break
      case 'oldest':
        tokens.sort((a, b) => a.discoveredAt - b.discoveredAt)
        break
      case 'highest-vol':
        tokens.sort((a, b) => b.volume5m - a.volume5m)
        break
      case 'highest-liq':
        tokens.sort((a, b) => b.liquidity - a.liquidity)
        break
      case 'highest-mcap':
        tokens.sort((a, b) => b.marketCap - a.marketCap)
        break
      case 'lowest-mcap':
        tokens.sort((a, b) => a.marketCap - b.marketCap)
        break
      case 'biggest-change':
        tokens.sort((a, b) => b.priceChange - a.priceChange)
        break
      case 'most-buys':
        tokens.sort((a, b) => b.buys - a.buys)
        break
      case 'recently-scanned':
        tokens.sort((a, b) => {
          if (a.scanResult && b.scanResult) return b.scanResult.scannedAt - a.scanResult.scannedAt
          if (a.scanResult) return -1
          if (b.scanResult) return 1
          return 0
        })
        break
      case 'highest-momentum':
        tokens.sort((a, b) => (b.momentumScore ?? 0) - (a.momentumScore ?? 0))
        break
      case 'highest-trending':
        tokens.sort((a, b) => (b.trendingScore ?? 0) - (a.trendingScore ?? 0))
        break
    }

    return tokens
  },

  getTokensByCategory: (category: FeedCategory) => {
    const state = get()
    let tokens = state.feedTokens.filter(t => t.categories.includes(category))

    switch (category) {
      case 'top_performer':
        tokens.sort((a, b) => (b.momentumScore ?? 0) - (a.momentumScore ?? 0))
        break
      case 'trending':
        tokens.sort((a, b) => (b.trendingScore ?? 0) - (a.trendingScore ?? 0))
        break
      case 'new_mint':
        tokens.sort((a, b) => b.discoveredAt - a.discoveredAt)
        break
      case 'new_migrated':
        tokens.sort((a, b) => (b.migratedAt ?? b.discoveredAt) - (a.migratedAt ?? a.discoveredAt))
        break
      default:
        tokens.sort((a, b) => b.discoveredAt - a.discoveredAt)
    }

    return tokens
  },

  refreshCandidates: () => {
    const state = get()
    set({ candidateStatus: 'loading' })
    try {
      const candidates = evaluateAllCandidates(state.feedTokens, state.candidateConfig)
      set({
        candidates,
        candidateStatus: candidates.length > 0 ? 'ready' : 'empty',
        lastCandidateUpdate: Date.now(),
      })
    } catch {
      set({ candidateStatus: 'error' })
    }
  },

  setCandidateFilter: (filter) => set({ candidateFilter: filter }),
  setCandidateSort: (sort) => set({ candidateSort: sort }),
  setCandidateConfig: (config) => set(s => ({
    candidateConfig: { ...s.candidateConfig, ...config },
  })),
  selectCandidate: (address) => set({ selectedCandidateAddress: address }),
  setAutoRefreshCandidates: (enabled) => set({ autoRefreshCandidates: enabled }),

  scanCandidate: async (address: string) => {
    const state = get()
    if (state.scanningAddress) return

    set({ scanningAddress: address, selectedCandidateAddress: address })

    try {
      const result = await scanToken(address)
      set(s => {
        const updatedTokens = s.feedTokens.map(t =>
          t.address === address ? { ...t, scanStatus: 'scanned' as const, scanResult: result } : t
        )
        const updatedCandidates = evaluateAllCandidates(updatedTokens, s.candidateConfig)
        return {
          scanningAddress: null,
          scanResultsByAddress: { ...s.scanResultsByAddress, [address]: result },
          recentScans: [result, ...s.recentScans.filter(r => r.address !== address)].slice(0, 20),
          feedTokens: updatedTokens,
          candidates: updatedCandidates,
          candidateStatus: updatedCandidates.length > 0 ? 'ready' : 'empty',
          lastCandidateUpdate: Date.now(),
        }
      })
    } catch {
      set({ scanningAddress: null })
    }
  },

  getFilteredCandidates: () => {
    const state = get()
    let candidates = [...state.candidates]

    switch (state.candidateFilter) {
      case 'strong':
        candidates = candidates.filter(c => c.candidateType === 'strong')
        break
      case 'watch':
        candidates = candidates.filter(c => c.candidateType === 'watch')
        break
      case 'speculative':
        candidates = candidates.filter(c => c.candidateType === 'speculative')
        break
      case 'high-liq':
        candidates = candidates.filter(c => c.liquidity >= 25000)
        break
      case 'high-vol':
        candidates = candidates.filter(c => c.volume5m >= 50000)
        break
      case 'new':
        candidates = candidates.filter(c => {
          const match = c.age.match(/(\d+)([mhd])/)
          if (!match) return false
          const val = parseInt(match[1])
          return match[2] === 'm' || (match[2] === 'h' && val <= 2)
        })
        break
      case 'pump':
        candidates = candidates.filter(c => c.source === 'Pump.fun')
        break
      case 'raydium':
        candidates = candidates.filter(c => c.source === 'Raydium')
        break
      case 'clean':
        candidates = candidates.filter(c => c.verdict === 'CLEAN')
        break
      case 'watch-verdict':
        candidates = candidates.filter(c => c.verdict === 'WATCH')
        break
      case 'recently-scanned':
        candidates = candidates.filter(c => c.scanResult)
        break
    }

    if (!state.candidateConfig.showSpeculative) {
      candidates = candidates.filter(c => c.candidateType !== 'speculative')
    }

    switch (state.candidateSort) {
      case 'highest-score':
        candidates.sort((a, b) => b.candidateScore.total - a.candidateScore.total)
        break
      case 'highest-risk':
        candidates.sort((a, b) => b.riskScore - a.riskScore)
        break
      case 'highest-vol':
        candidates.sort((a, b) => b.volume5m - a.volume5m)
        break
      case 'highest-liq':
        candidates.sort((a, b) => b.liquidity - a.liquidity)
        break
      case 'newest':
        candidates.sort((a, b) => b.discoveredAt - a.discoveredAt)
        break
      case 'biggest-change':
        candidates.sort((a, b) => b.priceChange - a.priceChange)
        break
      case 'best-bs-ratio':
        candidates.sort((a, b) => {
          const ratioA = a.sells > 0 ? a.buys / a.sells : a.buys
          const ratioB = b.sells > 0 ? b.buys / b.sells : b.buys
          return ratioB - ratioA
        })
        break
      case 'last-updated':
        candidates.sort((a, b) => b.lastUpdated - a.lastUpdated)
        break
    }

    return candidates
  },

  pinCandidate: (address: string) => {
    set(s => ({
      candidates: s.candidates.map(c =>
        c.address === address ? { ...c, pinned: true } : c
      ),
    }))
  },

  unpinCandidate: (address: string) => {
    set(s => ({
      candidates: s.candidates.map(c =>
        c.address === address ? { ...c, pinned: false } : c
      ),
    }))
  },

  setDexMarketData: (address: string, data: DexMarketData) => {
    set(s => {
      const newMap = new Map(s.dexMarketData)
      newMap.set(address, data)
      return { dexMarketData: newMap }
    })
  },

  getDexMarketData: (address: string) => {
    return get().dexMarketData.get(address)
  },

  addTradeHistory: (entry: TradeHistoryEntry) => {
    set(s => ({
      tradeHistory: [entry, ...s.tradeHistory].slice(0, 100),
    }))
  },

  openTradePanel: (token: CandidateToken, direction?: TradeDirection) => {
    set({ tradePanelToken: token, tradePanelDirection: direction || 'buy' })
  },

  closeTradePanel: () => {
    set({ tradePanelToken: null })
  },

  updateSettings: (newSettings: Partial<AppSettings>) => {
    set(s => ({
      settings: { ...s.settings, ...newSettings },
    }))
  },

  toggleSettings: () => {
    set(s => ({ settingsOpen: !s.settingsOpen }))
  },

  toggleAdvancedMode: () => {
    set(s => ({ advancedMode: !s.advancedMode }))
  },

  setWhaleData: (address: string, data: WhaleActivityResult) => {
    set(s => {
      const newMap = new Map(s.whaleData)
      newMap.set(address, data)
      return { whaleData: newMap }
    })
  },

  getWhaleData: (address: string) => {
    return get().whaleData.get(address)
  },

  addWhaleAlert: (alert: WhaleAlert) => {
    set(s => ({
      whaleAlerts: [alert, ...s.whaleAlerts].slice(0, 50),
    }))
  },

  markWhaleAlertRead: (id: string) => {
    set(s => ({
      whaleAlerts: s.whaleAlerts.map(a =>
        a.id === id ? { ...a, read: true } : a
      ),
    }))
  },

  updateWhaleConfig: (config: Partial<WhaleConfig>) => {
    set(s => ({
      whaleConfig: { ...s.whaleConfig, ...config },
    }))
  },

  openPosition: (positionData) => {
    const position: Position = {
      ...positionData,
      id: `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      status: 'open',
      remainingTokenAmount: positionData.entryTokenAmount,
    }
    set(s => ({
      positions: [position, ...s.positions],
    }))
  },

  closePosition: (id: string, exitTx: string, exitSolAmount: number, exitTokenAmount: number) => {
    set(s => ({
      positions: s.positions.map(p => {
        if (p.id !== id) return p
        const totalExitSol = (p.exitSolAmount || 0) + exitSolAmount
        const totalExitTokens = (p.exitTokenAmount || 0) + exitTokenAmount
        const exitPriceSolPerToken = exitTokenAmount > 0 ? exitSolAmount / exitTokenAmount : 0
        const realizedPnlSol = totalExitSol - p.entrySolAmount
        const realizedPnlPercent = p.entrySolAmount > 0 ? (realizedPnlSol / p.entrySolAmount) * 100 : 0
        return {
          ...p,
          status: 'closed' as const,
          exitTx,
          exitSolAmount: totalExitSol,
          exitTokenAmount: totalExitTokens,
          exitPriceSolPerToken,
          exitTime: Date.now(),
          remainingTokenAmount: 0,
          realizedPnlSol,
          realizedPnlPercent,
          unrealizedPnlSol: 0,
          unrealizedPnlPercent: 0,
        }
      }),
    }))
  },

  partialClosePosition: (id: string, exitTx: string, exitSolAmount: number, exitTokenAmount: number) => {
    set(s => ({
      positions: s.positions.map(p => {
        if (p.id !== id) return p
        const newRemaining = Math.max(0, p.remainingTokenAmount - exitTokenAmount)
        const exitPriceSolPerToken = exitTokenAmount > 0 ? exitSolAmount / exitTokenAmount : 0
        const partialPnlSol = exitSolAmount - (p.entrySolAmount * (exitTokenAmount / p.entryTokenAmount))
        return {
          ...p,
          status: newRemaining > 0 ? 'partial' as const : 'closed' as const,
          exitTx,
          exitSolAmount: (p.exitSolAmount || 0) + exitSolAmount,
          exitTokenAmount: (p.exitTokenAmount || 0) + exitTokenAmount,
          exitPriceSolPerToken,
          exitTime: Date.now(),
          remainingTokenAmount: newRemaining,
          realizedPnlSol: (p.realizedPnlSol || 0) + partialPnlSol,
          realizedPnlPercent: p.entrySolAmount > 0 ? (((p.realizedPnlSol || 0) + partialPnlSol) / p.entrySolAmount) * 100 : 0,
        }
      }),
    }))
  },

  updatePositionPrice: (id: string, currentPriceSolPerToken: number) => {
    const state = get()
    set(s => ({
      positions: s.positions.map(p => {
        if (p.id !== id) return p
        const unrealizedValue = p.remainingTokenAmount * currentPriceSolPerToken
        const entryValueForRemaining = p.entrySolAmount * (p.remainingTokenAmount / p.entryTokenAmount)
        const unrealizedPnlSol = unrealizedValue - entryValueForRemaining
        const unrealizedPnlPercent = entryValueForRemaining > 0 ? (unrealizedPnlSol / entryValueForRemaining) * 100 : 0
        const highestPrice = Math.max(p.highestPriceSolPerToken || 0, currentPriceSolPerToken)

        const exitSignals = evaluateExitSignals(p, currentPriceSolPerToken, state.settings)

        return {
          ...p,
          currentPriceSolPerToken,
          unrealizedPnlSol,
          unrealizedPnlPercent,
          highestPriceSolPerToken: highestPrice,
          lastPriceUpdate: Date.now(),
          exitSignals,
          lastExitCheckAt: Date.now(),
        }
      }),
    }))
  },

  updatePosition: (id: string, updates: Partial<Position>) => {
    set(s => ({
      positions: s.positions.map(p =>
        p.id === id ? { ...p, ...updates } : p
      ),
    }))
  },

  getOpenPositions: () => {
    return get().positions.filter(p => p.status === 'open' || p.status === 'partial')
  },

  getPositionByToken: (tokenAddress: string) => {
    return get().positions.find(p => p.tokenAddress === tokenAddress && (p.status === 'open' || p.status === 'partial'))
  },
}))
