import { CandidateToken, BuyVerdict, RiskBlockedReason, TradeReadiness, DecisionFrameworkResult, DecisionScorecard, DataCompleteness } from '@/types'
import { calculateBuyScore, getBuyScoreType, calculateSuggestedMaxBuySize } from './jupiter'

export function evaluateBuyRecommendation(
  candidate: CandidateToken,
  routeExists: boolean,
  priceImpact: number | undefined,
  liquidity: number,
  whaleScore?: number,
  whaleSignal?: string
): DecisionFrameworkResult {
  const riskBlockedReasons: RiskBlockedReason[] = []
  const redFlags: string[] = [...candidate.redFlags]
  const greenFlags: string[] = [...candidate.greenFlags]
  const dataGaps: string[] = []
  const invalidation: string[] = [candidate.invalidation]

  const buyScoreResult = calculateBuyScore(candidate, routeExists, priceImpact, liquidity, whaleScore)
  const buyScore = buyScoreResult.total

  const riskScore = candidate.riskScore
  const candidateScoreVal = candidate.candidateScore.total

  let allGatesPass = true
  let hasCriticalBlock = false

  if (riskScore < 70) {
    riskBlockedReasons.push('risk_score_low')
    redFlags.push(`Risk score too low: ${riskScore}/100 (minimum 70)`)
    allGatesPass = false
  }

  if (candidateScoreVal < 75) {
    riskBlockedReasons.push('data_incomplete')
    redFlags.push(`Candidate score too low: ${candidateScoreVal}/100 (minimum 75)`)
    allGatesPass = false
  }

  if (!routeExists) {
    riskBlockedReasons.push('no_sell_route')
    redFlags.push('No Jupiter route available for this token')
    allGatesPass = false
  }

  if (priceImpact !== undefined && priceImpact >= 10) {
    riskBlockedReasons.push('lp_unsafe')
    redFlags.push(`Price impact too high: ${priceImpact.toFixed(2)}% (maximum 10%)`)
    allGatesPass = false
  }

  if (liquidity <= 5000) {
    riskBlockedReasons.push('lp_unsafe')
    redFlags.push(`Liquidity too low: $${liquidity.toLocaleString()} (minimum $5,000)`)
    allGatesPass = false
  }

  if (whaleSignal === 'selling' || whaleSignal === 'distribution') {
    riskBlockedReasons.push('whale_distribution')
    redFlags.push('Whale activity indicates selling/distribution')
    allGatesPass = false
  }

  if (candidate.dataQuality === 'mock') {
    riskBlockedReasons.push('confidence_low')
    redFlags.push('Data quality is simulated/mock - low confidence')
    allGatesPass = false
    dataGaps.push('Real market data unavailable')
  }

  if (candidate.verdict === 'DANGER') {
    riskBlockedReasons.push('critical_red_flags')
    hasCriticalBlock = true
  }

  const hasMintAuthority = candidate.redFlags.some(f =>
    f.toLowerCase().includes('mint authority') && f.toLowerCase().includes('active')
  )
  if (hasMintAuthority) {
    if (!riskBlockedReasons.includes('mint_authority_active')) {
      riskBlockedReasons.push('mint_authority_active')
    }
    hasCriticalBlock = true
  }

  const hasFreezeAuthority = candidate.redFlags.some(f =>
    f.toLowerCase().includes('freeze authority') && f.toLowerCase().includes('active')
  )
  if (hasFreezeAuthority) {
    if (!riskBlockedReasons.includes('freeze_authority_active')) {
      riskBlockedReasons.push('freeze_authority_active')
    }
    hasCriticalBlock = true
  }

  const hasBundleExtreme = candidate.redFlags.some(f =>
    f.toLowerCase().includes('bundle') && (f.toLowerCase().includes('extreme') || f.toLowerCase().includes('critical'))
  )
  if (hasBundleExtreme) {
    if (!riskBlockedReasons.includes('bundle_extreme')) {
      riskBlockedReasons.push('bundle_extreme')
    }
    hasCriticalBlock = true
  }

  const hasHoneypot = candidate.redFlags.some(f =>
    f.toLowerCase().includes('honeypot')
  )
  if (hasHoneypot) {
    if (!riskBlockedReasons.includes('honeypot')) {
      riskBlockedReasons.push('honeypot')
    }
    hasCriticalBlock = true
  }

  if (candidate.dataQuality === 'degraded') {
    dataGaps.push('Partial market data - some metrics may be inaccurate')
  }

  if (whaleScore === undefined) {
    dataGaps.push('Whale activity data unavailable')
  }

  let buyVerdict: BuyVerdict
  if (hasCriticalBlock) {
    buyVerdict = 'RISK_BLOCKED'
  } else if (buyScore >= 90 && allGatesPass) {
    buyVerdict = 'STRONG_BUY_CANDIDATE'
  } else if (buyScore >= 80 && allGatesPass) {
    buyVerdict = 'BUY_CANDIDATE'
  } else if (buyScore >= 70) {
    buyVerdict = 'WATCH_FIRST'
  } else {
    buyVerdict = 'NOT_RECOMMENDED'
  }

  let tradeReadiness: TradeReadiness
  if (buyVerdict === 'RISK_BLOCKED' || hasCriticalBlock) {
    tradeReadiness = 'RISK_BLOCKED'
  } else if (!routeExists) {
    tradeReadiness = 'NO_ROUTE'
  } else if (buyScore >= 80 && allGatesPass) {
    tradeReadiness = 'READY_TO_REVIEW'
  } else {
    tradeReadiness = 'NEEDS_REVIEW'
  }

  let confidence: DataCompleteness
  if (candidate.dataQuality === 'mock') {
    confidence = 'incomplete'
  } else if (candidate.dataQuality === 'degraded') {
    confidence = 'partial'
  } else if (whaleScore === undefined) {
    confidence = 'partial'
  } else {
    confidence = 'complete'
  }

  const scorecard: DecisionScorecard = {
    riskScore,
    candidateScore: candidateScoreVal,
    buyScore,
    momentumScore: candidate.candidateScore.momentumScore,
    trendingScore: 0,
    whaleScore: whaleScore ?? 0,
    authorityScore: hasMintAuthority || hasFreezeAuthority ? 0 : 100,
    bundleScore: hasBundleExtreme ? 0 : 100,
    holderScore: 100,
    volumeScore: candidate.candidateScore.volumeQualityScore,
    candleScore: 100,
    executionScore: routeExists ? 80 : 10,
    narrativeScore: 100,
  }

  if (routeExists) greenFlags.push('Jupiter route available')
  if (priceImpact !== undefined && priceImpact <= 3) greenFlags.push(`Low price impact: ${priceImpact.toFixed(2)}%`)
  if (liquidity >= 25000) greenFlags.push(`Strong liquidity: $${liquidity.toLocaleString()}`)
  if (riskScore >= 85) greenFlags.push(`Excellent risk score: ${riskScore}/100`)
  if (whaleScore !== undefined && whaleScore >= 70) greenFlags.push('Whale accumulation detected')

  const maxBuySize = calculateSuggestedMaxBuySize(liquidity, riskScore, priceImpact)

  let recommendedAction: string
  switch (buyVerdict) {
    case 'STRONG_BUY_CANDIDATE':
      recommendedAction = `Strong buy candidate. Score: ${buyScore}/100. Suggested max: ${maxBuySize.toFixed(2)} SOL. Review entry trigger and execute with caution.`
      break
    case 'BUY_CANDIDATE':
      recommendedAction = `Buy candidate. Score: ${buyScore}/100. Suggested max: ${maxBuySize.toFixed(2)} SOL. Confirm market conditions before entry.`
      break
    case 'WATCH_FIRST':
      recommendedAction = `Watch first. Score: ${buyScore}/100. Needs stronger signals before entry. Monitor for improvement.`
      break
    case 'RISK_BLOCKED':
      recommendedAction = `Risk blocked. ${riskBlockedReasons.length} issue(s) detected. Do not buy until resolved.`
      break
    default:
      recommendedAction = `Not recommended. Score: ${buyScore}/100. Fails multiple quality gates.`
  }

  if (buyVerdict === 'RISK_BLOCKED') {
    invalidation.push('Resolve all risk-blocked reasons before reconsidering')
  }
  if (hasMintAuthority) invalidation.push('Mint authority must be revoked')
  if (hasFreezeAuthority) invalidation.push('Freeze authority must be revoked')
  if (!routeExists) invalidation.push('Jupiter route must become available')

  return {
    verdict: candidate.verdict === 'DANGER' ? 'DANGER' : candidate.verdict,
    buyVerdict,
    tradeReadiness,
    confidence,
    riskBlockedReasons,
    scorecard,
    redFlags,
    greenFlags,
    recommendedAction,
    invalidation,
    dataGaps,
  }
}

