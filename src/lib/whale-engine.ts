import {
  WhaleActivityResult,
  WhaleSignal,
  WhaleBias,
  WhaleConfidence,
  WhaleEvent,
  WhaleWalletSummary,
  WhaleDataSource,
  WhaleConfig,
  FeedToken,
  ScanResult,
  DexMarketData,
} from '@/types'
import { getLargeTrades, getTokenTransactions } from './okx-service'

const DEFAULT_CONFIG: WhaleConfig = {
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
}

export async function analyzeWhaleActivity(
  token: FeedToken,
  scanResult?: ScanResult,
  dexData?: DexMarketData,
  config: WhaleConfig = DEFAULT_CONFIG
): Promise<WhaleActivityResult> {
  const warnings: string[] = []
  const dataSources: WhaleDataSource[] = []
  const events: WhaleEvent[] = []
  const accumulationWallets: WhaleWalletSummary[] = []
  const sellingWallets: WhaleWalletSummary[] = []

  let whaleBuyVolumeUsd = 0
  let whaleSellVolumeUsd = 0
  let whaleBuyCount = 0
  let whaleSellCount = 0
  let largeTransferCount = 0
  let topHolderBalanceChangePct = 0
  let netWhaleFlowUsd = 0
  let suspiciousWalletMovement = false

  const now = Date.now()
  const windowMs = config.windowMinutes * 60 * 1000
  const liquidity = dexData?.liquidityUsd || token.liquidity || 0
  const marketCap = dexData?.marketCap || token.marketCap || 0
  const largeTxThreshold = Math.max(
    config.largeTxUsdThreshold,
    liquidity * (config.largeTxLiquidityPct / 100)
  )

  if (config.okxEnabled) {
    const { data: txData, error: txError } = await getLargeTrades(token.address, {
      minValueUsd: largeTxThreshold,
      limit: 50,
    })

    if (txData && !txError) {
      dataSources.push('okx')

      for (const tx of txData) {
        const txTime = tx.timestamp || now
        if (now - txTime > windowMs) continue

        const amountUsd = parseFloat(tx.amount) || 0
        const isBuy = tx.type === 'buy' || tx.type === 'swap'

        events.push({
          timestamp: txTime,
          walletAddress: tx.from,
          type: isBuy ? 'large_buy' : 'large_sell',
          amountUsd,
          txHash: tx.txHash,
          source: 'okx',
          confidence: 'Medium',
          explanation: isBuy
            ? `Large buy of $${amountUsd.toFixed(0)} detected`
            : `Large sell of $${amountUsd.toFixed(0)} detected`,
        })

        if (isBuy) {
          whaleBuyVolumeUsd += amountUsd
          whaleBuyCount++
        } else {
          whaleSellVolumeUsd += amountUsd
          whaleSellCount++
        }
      }
    } else if (txError) {
      warnings.push(`OKX transaction data unavailable: ${txError}`)
    }
  }

  if (config.onChainEnabled && scanResult) {
    dataSources.push('solana_rpc')

    const holderFactor = scanResult.factors.find(f => f.name === 'Holder Distribution')
    if (holderFactor) {
      if (holderFactor.status === 'critical' || holderFactor.status === 'danger') {
        topHolderBalanceChangePct = -10
        warnings.push('Top holder concentration is high')
      }
    }

    const bundleFactor = scanResult.factors.find(f => f.name === 'Bundle / Sniper Risk')
    if (bundleFactor && bundleFactor.status === 'critical') {
      suspiciousWalletMovement = true
      warnings.push('Bundle/sniper risk detected - possible coordinated wallet activity')
    }

    const devFactor = scanResult.factors.find(f => f.name === 'Dev Wallet Behavior')
    if (devFactor && (devFactor.status === 'danger' || devFactor.status === 'critical')) {
      events.push({
        timestamp: now,
        type: 'large_sell',
        source: 'internal',
        confidence: 'High',
        explanation: 'Dev wallet activity detected - distribution risk',
      })
      whaleSellCount++
      warnings.push('Dev wallet activity detected')
    }
  }

  if (dexData) {
    dataSources.push('dexscreener')

    const buys = dexData.buysM5 || 0
    const sells = dexData.sellsM5 || 0

    if (buys > 0 && sells > 0) {
      const ratio = buys / sells
      if (ratio > 2) {
        whaleBuyVolumeUsd += liquidity * 0.01
        whaleBuyCount += Math.floor(buys / 10)
      } else if (ratio < 0.5) {
        whaleSellVolumeUsd += liquidity * 0.01
        whaleSellCount += Math.floor(sells / 10)
      }
    }
  }

  netWhaleFlowUsd = whaleBuyVolumeUsd - whaleSellVolumeUsd

  const whaleScore = calculateWhaleScore({
    netWhaleFlowUsd,
    topHolderBalanceChangePct,
    whaleBuyCount,
    whaleSellCount,
    liquidity,
    suspiciousWalletMovement,
    dataQuality: dataSources.length > 0 ? 'medium' : 'low',
  })

  const whaleSignal = determineWhaleSignal(
    netWhaleFlowUsd,
    whaleBuyCount,
    whaleSellCount,
    topHolderBalanceChangePct,
    suspiciousWalletMovement
  )

  const confidence = determineConfidence(dataSources, events.length, warnings)

  const explanation = buildExplanation(
    whaleSignal,
    netWhaleFlowUsd,
    whaleBuyCount,
    whaleSellCount,
    topHolderBalanceChangePct,
    warnings
  )

  return {
    tokenAddress: token.address,
    whaleSignal,
    whaleScore,
    confidence,
    netWhaleFlowUsd,
    whaleBuyVolumeUsd,
    whaleSellVolumeUsd,
    whaleBuyCount,
    whaleSellCount,
    largeTransferCount,
    topHolderBalanceChangePct,
    topHolderNetFlowUsd: netWhaleFlowUsd,
    suspiciousWalletMovement,
    accumulationWallets,
    sellingWallets,
    topEvents: events.slice(0, 10),
    warnings,
    explanation,
    dataSources,
    lastUpdatedAt: now,
  }
}

