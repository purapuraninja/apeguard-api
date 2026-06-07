import {
  FeedTokenWithStatus,
  ScanResult,
  CandidateToken,
  CandidateType,
  CandidateScore,
  CandidateConfig,
  Verdict,
  RiskFactor,
} from '@/types'
import { generateNarrativeFromCandidate } from './narrative-engine'

const DEFAULT_CONFIG: CandidateConfig = {
  minLiquidity: 5000,
  minVolume5m: 10000,
  minMarketCap: 5000,
  maxMarketCap: 250000,
  minCandidateScore: 60,
  showSpeculative: false,
}

function calculateRiskScore(scanResult: ScanResult): number {
  return scanResult.totalScore
}

function calculateMomentumScore(token: FeedTokenWithStatus, scanResult?: ScanResult): number {
  let score = 50

  if (token.priceChange > 50) score += 30
  else if (token.priceChange > 20) score += 20
  else if (token.priceChange > 5) score += 10
  else if (token.priceChange > 0) score += 5
  else if (token.priceChange < -20) score -= 20
  else if (token.priceChange < -5) score -= 10

  if (token.buys > 0 && token.sells > 0) {
    const ratio = token.buys / token.sells
    if (ratio > 1.5 && ratio < 5) score += 15
    else if (ratio > 1.2) score += 10
    else if (ratio < 0.5) score -= 15
  }

  if (scanResult) {
    const candleFactor = scanResult.factors.find(f => f.name === 'Candle Momentum')
    if (candleFactor) {
      const candlePct = (candleFactor.score / candleFactor.maxScore) * 100
      score = Math.round(score * 0.7 + candlePct * 0.3)
    }
  }

  return Math.max(0, Math.min(100, score))
}

function calculateLiquidityScore(token: FeedTokenWithStatus): number {
  if (token.liquidity >= 50000) return 100
  if (token.liquidity >= 25000) return 85
  if (token.liquidity >= 10000) return 70
  if (token.liquidity >= 5000) return 55
  if (token.liquidity >= 2000) return 35
  return 15
}

function calculateVolumeQualityScore(token: FeedTokenWithStatus, scanResult?: ScanResult): number {
  let score = 50

  if (token.volume5m >= 50000) score += 25
  else if (token.volume5m >= 20000) score += 15
  else if (token.volume5m >= 10000) score += 10
  else if (token.volume5m >= 5000) score += 5

  if (scanResult) {
    const volFactor = scanResult.factors.find(f => f.name === 'Volume Quality')
    if (volFactor) {
      const volPct = (volFactor.score / volFactor.maxScore) * 100
      score = Math.round(score * 0.5 + volPct * 0.5)
    }
  }

  if (token.buys > 0 && token.sells > 0) {
    const ratio = token.buys / token.sells
    if (ratio > 10 || ratio < 0.1) score -= 20
  }

  return Math.max(0, Math.min(100, score))
}

function calculateBuySellPressureScore(token: FeedTokenWithStatus): number {
  if (token.buys === 0 && token.sells === 0) return 40

  const total = token.buys + token.sells
  const buyPct = (token.buys / total) * 100

  if (buyPct >= 55 && buyPct <= 75) return 90
  if (buyPct >= 50 && buyPct <= 80) return 75
  if (buyPct >= 45 && buyPct <= 85) return 60
  if (buyPct > 85) return 30
  if (buyPct < 45) return 40

  return 50
}

function calculateFreshnessScore(token: FeedTokenWithStatus): number {
  const ageMinutes = parseAgeToMinutes(token.age)
  if (ageMinutes <= 5) return 100
  if (ageMinutes <= 15) return 90
  if (ageMinutes <= 30) return 80
  if (ageMinutes <= 60) return 65
  if (ageMinutes <= 180) return 45
  if (ageMinutes <= 1440) return 25
  return 10
}

function parseAgeToMinutes(age: string): number {
  const match = age.match(/(\d+)([mhd])/)
  if (!match) return 999
  const val = parseInt(match[1])
  switch (match[2]) {
    case 'm': return val
    case 'h': return val * 60
    case 'd': return val * 1440
    default: return 999
  }
}

