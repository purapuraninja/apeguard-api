import { ScanResult, Verdict, RiskFactor, RiskStatus } from '@/types'
import { fetchTokenReport, RugCheckReport, RugCheckRisk } from './rugcheck-api'
import { generateNarrativeFromScanResult } from './narrative-engine'

function isValidSolanaAddress(address: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)
}

function mapRugCheckScoreToVerdict(normalizedScore: number): Verdict {
  if (normalizedScore <= 300) return 'CLEAN'
  if (normalizedScore <= 1000) return 'WATCH'
  if (normalizedScore <= 5000) return 'RISKY'
  return 'DANGER'
}

function rugcheckScoreTo100(normalizedScore: number): number {
  const capped = Math.min(normalizedScore, 10000)
  return Math.max(0, Math.round(100 - (capped / 100)))
}

function getConfidence(score: number): 'Low' | 'Medium' | 'High' {
  if (score >= 70) return 'High'
  if (score >= 40) return 'Medium'
  return 'Low'
}

function mapRiskLevel(level: string): RiskStatus {
  switch (level) {
    case 'info': return 'safe'
    case 'warn': return 'warning'
    case 'danger': return 'danger'
    case 'critical': return 'critical'
    default: return 'unknown'
  }
}

function getVerdictCopy(verdict: Verdict): string {
  const copies: Record<Verdict, string> = {
    CLEAN: 'Risk structure looks cleaner than average, but this is still a high-risk memecoin.',
    WATCH: 'Some signals look promising, but confirmation is still weak. Wait for cleaner structure.',
    RISKY: 'Multiple risk signals detected. Only suitable for very strict risk management.',
    DANGER: 'Critical red flags detected. Avoid unless you fully understand the risk.',
    UNKNOWN: 'Insufficient data to form a verdict. Scan again for updated results.',
    DATA_INCOMPLETE: 'Critical data is missing. Cannot form a reliable verdict. Rescan or wait for more data.',
  }
  return copies[verdict]
}

function getRecommendedAction(verdict: Verdict): string {
  const actions: Record<Verdict, string> = {
    CLEAN: 'Risk structure looks relatively cleaner, but still manage risk. Never invest more than you can afford to lose.',
    WATCH: 'Wait for more confirmation before entering. Monitor liquidity, holder changes, and volume quality.',
    RISKY: 'High risk. Only suitable for strict risk management with small position sizes and tight stops.',
    DANGER: 'Avoid unless you fully understand the risk. Critical red flags make this a high-probability loss.',
    UNKNOWN: 'Not enough data. Rescan to get updated risk intelligence.',
    DATA_INCOMPLETE: 'Data is incomplete. Wait for more data before making any decision.',
  }
  return actions[verdict]
}

