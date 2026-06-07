import { JupiterQuote, TradeParams, TradePreview, TradeResult, TradeStatus, BuyScore, RouteStatus, PriceImpactStatus, TradeReadiness } from '@/types'
import { CandidateToken, Verdict } from '@/types'

const JUPITER_QUOTE_API = 'https://quote-api.jup.ag/v6'
const SOL_MINT = 'So11111111111111111111111111111111111111112'
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

const quoteCache = new Map<string, { quote: JupiterQuote; timestamp: number }>()
const QUOTE_CACHE_TTL = 15000

function getQuoteCacheKey(params: TradeParams): string {
  return `${params.inputMint}:${params.outputMint}:${params.amount}:${params.slippageBps}`
}

function getCachedQuote(params: TradeParams): JupiterQuote | null {
  const key = getQuoteCacheKey(params)
  const entry = quoteCache.get(key)
  if (entry && Date.now() - entry.timestamp < QUOTE_CACHE_TTL) return entry.quote
  return null
}

function setCachedQuote(params: TradeParams, quote: JupiterQuote) {
  const key = getQuoteCacheKey(params)
  quoteCache.set(key, { quote, timestamp: Date.now() })
}

export async function getQuote(params: TradeParams): Promise<JupiterQuote | null> {
  const cached = getCachedQuote(params)
  if (cached) return cached

  try {
    const url = new URL(`${JUPITER_QUOTE_API}/quote`)
    url.searchParams.set('inputMint', params.inputMint)
    url.searchParams.set('outputMint', params.outputMint)
    url.searchParams.set('amount', params.amount)
    url.searchParams.set('slippageBps', params.slippageBps.toString())

    if (params.priorityFee) {
      url.searchParams.set('prioritizationFeeLamports', params.priorityFee)
    }

    const res = await fetch(url.toString(), {
      headers: { 'Accept': 'application/json' },
    })

    if (!res.ok) {
      const error = await res.json().catch(() => ({}))
      throw new Error(error.error || `Quote failed: ${res.status}`)
    }

    const data = await res.json()

    const quote: JupiterQuote = {
      inputMint: data.inputMint,
      outputMint: data.outputMint,
      inputAmount: data.inAmount,
      estimatedOutputAmount: data.outAmount,
      minimumReceived: data.otherAmountThreshold,
      priceImpactPct: data.priceImpactPct ? parseFloat(data.priceImpactPct) : undefined,
      routeLabel: data.routePlan?.map((r: any) => r.swapInfo?.label).join(' → ') || 'Direct',
      fees: data.platformFee?.amount || '0',
      quoteId: data.id,
      requestId: data.requestId,
      expiresAt: Date.now() + 30000,
      raw: data,
    }

    setCachedQuote(params, quote)
    return quote
  } catch (error) {
    console.error('Jupiter quote error:', error)
    return null
  }
}

export async function buildSwapTransaction(
  quote: JupiterQuote,
  walletPublicKey: string,
  priorityFee?: string
): Promise<string | null> {
  try {
    const res = await fetch(`${JUPITER_QUOTE_API}/swap`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        quoteResponse: quote.raw,
        userPublicKey: walletPublicKey,
        wrapAndUnwrapSol: true,
        dynamicComputeUnitLimit: true,
        dynamicSlippage: { maxBps: 300 },
        prioritizationFeeLamports: priorityFee ? parseInt(priorityFee) : 'auto',
      }),
    })

    if (!res.ok) {
      const error = await res.json().catch(() => ({}))
      throw new Error(error.error || `Swap build failed: ${res.status}`)
    }

    const data = await res.json()
    return data.swapTransaction
  } catch (error) {
    console.error('Jupiter swap build error:', error)
    return null
  }
}

export async function checkRouteExists(
  inputMint: string,
  outputMint: string,
  amount: string
): Promise<{ exists: boolean; priceImpact?: number; route?: string }> {
  try {
    const quote = await getQuote({
      walletAddress: '',
      inputMint,
      outputMint,
      amount,
      slippageBps: 100,
      mode: 'buy',
    })

    if (!quote) return { exists: false }

    return {
      exists: true,
      priceImpact: quote.priceImpactPct,
      route: quote.routeLabel,
    }
  } catch {
    return { exists: false }
  }
}