function calculateWhaleScore(params: {
  netWhaleFlowUsd: number
  topHolderBalanceChangePct: number
  whaleBuyCount: number
  whaleSellCount: number
  liquidity: number
  suspiciousWalletMovement: boolean
  dataQuality: 'low' | 'medium' | 'high'
}): number {
  let score = 50

  if (params.netWhaleFlowUsd > 0) {
    const flowPct = params.liquidity > 0 ? (params.netWhaleFlowUsd / params.liquidity) * 100 : 0
    if (flowPct > 5) score += 30
    else if (flowPct > 2) score += 20
    else if (flowPct > 0.5) score += 10
    else score += 5
  } else if (params.netWhaleFlowUsd < 0) {
    const flowPct = params.liquidity > 0 ? (Math.abs(params.netWhaleFlowUsd) / params.liquidity) * 100 : 0
    if (flowPct > 5) score -= 30
    else if (flowPct > 2) score -= 20
    else if (flowPct > 0.5) score -= 10
    else score -= 5
  }

  if (params.topHolderBalanceChangePct > 0) {
    score += Math.min(20, params.topHolderBalanceChangePct * 2)
  } else if (params.topHolderBalanceChangePct < 0) {
    score += Math.max(-20, params.topHolderBalanceChangePct * 2)
  }

  const totalTxns = params.whaleBuyCount + params.whaleSellCount
  if (totalTxns > 0) {
    const buyRatio = params.whaleBuyCount / totalTxns
    if (buyRatio > 0.7) score += 15
    else if (buyRatio > 0.6) score += 10
    else if (buyRatio < 0.3) score -= 15
    else if (buyRatio < 0.4) score -= 10
  }

  if (params.suspiciousWalletMovement) {
    score -= 20
  }

  if (params.dataQuality === 'low') {
    score = Math.round(score * 0.7)
  } else if (params.dataQuality === 'medium') {
    score = Math.round(score * 0.85)
  }

  return Math.max(0, Math.min(100, score))
}

function determineWhaleSignal(
  netFlowUsd: number,
  buyCount: number,
  sellCount: number,
  topHolderChange: number,
  suspicious: boolean
): WhaleSignal {
  if (suspicious) return 'mixed'

  const totalTxns = buyCount + sellCount
  if (totalTxns === 0 && topHolderChange === 0) return 'unknown'

  const buyRatio = totalTxns > 0 ? buyCount / totalTxns : 0.5

  if (netFlowUsd > 0 && buyRatio > 0.6 && topHolderChange >= 0) return 'accumulation'
  if (netFlowUsd < 0 && buyRatio < 0.4 && topHolderChange <= 0) return 'selling'
  if (netFlowUsd > 0 && buyRatio > 0.5) return 'accumulation'
  if (netFlowUsd < 0 && buyRatio < 0.5) return 'selling'

  if (Math.abs(netFlowUsd) < 100 && Math.abs(topHolderChange) < 2) return 'neutral'

  return 'mixed'
}

function determineConfidence(
  dataSources: WhaleDataSource[],
  eventCount: number,
  warnings: string[]
): WhaleConfidence {
  let score = 0

  if (dataSources.includes('solana_rpc')) score += 30
  if (dataSources.includes('okx')) score += 20
  if (dataSources.includes('helius')) score += 25
  if (dataSources.includes('dexscreener')) score += 10

  if (eventCount >= 10) score += 20
  else if (eventCount >= 5) score += 10
  else if (eventCount >= 1) score += 5

  if (warnings.length > 3) score -= 10

  if (score >= 60) return 'High'
  if (score >= 30) return 'Medium'
  return 'Low'
}