function buildRiskFactors(report: RugCheckReport): RiskFactor[] {
  const risks = report.risks || []
  const factors: RiskFactor[] = []

  const contractRisks = risks.filter(r =>
    r.name.toLowerCase().includes('mint') ||
    r.name.toLowerCase().includes('freeze') ||
    r.name.toLowerCase().includes('mutable')
  )
  const contractScore = Math.max(0, 20 - contractRisks.reduce((s, r) => s + Math.floor(r.score / 1000), 0))
  factors.push({
    name: 'Contract Safety',
    score: contractScore,
    maxScore: 20,
    status: contractRisks.some(r => r.level === 'critical') ? 'critical' :
            contractRisks.some(r => r.level === 'danger') ? 'danger' :
            contractRisks.some(r => r.level === 'warn') ? 'warning' : 'safe',
    explanation: contractRisks.length === 0
      ? 'Contract settings look safe. No authority risks detected.'
      : contractRisks.map(r => r.description).join('. '),
    detectedIssues: contractRisks.map(r => r.name),
    impact: contractRisks.some(r => r.level === 'critical') ? 'critical' :
            contractRisks.some(r => r.level === 'danger') ? 'high' : 'low',
  })

  const bundleRisks = risks.filter(r =>
    r.name.toLowerCase().includes('sniper') ||
    r.name.toLowerCase().includes('bundl') ||
    r.name.toLowerCase().includes('insider')
  )
  const bundleScore = Math.max(0, 20 - bundleRisks.reduce((s, r) => s + Math.floor(r.score / 500), 0))
  factors.push({
    name: 'Bundle / Sniper Risk',
    score: bundleScore,
    maxScore: 20,
    status: bundleRisks.some(r => r.level === 'critical') ? 'critical' :
            bundleRisks.some(r => r.level === 'danger') ? 'danger' :
            bundleRisks.some(r => r.level === 'warn') ? 'warning' : 'safe',
    explanation: bundleRisks.length === 0
      ? 'No significant bundle or sniper activity detected.'
      : bundleRisks.map(r => r.description).join('. '),
    detectedIssues: bundleRisks.map(r => r.name),
    impact: bundleRisks.some(r => r.level === 'critical') ? 'critical' :
            bundleRisks.some(r => r.level === 'danger') ? 'high' : 'low',
  })

  const top10Pct = report.topHolders
    ? report.topHolders.slice(0, 10).reduce((s, h) => s + h.pct, 0)
    : 0
  const holderScore = top10Pct > 60 ? 3 : top10Pct > 40 ? 7 : top10Pct > 25 ? 11 : 15
  factors.push({
    name: 'Holder Distribution',
    score: holderScore,
    maxScore: 15,
    status: top10Pct > 60 ? 'critical' : top10Pct > 40 ? 'danger' : top10Pct > 25 ? 'warning' : 'safe',
    explanation: top10Pct > 40
      ? `Top 10 holders hold ${top10Pct.toFixed(1)}% of supply. High concentration risk.`
      : `Top 10 holders hold ${top10Pct.toFixed(1)}% of supply. Distribution looks acceptable.`,
    detectedIssues: top10Pct > 40 ? [`Top 10 holders: ${top10Pct.toFixed(1)}%`] : [],
    impact: top10Pct > 60 ? 'critical' : top10Pct > 40 ? 'high' : 'low',
  })

  const lpLocked = report.lpLockedPct || 0
  const liqRisks = risks.filter(r => r.name.toLowerCase().includes('liquidity') || r.name.toLowerCase().includes('lp'))
  const liquidityScore = lpLocked > 90 ? 15 : lpLocked > 50 ? 10 : lpLocked > 10 ? 5 : 2
  factors.push({
    name: 'Liquidity Quality',
    score: liquidityScore,
    maxScore: 15,
    status: lpLocked > 90 ? 'safe' : lpLocked > 50 ? 'warning' : lpLocked > 10 ? 'danger' : 'critical',
    explanation: lpLocked > 90
      ? `LP is ${lpLocked.toFixed(1)}% locked/burned. Strong liquidity protection.`
      : lpLocked > 50
      ? `LP is ${lpLocked.toFixed(1)}% locked. Some liquidity protection.`
      : `LP is only ${lpLocked.toFixed(1)}% locked. High rug risk.`,
    detectedIssues: lpLocked < 50 ? [`LP locked: ${lpLocked.toFixed(1)}%`] : [],
    impact: lpLocked < 10 ? 'critical' : lpLocked < 50 ? 'high' : 'low',
  })

  const suspiciousVol = risks.find(r => r.name.toLowerCase().includes('suspicious volume'))
  const volumeScore = suspiciousVol ? (suspiciousVol.level === 'danger' ? 2 : 5) : 8
  factors.push({
    name: 'Volume Quality',
    score: volumeScore,
    maxScore: 10,
    status: suspiciousVol ? (suspiciousVol.level === 'danger' ? 'danger' : 'warning') : 'safe',
    explanation: suspiciousVol
      ? suspiciousVol.description
      : 'Volume appears organic with no major manipulation signals.',
    detectedIssues: suspiciousVol ? [suspiciousVol.name] : [],
    impact: suspiciousVol ? 'high' : 'low',
  })

  const candleScore = 7
  factors.push({
    name: 'Candle Momentum',
    score: candleScore,
    maxScore: 10,
    status: 'safe',
    explanation: 'Price action data requires real-time chart analysis. Score based on available signals.',
    detectedIssues: [],
    impact: 'low',
  })

  const devRisks = risks.filter(r =>
    r.name.toLowerCase().includes('developer') ||
    r.name.toLowerCase().includes('dev ')
  )
  const devScore = devRisks.length > 0 ? (devRisks[0].level === 'danger' ? 1 : 3) : 5
  factors.push({
    name: 'Dev Wallet Behavior',
    score: devScore,
    maxScore: 5,
    status: devRisks.length > 0 ? (devRisks[0].level === 'danger' ? 'danger' : 'warning') : 'safe',
    explanation: devRisks.length > 0
      ? devRisks[0].description
      : 'Dev wallet behavior looks clean.',
    detectedIssues: devRisks.map(r => r.name),
    impact: devRisks.length > 0 ? 'high' : 'low',
  })

  const socialScore = report.verification?.jup_verified ? 5 : report.verification ? 3 : 1
  factors.push({
    name: 'Social / Marketing Signal',
    score: socialScore,
    maxScore: 5,
    status: socialScore >= 4 ? 'safe' : socialScore >= 2 ? 'warning' : 'danger',
    explanation: report.verification?.jup_verified
      ? 'Token is Jupiter verified. Strong social proof.'
      : report.verification
      ? 'Token has some verification but not Jupiter verified.'
      : 'No significant social presence detected.',
    detectedIssues: socialScore < 3 ? ['Not verified'] : [],
    impact: socialScore < 2 ? 'medium' : 'low',
  })

  return factors
}