export function calculateCandidateScore(
  token: FeedTokenWithStatus,
  scanResult?: ScanResult
): CandidateScore {
  const riskScore = scanResult ? calculateRiskScore(scanResult) : 50
  const momentumScore = calculateMomentumScore(token, scanResult)
  const liquidityScore = calculateLiquidityScore(token)
  const volumeQualityScore = calculateVolumeQualityScore(token, scanResult)
  const buySellPressureScore = calculateBuySellPressureScore(token)
  const freshnessScore = calculateFreshnessScore(token)

  let total = Math.round(
    riskScore * 0.50 +
    momentumScore * 0.20 +
    liquidityScore * 0.10 +
    volumeQualityScore * 0.10 +
    buySellPressureScore * 0.05 +
    freshnessScore * 0.05
  )

  if (token.dataQuality === 'mock') {
    total = Math.round(total * 0.7)
  } else if (token.dataQuality === 'degraded') {
    total = Math.round(total * 0.85)
  }

  if (scanResult) {
    total = applyCriticalCaps(total, scanResult, token)
  }

  return {
    total: Math.max(0, Math.min(100, total)),
    riskScore,
    momentumScore,
    liquidityScore,
    volumeQualityScore,
    buySellPressureScore,
    freshnessScore,
  }
}

function applyCriticalCaps(score: number, scanResult: ScanResult, token: FeedTokenWithStatus): number {
  let capped = score

  const contractFactor = scanResult.factors.find(f => f.name === 'Contract Safety')
  const bundleFactor = scanResult.factors.find(f => f.name === 'Bundle / Sniper Risk')
  const holderFactor = scanResult.factors.find(f => f.name === 'Holder Distribution')
  const liqFactor = scanResult.factors.find(f => f.name === 'Liquidity Quality')
  const volFactor = scanResult.factors.find(f => f.name === 'Volume Quality')

  let criticalCount = 0

  if (contractFactor?.status === 'critical') {
    capped = Math.min(capped, 49)
    criticalCount++
  }
  if (contractFactor?.status === 'danger') {
    capped = Math.min(capped, 59)
  }

  if (holderFactor?.status === 'critical') {
    capped = Math.min(capped, 59)
    criticalCount++
  }

  if (liqFactor?.status === 'critical' || token.liquidity < 1000) {
    capped = Math.min(capped, 49)
    criticalCount++
  }

  if (bundleFactor?.status === 'critical') {
    capped = Math.min(capped, 49)
    criticalCount++
  }

  if (volFactor?.status === 'danger') {
    capped = Math.min(capped, 59)
    criticalCount++
  }

  if (criticalCount >= 2) {
    capped = Math.min(capped, 39)
  }

  if (scanResult.totalScore < 60) {
    capped = Math.min(capped, 49)
  }

  return capped
}

function determineCandidateType(score: number): CandidateType {
  if (score >= 85) return 'strong'
  if (score >= 70) return 'watch'
  return 'speculative'
}

function getMainReason(token: FeedTokenWithStatus, scanResult?: ScanResult, candidateType?: CandidateType): string {
  const reasons: string[] = []

  if (scanResult) {
    const cleanFactors = scanResult.factors.filter(f => f.status === 'safe')
    if (cleanFactors.length >= 4) {
      reasons.push('Clean contract with strong risk structure')
    }

    const contractFactor = scanResult.factors.find(f => f.name === 'Contract Safety')
    const volFactor = scanResult.factors.find(f => f.name === 'Volume Quality')
    const liqFactor = scanResult.factors.find(f => f.name === 'Liquidity Quality')

    if (contractFactor?.status === 'safe' && volFactor?.status === 'safe') {
      reasons.push('Clean contract + strong organic volume')
    }
    if (liqFactor?.status === 'safe' && token.buys > token.sells) {
      reasons.push('Good liquidity + balanced buy pressure')
    }
  }

  if (token.priceChange > 20 && token.buys > token.sells * 1.2) {
    reasons.push('Strong candle momentum + no critical red flags')
  }

  const ageMin = parseAgeToMinutes(token.age)
  if (ageMin <= 30 && token.liquidity > 5000) {
    reasons.push('Fresh token with improving holder distribution')
  }

  if (candidateType === 'watch') {
    reasons.push('Watch only: good momentum but liquidity still thin')
  }

  if (reasons.length === 0) {
    if (token.volume5m > 20000) reasons.push('Active volume with moderate risk')
    else if (token.liquidity > 10000) reasons.push('Adequate liquidity for monitoring')
    else reasons.push('Passes minimum risk filters')
  }

  return reasons[0]
}

function getEntryTrigger(candidateType: CandidateType, token: FeedTokenWithStatus): string {
  const triggers: string[] = []

  if (candidateType === 'strong') {
    if (token.priceChange > 0) triggers.push('Wait for next candle confirmation')
    if (token.liquidity > 10000) triggers.push('Liquidity above threshold')
    triggers.push('Wait for buy pressure to remain stable')
  } else if (candidateType === 'watch') {
    triggers.push('Wait for liquidity to stay above threshold')
    triggers.push('Wait for buy pressure to remain stable')
    triggers.push('Watch for breakout confirmation above recent high')
  } else {
    triggers.push('Only consider after full scan completes')
    triggers.push('Wait for holder concentration to reduce')
  }

  return triggers[0]
}