export function normalizeQuoteToPreview(
  quote: JupiterQuote,
  inputSymbol: string,
  outputSymbol: string,
  slippageBps: number,
  tokenDecimals: number = 6
): TradePreview {
  const inputDecimals = inputSymbol === 'SOL' ? 9 : tokenDecimals
  const outputDecimals = outputSymbol === 'SOL' ? 9 : tokenDecimals

  const inputValue = parseInt(quote.inputAmount) / Math.pow(10, inputDecimals)
  const outputValue = parseInt(quote.estimatedOutputAmount) / Math.pow(10, outputDecimals)
  const minValue = quote.minimumReceived
    ? parseInt(quote.minimumReceived) / Math.pow(10, outputDecimals)
    : outputValue * (1 - slippageBps / 10000)

  return {
    inputToken: inputSymbol,
    outputToken: outputSymbol,
    inputAmount: inputValue.toFixed(inputDecimals === 9 ? 4 : 2),
    estimatedOutput: outputValue.toFixed(outputDecimals === 9 ? 4 : 6),
    minimumReceived: minValue.toFixed(outputDecimals === 9 ? 4 : 6),
    priceImpact: quote.priceImpactPct || 0,
    slippage: slippageBps / 100,
    route: quote.routeLabel || 'Direct',
    fees: quote.fees || '0',
    priorityFee: 'Auto',
    expiresAt: quote.expiresAt || Date.now() + 30000,
  }
}

export function parseJupiterError(error: unknown): string {
  if (error instanceof Error) {
    const msg = error.message.toLowerCase()
    if (msg.includes('no route') || msg.includes('no routes')) return 'No Jupiter route found for this token.'
    if (msg.includes('slippage')) return 'Slippage exceeded. Try increasing slippage tolerance.'
    if (msg.includes('insufficient')) return 'Insufficient balance for this trade.'
    if (msg.includes('expired')) return 'Quote expired. Refresh quote.'
    if (msg.includes('rejected') || msg.includes('denied')) return 'Wallet signature rejected.'
    if (msg.includes('blockhash')) return 'Transaction expired. Try again.'
    if (msg.includes('price')) return 'Price moved too fast. Try refreshing the quote.'
    return error.message
  }
  return 'An unknown error occurred.'
}

export function calculateBuyScore(
  candidate: CandidateToken,
  routeExists: boolean,
  priceImpact: number | undefined,
  liquidity: number,
  whaleScore?: number
): BuyScore {
  const riskScore = candidate.riskScore
  const candidateScoreVal = candidate.candidateScore.total

  let jupiterRouteQuality = routeExists ? 80 : 10

  let liquidityDepth = 0
  if (liquidity >= 100000) liquidityDepth = 100
  else if (liquidity >= 50000) liquidityDepth = 85
  else if (liquidity >= 25000) liquidityDepth = 70
  else if (liquidity >= 10000) liquidityDepth = 55
  else if (liquidity >= 5000) liquidityDepth = 40
  else liquidityDepth = 15

  let momentumQuality = candidate.candidateScore.momentumScore

  let priceImpactSafety = 80
  if (priceImpact !== undefined) {
    if (priceImpact <= 1) priceImpactSafety = 100
    else if (priceImpact <= 3) priceImpactSafety = 80
    else if (priceImpact <= 5) priceImpactSafety = 60
    else if (priceImpact <= 10) priceImpactSafety = 40
    else priceImpactSafety = 15
  }

  const whaleWeight = whaleScore !== undefined ? 0.15 : 0
  const otherWeight = 1 - whaleWeight

  let total = Math.round(
    riskScore * (0.30 * otherWeight) +
    candidateScoreVal * (0.20 * otherWeight) +
    jupiterRouteQuality * (0.10 * otherWeight) +
    liquidityDepth * (0.10 * otherWeight) +
    momentumQuality * (0.10 * otherWeight) +
    priceImpactSafety * (0.05 * otherWeight) +
    (whaleScore || 0) * whaleWeight
  )

  if (riskScore < 70) total = Math.min(total, 69)
  if (!routeExists) total = Math.min(total, 49)
  if (priceImpact !== undefined && priceImpact > 10) total = Math.min(total, 59)
  if (candidate.verdict === 'DANGER') total = Math.min(total, 39)

  return {
    total: Math.max(0, Math.min(100, total)),
    riskScore,
    candidateScore: candidateScoreVal,
    jupiterRouteQuality,
    liquidityDepth,
    momentumQuality,
    priceImpactSafety,
  }
}

export function getBuyScoreType(score: number): 'strong' | 'standard' | 'watch' | 'not-recommended' {
  if (score >= 90) return 'strong'
  if (score >= 80) return 'standard'
  if (score >= 70) return 'watch'
  return 'not-recommended'
}