export function getBuyVerdictLabel(verdict: BuyVerdict): string {
  switch (verdict) {
    case 'STRONG_BUY_CANDIDATE': return 'Strong Buy'
    case 'BUY_CANDIDATE': return 'Buy Candidate'
    case 'WATCH_FIRST': return 'Watch First'
    case 'NOT_RECOMMENDED': return 'Not Recommended'
    case 'RISK_BLOCKED': return 'Risk Blocked'
    default: return 'Unknown'
  }
}

export function getBuyVerdictColor(verdict: BuyVerdict): string {
  switch (verdict) {
    case 'STRONG_BUY_CANDIDATE': return 'text-green-400 bg-green-500/20 border-green-500/30'
    case 'BUY_CANDIDATE': return 'text-emerald-400 bg-emerald-500/20 border-emerald-500/30'
    case 'WATCH_FIRST': return 'text-yellow-400 bg-yellow-500/20 border-yellow-500/30'
    case 'NOT_RECOMMENDED': return 'text-gray-400 bg-gray-500/20 border-gray-500/30'
    case 'RISK_BLOCKED': return 'text-red-400 bg-red-500/20 border-red-500/30'
    default: return 'text-gray-400 bg-gray-500/20 border-gray-500/30'
  }
}

export function getTradeReadinessLabel(readiness: TradeReadiness): string {
  switch (readiness) {
    case 'READY_TO_REVIEW': return 'Ready to Review'
    case 'NEEDS_REVIEW': return 'Needs Review'
    case 'NO_ROUTE': return 'No Route'
    case 'RISK_BLOCKED': return 'Risk Blocked'
    default: return 'Unknown'
  }
}