function getInvalidation(candidateType: CandidateType): string {
  const invalidations: string[] = [
    'Remove if bundle risk becomes critical',
    'Remove if liquidity drops sharply',
    'Remove if buy/sell ratio turns heavily negative',
    'Remove if top holders increase concentration',
    'Remove if score drops below 60',
    'Remove if contract risk becomes critical',
    'Remove if price breaks recent support with weak volume',
  ]

  if (candidateType === 'strong') return invalidations[0]
  if (candidateType === 'watch') return invalidations[1]
  return invalidations[4]
}

function passesQuickFilter(token: FeedTokenWithStatus, config: CandidateConfig): boolean {
  if (!token.address || token.address.length < 32) return false
  if (token.liquidity < config.minLiquidity) return false
  if (token.volume5m < config.minVolume5m) return false
  if (token.marketCap < config.minMarketCap || token.marketCap > config.maxMarketCap) return false
  if (token.scanResult?.verdict === 'DANGER') return false

  if (token.buys > 0 && token.sells > 0) {
    const ratio = token.buys / token.sells
    if (ratio > 20 || ratio < 0.05) return false
  }

  return true
}

function passesFullScanCheck(scanResult: ScanResult): boolean {
  if (scanResult.verdict === 'DANGER') return false

  const contractFactor = scanResult.factors.find(f => f.name === 'Contract Safety')
  if (contractFactor?.status === 'critical') return false

  const bundleFactor = scanResult.factors.find(f => f.name === 'Bundle / Sniper Risk')
  if (bundleFactor?.status === 'critical') return false

  const holderFactor = scanResult.factors.find(f => f.name === 'Holder Distribution')
  if (holderFactor?.status === 'critical') return false

  const liqFactor = scanResult.factors.find(f => f.name === 'Liquidity Quality')
  if (liqFactor?.status === 'critical') return false

  return true
}

export function evaluateCandidate(
  token: FeedTokenWithStatus,
  config: CandidateConfig = DEFAULT_CONFIG
): CandidateToken | null {
  if (!passesQuickFilter(token, config)) return null

  const scanResult = token.scanResult
  if (scanResult && !passesFullScanCheck(scanResult)) return null

  const candidateScore = calculateCandidateScore(token, scanResult)

  if (candidateScore.total < config.minCandidateScore) return null
  if (!scanResult && candidateScore.total < 70) return null

  const candidateType = determineCandidateType(candidateScore.total)

  const candidate: CandidateToken = {
    address: token.address,
    symbol: token.symbol,
    name: token.name,
    logo: token.logo,
    candidateType,
    candidateScore,
    riskScore: scanResult ? scanResult.totalScore : 50,
    verdict: scanResult?.verdict || 'UNKNOWN',
    marketCap: token.marketCap,
    liquidity: token.liquidity,
    volume5m: token.volume5m,
    buys: token.buys,
    sells: token.sells,
    priceChange: token.priceChange,
    source: token.source,
    age: token.age,
    dataQuality: token.dataQuality || 'mock',
    categories: token.categories || [],
    mainReason: getMainReason(token, scanResult, candidateType),
    entryTrigger: getEntryTrigger(candidateType, token),
    invalidation: getInvalidation(candidateType),
    greenFlags: scanResult?.greenFlags || [],
    redFlags: scanResult?.redFlags || [],
    discoveredAt: token.discoveredAt,
    lastUpdated: Date.now(),
    scanResult,
  }

  candidate.narrative = generateNarrativeFromCandidate(candidate)

  return candidate
}

export function evaluateAllCandidates(
  tokens: FeedTokenWithStatus[],
  config: CandidateConfig = DEFAULT_CONFIG
): CandidateToken[] {
  const candidates: CandidateToken[] = []

  for (const token of tokens) {
    const candidate = evaluateCandidate(token, config)
    if (candidate) {
      candidates.push(candidate)
    }
  }

  candidates.sort((a, b) => b.candidateScore.total - a.candidateScore.total)

  return candidates
}

export function getCandidateTypeLabel(type: CandidateType): string {
  switch (type) {
    case 'strong': return 'Strong Candidate'
    case 'watch': return 'Watch Candidate'
    case 'speculative': return 'Speculative'
  }
}

export function getCandidateTypeColor(type: CandidateType): string {
  switch (type) {
    case 'strong': return 'text-safe bg-safe/10 border-safe/30'
    case 'watch': return 'text-accent-cyan bg-accent-cyan/10 border-accent-cyan/30'
    case 'speculative': return 'text-risk bg-risk/10 border-risk/30'
  }
}

export { DEFAULT_CONFIG }