export function calculateSuggestedMaxBuySize(
  liquidity: number,
  riskScore: number,
  priceImpact: number | undefined
): number {
  let maxPct = 0.5

  if (liquidity < 5000) maxPct = 0.1
  else if (liquidity < 10000) maxPct = 0.2
  else if (liquidity < 25000) maxPct = 0.3
  else if (liquidity < 50000) maxPct = 0.4

  if (riskScore < 60) maxPct *= 0.5
  else if (riskScore < 70) maxPct *= 0.7

  if (priceImpact !== undefined && priceImpact > 5) maxPct *= 0.5

  const maxSizeSol = (liquidity * maxPct) / 100
  return Math.max(0.01, Math.min(1, maxSizeSol))
}

export function calculateSuggestedSlippage(
  priceImpact: number | undefined,
  volatility: 'low' | 'medium' | 'high'
): number {
  let base = 3

  if (volatility === 'high') base = 10
  else if (volatility === 'medium') base = 5

  if (priceImpact !== undefined && priceImpact > 5) base += 2

  return Math.min(15, base)
}

export const SOLANA_MINTS = {
  SOL: SOL_MINT,
  USDC: USDC_MINT,
}

export function getSolscanUrl(signature: string): string {
  return `https://solscan.io/tx/${signature}`
}

export function getTokenSolscanUrl(address: string): string {
  return `https://solscan.io/token/${address}`
}

export function formatTradeStatus(status: TradeStatus): string {
  switch (status) {
    case 'idle': return 'Ready'
    case 'preparing': return 'Preparing...'
    case 'awaiting-wallet': return 'Confirm in Wallet'
    case 'submitted': return 'Submitted'
    case 'confirming': return 'Confirming...'
    case 'success': return 'Success'
    case 'failed': return 'Failed'
    case 'rejected': return 'Rejected'
    case 'submitted_unconfirmed': return 'Submitted (Unconfirmed)'
    default: return 'Unknown'
  }
}

export function evaluateTradeReadiness(
  routeExists: boolean,
  priceImpact: number | undefined,
  liquidity: number,
  riskScore: number,
  verdict: string,
  isDryRun: boolean = false
): {
  routeStatus: RouteStatus
  priceImpactStatus: PriceImpactStatus
  tradeReadiness: TradeReadiness
  suggestedSlippage: number
  suggestedMaxBuySize: number
  warnings: string[]
} {
  let routeStatus: RouteStatus
  if (!routeExists) {
    routeStatus = 'NO_ROUTE'
  } else if (routeExists && liquidity < 5000) {
    routeStatus = 'WEAK'
  } else if (routeExists) {
    routeStatus = 'AVAILABLE'
  } else {
    routeStatus = 'UNKNOWN'
  }

  let priceImpactStatus: PriceImpactStatus
  if (priceImpact === undefined) {
    priceImpactStatus = 'SAFE'
  } else if (priceImpact <= 3) {
    priceImpactStatus = 'SAFE'
  } else if (priceImpact <= 5) {
    priceImpactStatus = 'ACCEPTABLE'
  } else if (priceImpact <= 10) {
    priceImpactStatus = 'HIGH'
  } else {
    priceImpactStatus = 'DANGEROUS'
  }

  let tradeReadiness: TradeReadiness
  if (verdict === 'DANGER') {
    tradeReadiness = 'RISK_BLOCKED'
  } else if (!routeExists) {
    tradeReadiness = 'NO_ROUTE'
  } else if (priceImpactStatus === 'DANGEROUS') {
    tradeReadiness = 'RISK_BLOCKED'
  } else if (riskScore < 70) {
    tradeReadiness = 'RISK_BLOCKED'
  } else if (liquidity < 5000) {
    tradeReadiness = 'NEEDS_REVIEW'
  } else if (priceImpactStatus === 'HIGH') {
    tradeReadiness = 'NEEDS_REVIEW'
  } else {
    tradeReadiness = 'READY_TO_REVIEW'
  }

  let suggestedSlippage = 3
  if (priceImpact !== undefined && priceImpact > 10) suggestedSlippage = 10
  else if (priceImpact !== undefined && priceImpact > 5) suggestedSlippage = 5
  if (liquidity < 5000) suggestedSlippage = Math.max(suggestedSlippage, 5)

  const suggestedMaxBuySize = calculateSuggestedMaxBuySize(liquidity, riskScore, priceImpact)

  const warnings: string[] = []
  if (!routeExists) warnings.push('No Jupiter route available')
  if (priceImpactStatus === 'DANGEROUS') warnings.push('Price impact is dangerous')
  if (priceImpactStatus === 'HIGH') warnings.push('Price impact is high')
  if (liquidity < 5000) warnings.push('Liquidity is critically low')
  if (verdict === 'DANGER') warnings.push('Token has critical risk flags')

  return {
    routeStatus,
    priceImpactStatus,
    tradeReadiness,
    suggestedSlippage,
    suggestedMaxBuySize,
    warnings,
  }
}