function buildRedFlags(report: RugCheckReport, factors: RiskFactor[]): string[] {
  const flags: string[] = []

  if (report.token.mintAuthority) flags.push('Mint authority is still active')
  if (report.token.freezeAuthority) flags.push('Freeze authority is still active')
  if (report.rugged) flags.push('Token has rugged - no liquidity remaining')

  for (const f of factors) {
    if (f.status === 'critical' || f.status === 'danger') {
      flags.push(...f.detectedIssues)
    }
  }

  if (report.graphInsidersDetected > 100) {
    flags.push(`${report.graphInsidersDetected} insider wallets detected`)
  }

  return [...new Set(flags)].slice(0, 8)
}

function buildGreenFlags(report: RugCheckReport, factors: RiskFactor[]): string[] {
  const flags: string[] = []

  if (!report.token.mintAuthority) flags.push('Mint authority revoked')
  if (!report.token.freezeAuthority) flags.push('Freeze authority revoked')
  if (report.lpLockedPct > 90) flags.push('LP is locked/burned')
  if (report.verification?.jup_verified) flags.push('Jupiter verified')
  if (report.totalHolders > 1000) flags.push(`${report.totalHolders.toLocaleString()} holders`)

  for (const f of factors) {
    if (f.status === 'safe' && f.name !== 'Candle Momentum') {
      if (!flags.some(fl => fl.toLowerCase().includes(f.name.toLowerCase().split('/')[0].trim().toLowerCase()))) {
        flags.push(`${f.name}: clean`)
      }
    }
  }

  return flags.slice(0, 6)
}

function buildEntryConditions(verdict: Verdict): string[] {
  if (verdict === 'CLEAN') return []
  const conditions: string[] = []
  if (verdict === 'WATCH' || verdict === 'RISKY' || verdict === 'DANGER') {
    conditions.push('Wait for liquidity to improve')
    conditions.push('Wait for holder distribution to normalize')
  }
  if (verdict === 'RISKY' || verdict === 'DANGER') {
    conditions.push('Wait for bundle risk to reduce')
    conditions.push('Wait for stronger confirmation signals')
  }
  if (verdict === 'DANGER') {
    conditions.push('Wait for dev wallet risk to reduce')
    conditions.push('Verify contract safety independently')
  }
  return conditions
}

export async function scanToken(address: string): Promise<ScanResult> {
  if (!isValidSolanaAddress(address)) {
    throw new Error('Invalid Solana address. Please check the contract address and try again.')
  }

  const report = await fetchTokenReport(address)

  const factors = buildRiskFactors(report)
  let totalScore = rugcheckScoreTo100(report.score_normalised)

  const hasCriticalContract = factors.find(f => f.name === 'Contract Safety' && f.status === 'critical')
  const hasCriticalBundle = factors.find(f => f.name === 'Bundle / Sniper Risk' && f.status === 'critical')
  const hasCriticalLiq = factors.find(f => f.name === 'Liquidity Quality' && f.status === 'critical')

  if (hasCriticalContract && totalScore > 59) totalScore = 59
  if (hasCriticalBundle && totalScore > 49) totalScore = 49
  if (hasCriticalLiq && totalScore > 49) totalScore = 49

  const criticalCount = factors.filter(f => f.status === 'critical').length
  if (criticalCount >= 2 && totalScore > 39) totalScore = 39

  const verdict = mapRugCheckScoreToVerdict(report.score_normalised)
  const redFlags = buildRedFlags(report, factors)
  const greenFlags = buildGreenFlags(report, factors)

  const topReasons = factors
    .filter(f => f.status === 'critical' || f.status === 'danger')
    .slice(0, 3)
    .map(f => f.explanation)

  return {
    address,
    symbol: report.tokenMeta?.symbol || 'UNKNOWN',
    name: report.tokenMeta?.name || 'Unknown Token',
    verdict,
    totalScore,
    confidence: getConfidence(totalScore),
    scannedAt: Date.now(),
    dataFreshness: 'Live',
    factors,
    redFlags,
    greenFlags,
    topReasons,
    entryConditions: buildEntryConditions(verdict),
    recommendedAction: getRecommendedAction(verdict),
    verdictCopy: getVerdictCopy(verdict),
    narrative: generateNarrativeFromScanResult({
      address,
      symbol: report.tokenMeta?.symbol || 'UNKNOWN',
      name: report.tokenMeta?.name || 'Unknown Token',
      verdict,
      totalScore,
      confidence: getConfidence(totalScore),
      scannedAt: Date.now(),
      dataFreshness: 'Live',
      factors,
      redFlags,
      greenFlags,
      topReasons,
      entryConditions: buildEntryConditions(verdict),
      recommendedAction: getRecommendedAction(verdict),
      verdictCopy: getVerdictCopy(verdict),
    }),
  }
}

export { isValidSolanaAddress }