function buildExplanation(
  signal: WhaleSignal,
  netFlowUsd: number,
  buyCount: number,
  sellCount: number,
  topHolderChange: number,
  warnings: string[]
): string {
  const parts: string[] = []

  switch (signal) {
    case 'accumulation':
      parts.push('Large wallets appear to be net accumulating.')
      if (netFlowUsd > 0) parts.push(`Net whale flow: +$${netFlowUsd.toFixed(0)}.`)
      if (buyCount > sellCount) parts.push(`More large buys (${buyCount}) than sells (${sellCount}).`)
      break
    case 'selling':
      parts.push('Large wallets appear to be net selling.')
      if (netFlowUsd < 0) parts.push(`Net whale flow: -$${Math.abs(netFlowUsd).toFixed(0)}.`)
      if (sellCount > buyCount) parts.push(`More large sells (${sellCount}) than buys (${buyCount}).`)
      break
    case 'mixed':
      parts.push('Whale activity is mixed.')
      parts.push(`${buyCount} large buys, ${sellCount} large sells detected.`)
      break
    case 'neutral':
      parts.push('No significant whale activity detected.')
      break
    case 'unknown':
      parts.push('Not enough data to classify whale activity.')
      break
  }

  if (topHolderChange > 5) parts.push('Top holders increasing positions.')
  else if (topHolderChange < -5) parts.push('Top holders reducing exposure.')

  if (warnings.length > 0) {
    parts.push('Warnings: ' + warnings.slice(0, 2).join('; '))
  }

  return parts.join(' ')
}

export function getWhaleSignalColor(signal: WhaleSignal): string {
  switch (signal) {
    case 'accumulation': return 'text-safe bg-safe/10 border-safe/30'
    case 'selling': return 'text-danger bg-danger/10 border-danger/30'
    case 'mixed': return 'text-watch bg-watch/10 border-watch/30'
    case 'neutral': return 'text-text-muted bg-text-muted/10 border-text-muted/30'
    case 'unknown': return 'text-text-muted bg-text-muted/10 border-text-muted/30'
  }
}

export function getWhaleSignalLabel(signal: WhaleSignal): string {
  switch (signal) {
    case 'accumulation': return 'Possible Accumulation'
    case 'selling': return 'Selling Pressure'
    case 'mixed': return 'Mixed Flow'
    case 'neutral': return 'Neutral'
    case 'unknown': return 'Unknown'
  }
}

export function getWhaleScoreColor(score: number): string {
  if (score >= 80) return 'text-safe'
  if (score >= 60) return 'text-accent-cyan'
  if (score >= 40) return 'text-watch'
  if (score >= 20) return 'text-risk'
  return 'text-danger'
}

export function getWhaleScoreLabel(score: number): string {
  if (score >= 80) return 'Strong Accumulation'
  if (score >= 60) return 'Moderate Accumulation'
  if (score >= 40) return 'Mixed/Neutral'
  if (score >= 20) return 'Selling Pressure'
  return 'Strong Selling'
}

export function determineWhaleBias(
  signal: WhaleSignal,
  score: number,
  suspiciousMovement: boolean,
  confidence: WhaleConfidence
): WhaleBias {
  if (confidence === 'Low') return 'UNKNOWN'
  if (suspiciousMovement) return 'DANGEROUS'

  switch (signal) {
    case 'accumulation':
      if (score >= 80) return 'STRONG_ACCUMULATION'
      return 'ACCUMULATION'
    case 'selling':
      if (score <= 20) return 'DANGEROUS'
      return 'DISTRIBUTION'
    case 'mixed':
      return 'MIXED'
    case 'neutral':
      return 'NEUTRAL'
    case 'unknown':
      return 'UNKNOWN'
  }
}

export function getWhaleBiasLabel(bias: WhaleBias): string {
  switch (bias) {
    case 'STRONG_ACCUMULATION': return 'Strong Accumulation'
    case 'ACCUMULATION': return 'Accumulation'
    case 'NEUTRAL': return 'Neutral'
    case 'MIXED': return 'Mixed'
    case 'DISTRIBUTION': return 'Distribution'
    case 'DANGEROUS': return 'Dangerous'
    case 'UNKNOWN': return 'Unknown'
  }
}

export function getWhaleBiasColor(bias: WhaleBias): string {
  switch (bias) {
    case 'STRONG_ACCUMULATION': return 'text-safe bg-safe/10 border-safe/30'
    case 'ACCUMULATION': return 'text-safe bg-safe/10 border-safe/30'
    case 'NEUTRAL': return 'text-text-muted bg-text-muted/10 border-text-muted/30'
    case 'MIXED': return 'text-watch bg-watch/10 border-watch/30'
    case 'DISTRIBUTION': return 'text-risk bg-risk/10 border-risk/30'
    case 'DANGEROUS': return 'text-danger bg-danger/10 border-danger/30'
    case 'UNKNOWN': return 'text-text-muted bg-text-muted/10 border-text-muted/30'
  }
}

export function shouldBlockBuyRecommendation(bias: WhaleBias): boolean {
  return bias === 'DISTRIBUTION' || bias === 'DANGEROUS'
}

export function shouldCapBuyScore(bias: WhaleBias): number | null {
  switch (bias) {
    case 'DANGEROUS': return 49
    case 'DISTRIBUTION': return 59
    case 'MIXED': return 69
    default: return null
  }
}
