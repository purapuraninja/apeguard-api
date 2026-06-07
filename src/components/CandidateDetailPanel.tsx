'use client'

import { useAppStore } from '@/lib/store'
import { RiskBadge, CandidateBadge, ScoreMeter, CopyButton } from './ui'
import TokenNarrativeCard from './TokenNarrativeCard'
import { formatNumber, shortenAddress } from '@/lib/mock-feed'
import { useI18n } from '@/i18n'

export default function CandidateDetailPanel() {
  const { selectedCandidateAddress, candidates, selectCandidate, scanCandidate, scanningAddress } = useAppStore()
  const { t } = useI18n()

  if (!selectedCandidateAddress) return null

  const candidate = candidates.find(c => c.address === selectedCandidateAddress)
  if (!candidate) return null

  const isScanning = scanningAddress === candidate.address

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-bg-surface border border-border rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent-cyan/10 flex items-center justify-center text-accent-cyan font-bold">
              {candidate.symbol?.charAt(0) || '?'}
            </div>
            <div>
              <h3 className="font-semibold text-text-primary">{candidate.symbol}</h3>
              <p className="text-xs text-text-muted">{candidate.name}</p>
            </div>
          </div>
          <button
            onClick={() => selectCandidate(null)}
            className="p-2 text-text-muted hover:text-text-primary transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Score Section */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-bg-elevated rounded-lg p-3 text-center">
              <div className="flex justify-center mb-2">
                <ScoreMeter score={candidate.candidateScore.total} size={56} />
              </div>
              <div className="text-lg font-mono font-bold">{candidate.candidateScore.total}</div>
              <div className="text-xs text-text-muted">Candidate Score</div>
            </div>
            <div className="bg-bg-elevated rounded-lg p-3 text-center">
              <div className="flex justify-center mb-2">
                <ScoreMeter score={candidate.riskScore} size={56} />
              </div>
              <div className="text-lg font-mono font-bold">{candidate.riskScore}</div>
              <div className="text-xs text-text-muted">Risk Score</div>
            </div>
            <div className="bg-bg-elevated rounded-lg p-3 flex flex-col items-center justify-center gap-2">
              <CandidateBadge type={candidate.candidateType} />
              <RiskBadge verdict={candidate.verdict} />
            </div>
          </div>

          {/* Contract */}
          <div className="bg-bg-elevated rounded-lg p-3">
            <div className="text-xs text-text-muted mb-1">{t('table.contract')}</div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-text-secondary">{shortenAddress(candidate.address)}</span>
              <CopyButton text={candidate.address} />
            </div>
          </div>

          {/* Why Listed */}
          <div className="bg-bg-elevated rounded-lg p-3">
            <div className="text-xs text-text-muted mb-2">{t('narrative.whyInteresting')}</div>
            {candidate.narrative ? (
              <TokenNarrativeCard narrative={candidate.narrative} />
            ) : (
              <>
                <p className="text-sm text-text-primary">{candidate.mainReason}</p>
                <p className="text-xs text-text-muted mt-2">
                  {t('candidate.footerDisclaimer')}
                </p>
              </>
            )}
          </div>

          {/* Score Breakdown */}
          <div className="bg-bg-elevated rounded-lg p-3">
            <div className="text-xs text-text-muted mb-2">{t('result.scorecard')}</div>
            <div className="space-y-2">
              <ScoreLine label="Risk Score" value={candidate.candidateScore.riskScore} weight="50%" />
              <ScoreLine label="Momentum" value={candidate.candidateScore.momentumScore} weight="20%" />
              <ScoreLine label="Liquidity" value={candidate.candidateScore.liquidityScore} weight="10%" />
              <ScoreLine label="Volume Quality" value={candidate.candidateScore.volumeQualityScore} weight="10%" />
              <ScoreLine label="Buy/Sell Pressure" value={candidate.candidateScore.buySellPressureScore} weight="5%" />
              <ScoreLine label="Freshness" value={candidate.candidateScore.freshnessScore} weight="5%" />
            </div>
          </div>

          {/* Green & Red Flags */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-bg-elevated rounded-lg p-3">
              <div className="text-xs text-safe mb-2">{t('result.greenFlags')}</div>
              {candidate.greenFlags.length > 0 ? (
                <ul className="space-y-1">
                  {candidate.greenFlags.map((flag, i) => (
                    <li key={i} className="text-xs text-text-secondary flex items-start gap-1">
                      <span className="text-safe mt-0.5">+</span>
                      {flag}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-text-muted">{t('result.noGreenFlags')}</p>
              )}
            </div>
            <div className="bg-bg-elevated rounded-lg p-3">
              <div className="text-xs text-danger mb-2">{t('result.redFlags')}</div>
              {candidate.redFlags.length > 0 ? (
                <ul className="space-y-1">
                  {candidate.redFlags.map((flag, i) => (
                    <li key={i} className="text-xs text-text-secondary flex items-start gap-1">
                      <span className="text-danger mt-0.5">-</span>
                      {flag}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-text-muted">{t('result.noRedFlags')}</p>
              )}
            </div>
          </div>

          {/* Entry & Invalidation */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-bg-elevated rounded-lg p-3">
              <div className="text-xs text-accent-cyan mb-2">{t('narrative.entryTrigger')}</div>
              <p className="text-xs text-text-secondary">{candidate.entryTrigger}</p>
            </div>
            <div className="bg-bg-elevated rounded-lg p-3">
              <div className="text-xs text-risk mb-2">{t('narrative.invalidation')}</div>
              <p className="text-xs text-text-secondary">{candidate.invalidation}</p>
            </div>
          </div>

          {/* Market Data */}
          <div className="bg-bg-elevated rounded-lg p-3">
            <div className="text-xs text-text-muted mb-2">{t('result.dexscreenerData')}</div>
            <div className="grid grid-cols-4 gap-3 text-center">
              <div>
                <div className="text-sm font-mono font-semibold">{formatNumber(candidate.marketCap)}</div>
                <div className="text-xs text-text-muted">{t('table.marketCap')}</div>
              </div>
              <div>
                <div className="text-sm font-mono font-semibold">{formatNumber(candidate.liquidity)}</div>
                <div className="text-xs text-text-muted">{t('table.liquidity')}</div>
              </div>
              <div>
                <div className="text-sm font-mono font-semibold">{formatNumber(candidate.volume5m)}</div>
                <div className="text-xs text-text-muted">{t('table.volume5m')}</div>
              </div>
              <div>
                <div className={`text-sm font-mono font-semibold ${candidate.priceChange >= 0 ? 'text-safe' : 'text-danger'}`}>
                  {candidate.priceChange >= 0 ? '+' : ''}{candidate.priceChange.toFixed(1)}%
                </div>
                <div className="text-xs text-text-muted">{t('table.priceChange')}</div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => scanCandidate(candidate.address)}
              disabled={isScanning}
              className="flex-1 px-4 py-2.5 text-sm font-mono bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan rounded-lg hover:bg-accent-cyan/20 transition-colors disabled:opacity-50"
            >
              {isScanning ? t('scan.scanning') : t('scan.fullScan')}
            </button>
            <button
              onClick={() => selectCandidate(null)}
              className="px-4 py-2.5 text-sm font-mono bg-bg-elevated border border-border text-text-secondary rounded-lg hover:text-text-primary transition-colors"
            >
              {t('general.close')}
            </button>
          </div>

          {/* Disclaimer */}
          <div className="text-xs text-text-muted text-center pt-2 border-t border-border">
            {t('candidate.footerDisclaimer')}
          </div>
        </div>
      </div>
    </div>
  )
}

function ScoreLine({ label, value, weight }: { label: string; value: number; weight: string }) {
  const color = value >= 70 ? 'bg-safe' : value >= 50 ? 'bg-watch' : value >= 30 ? 'bg-risk' : 'bg-danger'
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-text-muted w-28">{label}</span>
      <div className="flex-1 h-1.5 bg-bg rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full`} style={{ width: `${value}%` }} />
      </div>
      <span className="text-xs font-mono text-text-secondary w-8 text-right">{value}</span>
      <span className="text-xs text-text-muted w-8">{weight}</span>
    </div>
  )
}
