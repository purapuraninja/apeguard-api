export type Verdict = 'CLEAN' | 'WATCH' | 'RISKY' | 'DANGER' | 'UNKNOWN' | 'DATA_INCOMPLETE'

export type BuyVerdict = 'STRONG_BUY_CANDIDATE' | 'BUY_CANDIDATE' | 'WATCH_FIRST' | 'NOT_RECOMMENDED' | 'RISK_BLOCKED'

export type TradeReadiness = 'READY_TO_REVIEW' | 'NEEDS_REVIEW' | 'NO_ROUTE' | 'RISK_BLOCKED'

export type RiskBlockedReason =
  | 'mint_authority_active'
  | 'freeze_authority_active'
  | 'lp_unsafe'
  | 'bundle_extreme'
  | 'honeypot'
  | 'no_sell_route'
  | 'whale_distribution'
  | 'dev_selling'
  | 'critical_red_flags'
  | 'risk_score_low'
  | 'confidence_low'
  | 'data_incomplete'

export type DataCompleteness = 'complete' | 'partial' | 'incomplete'

export type RouteStatus = 'AVAILABLE' | 'WEAK' | 'NO_ROUTE' | 'UNKNOWN'

export type PriceImpactStatus = 'SAFE' | 'ACCEPTABLE' | 'HIGH' | 'DANGEROUS'

export type WhaleBias =
  | 'STRONG_ACCUMULATION'
  | 'ACCUMULATION'
  | 'NEUTRAL'
  | 'MIXED'
  | 'DISTRIBUTION'
  | 'DANGEROUS'
  | 'UNKNOWN'

export interface DecisionScorecard {
  riskScore: number
  candidateScore: number
  buyScore: number
  momentumScore: number
  trendingScore: number
  whaleScore: number
  authorityScore: number
  bundleScore: number
  holderScore: number
  volumeScore: number
  candleScore: number
  executionScore: number
  narrativeScore: number
}

export interface DecisionFrameworkResult {
  verdict: Verdict
  buyVerdict: BuyVerdict
  tradeReadiness: TradeReadiness
  confidence: DataCompleteness
  riskBlockedReasons: RiskBlockedReason[]
  scorecard: DecisionScorecard
  redFlags: string[]
  greenFlags: string[]
  recommendedAction: string
  invalidation: string[]
  dataGaps: string[]
}

export type RiskStatus = 'safe' | 'warning' | 'danger' | 'critical' | 'unknown'

export interface RiskFactor {
  name: string
  score: number
  maxScore: number
  status: RiskStatus
  explanation: string
  detectedIssues: string[]
  impact: 'low' | 'medium' | 'high' | 'critical'
}

export interface ScanResult {
  address: string
  symbol: string
  name: string
  verdict: Verdict
  totalScore: number
  confidence: 'Low' | 'Medium' | 'High'
  scannedAt: number
  dataFreshness: string
  factors: RiskFactor[]
  redFlags: string[]
  greenFlags: string[]
  topReasons: string[]
  entryConditions: string[]
  recommendedAction: string
  verdictCopy: string
  narrative?: TokenNarrative
}

export type FeedCategory =
  | 'new_mint'
  | 'new_migrated'
  | 'top_performer'
  | 'trending'
  | 'trade_candidate'
  | 'buy_recommendation'

export type FeedSource =
  | 'pumpportal'
  | 'pumpfun'
  | 'pumpswap'
  | 'raydium'
  | 'dexscreener'
  | 'jupiter'
  | 'internal'
  | 'manual'

export type MigrationStatus = 'not_migrated' | 'migrating' | 'migrated' | 'unknown'

export type QuickRiskBadge = 'unknown' | 'needs_scan' | 'clean' | 'watch' | 'risky' | 'danger'

export type MomentumLabel = 'explosive' | 'strong' | 'building' | 'weak' | 'overheated'

export type TrendingLabel = 'organic' | 'boosted' | 'paid' | 'social' | 'suspicious'

export type DataQuality = 'real' | 'degraded' | 'mock'