export function getTradeReadinessColor(readiness: TradeReadiness): string {
  switch (readiness) {
    case 'READY_TO_REVIEW': return 'text-green-400 bg-green-500/20 border-green-500/30'
    case 'NEEDS_REVIEW': return 'text-yellow-400 bg-yellow-500/20 border-yellow-500/30'
    case 'NO_ROUTE': return 'text-orange-400 bg-orange-500/20 border-orange-500/30'
    case 'RISK_BLOCKED': return 'text-red-400 bg-red-500/20 border-red-500/30'
    default: return 'text-gray-400 bg-gray-500/20 border-gray-500/30'
  }
}

export function getRiskBlockedLabel(reason: RiskBlockedReason): string {
  switch (reason) {
    case 'mint_authority_active': return 'Mint Authority Active'
    case 'freeze_authority_active': return 'Freeze Authority Active'
    case 'lp_unsafe': return 'Liquidity Unsafe'
    case 'bundle_extreme': return 'Extreme Bundle Risk'
    case 'honeypot': return 'Honeypot Detected'
    case 'no_sell_route': return 'No Sell Route'
    case 'whale_distribution': return 'Whale Distribution'
    case 'dev_selling': return 'Developer Selling'
    case 'critical_red_flags': return 'Critical Red Flags'
    case 'risk_score_low': return 'Risk Score Too Low'
    case 'confidence_low': return 'Low Confidence'
    case 'data_incomplete': return 'Data Incomplete'
    default: return 'Unknown Risk'
  }
}