export interface FeedToken {
  address: string
  symbol: string
  name: string
  logo: string | null
  age: string
  marketCap: number
  liquidity: number
  volume5m: number
  buys: number
  sells: number
  priceChange: number
  source: string
  discoveredAt: number
  categories: FeedCategory[]
  feedSources: FeedSource[]
  dataQuality: DataQuality
  fdv?: number
  volumeH1?: number
  volumeH24?: number
  buysM5?: number
  sellsM5?: number
  txnsM5?: number
  priceChangeM5?: number
  priceChangeH1?: number
  priceChangeH24?: number
  dexId?: string
  pairAddress?: string
  pairUrl?: string
  boosted?: boolean
  dexPaid?: boolean
  migrationStatus?: MigrationStatus
  migratedAt?: number
  quickRiskBadge?: QuickRiskBadge
  momentumScore?: number
  momentumLabel?: MomentumLabel
  trendingScore?: number
  trendingLabel?: TrendingLabel
  creator?: string
  holderCount?: number
  socials?: Array<{ type: string; url: string }>
}

export interface FeedTokenWithStatus extends FeedToken {
  scanStatus: 'idle' | 'scanning' | 'scanned' | 'failed'
  scanResult?: ScanResult
}

export type FeedFilter = 'all' | 'new' | 'high-volume' | 'low-mcap' | 'high-liq' | 'pump' | 'raydium' | 'unscanned' | 'clean' | 'watch' | 'risky' | 'danger' | 'new-mint' | 'migrated' | 'top-performer' | 'trending' | 'boosted' | 'dex-paid'

export type SortOption = 'newest' | 'oldest' | 'highest-vol' | 'highest-liq' | 'highest-mcap' | 'lowest-mcap' | 'biggest-change' | 'most-buys' | 'recently-scanned' | 'highest-momentum' | 'highest-trending'

export type FeedTab = 'all' | 'new-mints' | 'migrated' | 'top-performers' | 'trending' | 'candidates' | 'buy-recs'

export type CandidateType = 'strong' | 'watch' | 'speculative'

export type CandidateFilter = 'all' | 'strong' | 'watch' | 'speculative' | 'high-liq' | 'high-vol' | 'new' | 'pump' | 'raydium' | 'clean' | 'watch-verdict' | 'recently-scanned'

export type CandidateSort = 'highest-score' | 'highest-risk' | 'highest-vol' | 'highest-liq' | 'newest' | 'biggest-change' | 'best-bs-ratio' | 'last-updated'

export interface CandidateScore {
  total: number
  riskScore: number
  momentumScore: number
  liquidityScore: number
  volumeQualityScore: number
  buySellPressureScore: number
  freshnessScore: number
}

export interface CandidateToken {
  address: string
  symbol: string
  name: string
  logo: string | null
  candidateType: CandidateType
  candidateScore: CandidateScore
  riskScore: number
  verdict: Verdict
  marketCap: number
  liquidity: number
  volume5m: number
  buys: number
  sells: number
  priceChange: number
  source: string
  age: string
  dataQuality: DataQuality
  decimals?: number
  categories: FeedCategory[]
  mainReason: string
  entryTrigger: string
  invalidation: string
  greenFlags: string[]
  redFlags: string[]
  discoveredAt: number
  lastUpdated: number
  scanResult?: ScanResult
  narrative?: TokenNarrative
  pinned?: boolean
  removalReason?: string
}

export interface CandidateConfig {
  minLiquidity: number
  minVolume5m: number
  minMarketCap: number
  maxMarketCap: number
  minCandidateScore: number
  showSpeculative: boolean
}

// DexScreener Types
export interface DexMarketData {
  tokenAddress: string
  chainId: 'solana'
  dexId?: string
  pairAddress?: string
  pairUrl?: string
  baseToken?: {
    address: string
    name?: string
    symbol?: string
  }
  quoteToken?: {
    address: string
    name?: string
    symbol?: string
  }
  priceUsd?: number
  priceNative?: number
  liquidityUsd?: number
  fdv?: number
  marketCap?: number
  volumeM5?: number
  volumeH1?: number
  volumeH6?: number
  volumeH24?: number
  buysM5?: number
  sellsM5?: number
  txnsM5?: number
  priceChangeM5?: number
  priceChangeH1?: number
  pairCreatedAt?: number
  ageSeconds?: number
  icon?: string
  header?: string
  description?: string
  socials?: Array<{ type: string; url: string }>
  websites?: Array<{ label?: string; url: string }>
  boosted?: boolean
  boostAmount?: number
  dexPaid?: boolean
  dexPaidStatus?: string
  lastUpdatedAt: number
}

export interface DexTokenProfile {
  url: string
  chainId: string
  tokenAddress: string
  icon?: string
  header?: string
  description?: string
  links?: Array<{ type: string; url: string }>
}

export interface DexBoostedToken {
  chainId: string
  tokenAddress: string
  icon?: string
  description?: string
  links?: Array<{ type: string; url: string }>
  totalAmount: number
}

export interface DexPaidOrder {
  type: string
  status: string
  paymentTimestamp?: number
}

export interface DexMarketScore {
  total: number
  liquidityQuality: number
  volumeQuality: number
  buySellPressure: number
  marketCapLiquidityBalance: number
  pairAge: number
  priceChangeQuality: number
  boostDexPaidContext: number
}

// Jupiter Types
export type TradeDirection = 'buy' | 'sell'

export interface TradeParams {
  walletAddress: string
  inputMint: string
  outputMint: string
  amount: string
  slippageBps: number
  priorityFee?: string
  mode: TradeDirection
}

export interface JupiterQuote {
  inputMint: string
  outputMint: string
  inputAmount: string
  estimatedOutputAmount: string
  minimumReceived?: string
  priceImpactPct?: number
  routeLabel?: string
  fees?: string
  quoteId?: string
  requestId?: string
  transactionBase64?: string
  expiresAt?: number
  raw: unknown
}

export interface TradePreview {
  inputToken: string
  outputToken: string
  inputAmount: string
  estimatedOutput: string
  minimumReceived: string
  priceImpact: number
  slippage: number
  route: string
  fees: string
  priorityFee: string
  expiresAt: number
}

export type TradeStatus =
  | 'idle'
  | 'preparing'
  | 'awaiting-wallet'
  | 'submitted'
  | 'confirming'
  | 'success'
  | 'failed'
  | 'rejected'
  | 'submitted_unconfirmed'

export interface TradeResult {
  id: string
  timestamp: number
  token: string
  tokenSymbol: string
  direction: TradeDirection
  inputAmount: string
  outputAmount: string
  estimatedOutput: string
  status: TradeStatus
  txSignature?: string
  solscanUrl?: string
  riskScore?: number
  candidateScore?: number
  error?: string
}

export interface TradeHistoryEntry {
  id: string
  timestamp: number
  tokenAddress: string
  tokenSymbol: string
  direction: TradeDirection
  inputAmount: string
  outputAmount: string
  estimatedOutput: string
  status: 'success' | 'failed' | 'rejected'
  txSignature?: string
  solscanUrl?: string
  riskScore?: number
  candidateScore?: number
}

// Position Types
export type PositionStatus = 'open' | 'closed' | 'partial'

export type ExitSignalType = 'take_profit' | 'stop_loss' | 'trailing_stop' | 'max_hold' | 'momentum_fade' | 'none'

export interface ExitSignal {
  type: ExitSignalType
  triggered: boolean
  message: string
  suggestedAction: string
  threshold?: number
  currentValue?: number
}

export interface Position {
  id: string
  tokenAddress: string
  tokenSymbol: string
  tokenDecimals: number
  entryTx: string
  entrySolAmount: number
  entryTokenAmount: number
  entryPriceSolPerToken: number
  remainingTokenAmount: number
  entryTime: number
  riskScoreAtEntry: number
  candidateScoreAtEntry: number
  status: PositionStatus
  exitTx?: string
  exitSolAmount?: number
  exitTokenAmount?: number
  exitPriceSolPerToken?: number
  exitTime?: number
  realizedPnlSol?: number
  realizedPnlPercent?: number
  unrealizedPnlSol?: number
  unrealizedPnlPercent?: number
  currentPriceSolPerToken?: number
  highestPriceSolPerToken?: number
  lastPriceUpdate?: number
  exitSignals?: ExitSignal[]
  lastExitCheckAt?: number
  notes?: string[]
}

// Wallet Types
export interface WalletState {
  connected: boolean
  connecting: boolean
  publicKey: string | null
  address: string | null
  solBalance: number
  tokenBalances: Map<string, number>
  walletName: string | null
  error: string | null
}

// Settings Types
export interface AppSettings {
  defaultBuyAmount: number
  maxBuyAmount: number
  defaultSlippage: number
  maxSlippage: number
  defaultQuoteToken: 'SOL' | 'USDC'
  minRiskScoreForBuy: number
  minCandidateScoreForBuy: number
  minLiquidityForBuy: number
  maxPriceImpact: number
  advancedMode: boolean
  privateRecommendationMode: boolean
  jupiterQuoteCheckEnabled: boolean
  dexScreenerEnabled: boolean
  autoRefreshInterval: number
  dryRunEnabled: boolean
  exitLogicEnabled: boolean
  takeProfitPct: number
  stopLossPct: number
  trailingStopPct: number
  maxHoldMinutes: number
  partialSellPct: number
}

// Buy Recommendation Types
export interface BuyRecommendation {
  rank: number
  token: CandidateToken
  buyScore: number
  buyScoreType: 'strong' | 'standard' | 'watch' | 'not-recommended'
  riskScore: number
  candidateScore: number
  marketCap: number
  liquidity: number
  volume5m: number
  buySellRatio: number
  priceChange: number
  jupiterRoute: 'available' | 'weak' | 'no-route'
  priceImpact: number
  suggestedMaxBuySize: number
  suggestedSlippage: number
  entryTrigger: string
  invalidation: string
  readyToTrade: boolean
  dexMarketData?: DexMarketData
}

export interface BuyScore {
  total: number
  riskScore: number
  candidateScore: number
  jupiterRouteQuality: number
  liquidityDepth: number
  momentumQuality: number
  priceImpactSafety: number
  whaleScore?: number
}

// Whale Activity Types
export type WhaleSignal = 'accumulation' | 'selling' | 'mixed' | 'neutral' | 'unknown'

export type WhaleConfidence = 'Low' | 'Medium' | 'High'

export type WhaleEventType =
  | 'large_buy'
  | 'large_sell'
  | 'large_transfer_in'
  | 'large_transfer_out'
  | 'top_holder_increase'
  | 'top_holder_decrease'
  | 'dex_swap'
  | 'cex_flow_possible'
  | 'unknown'

export type WhaleDataSource = 'okx' | 'solana_rpc' | 'helius' | 'birdeye' | 'dexscreener' | 'internal'

export interface WhaleWalletSummary {
  walletAddress: string
  label?: string
  balanceBefore?: number
  balanceAfter?: number
  balanceChange?: number
  balanceChangeUsd?: number
  action: 'accumulating' | 'selling' | 'transferring' | 'unknown'
  confidence: WhaleConfidence
  notes?: string[]
}

export interface WhaleEvent {
  timestamp: number
  walletAddress?: string
  label?: string
  type: WhaleEventType
  amountToken?: number
  amountUsd?: number
  txHash?: string
  source: WhaleDataSource
  confidence: WhaleConfidence
  explanation: string
}

export interface WhaleActivityResult {
  tokenAddress: string
  whaleSignal: WhaleSignal
  whaleScore: number
  confidence: WhaleConfidence
  netWhaleFlowUsd?: number
  whaleBuyVolumeUsd?: number
  whaleSellVolumeUsd?: number
  whaleBuyCount?: number
  whaleSellCount?: number
  largeTransferCount?: number
  topHolderBalanceChangePct?: number
  topHolderNetFlowUsd?: number
  suspiciousWalletMovement?: boolean
  accumulationWallets?: WhaleWalletSummary[]
  sellingWallets?: WhaleWalletSummary[]
  topEvents: WhaleEvent[]
  warnings: string[]
  explanation: string
  dataSources: WhaleDataSource[]
  lastUpdatedAt: number
}

export interface WhaleConfig {
  enabled: boolean
  okxEnabled: boolean
  onChainEnabled: boolean
  windowMinutes: number
  largeTxUsdThreshold: number
  largeTxLiquidityPct: number
  topHolderCount: number
  minConfidenceForBoost: WhaleConfidence
  alertOnAccumulation: boolean
  alertOnSelling: boolean
  alertOnDevSelling: boolean
  alertOnTopHolderDistribution: boolean
}

export interface WhaleAlert {
  id: string
  timestamp: number
  tokenAddress: string
  tokenSymbol: string
  type: 'accumulation' | 'selling' | 'dev_selling' | 'top_holder_distribution' | 'large_buy' | 'large_sell' | 'flow_flip'
  message: string
  whaleScore: number
  netFlowUsd?: number
  read: boolean
}

// Narrative Types
export type NarrativeTone = 'bullish_watch' | 'neutral_watch' | 'high_risk' | 'avoid'

export type NarrativeConfidence = 'low' | 'medium' | 'high'

export interface TokenNarrative {
  tokenAddress: string
  symbol?: string
  categoryLabels: string[]
  potentialThesis: string
  mainStrengths: string[]
  mainRisks: string[]
  entryTrigger: string[]
  invalidation: string[]
  confidence: NarrativeConfidence
  finalInterpretation: string
  tone: NarrativeTone
  lastUpdatedAt: number
}
