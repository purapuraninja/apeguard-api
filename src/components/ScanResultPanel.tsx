'use client'

import { useAppStore } from '@/lib/store'
import { RiskBadge, CopyButton, StatusDot } from '@/components/ui'
import TokenNarrativeCard from '@/components/TokenNarrativeCard'
import { ScanResult, Verdict } from '@/types'
import { useI18n } from '@/i18n'

function ScoreMeter({ score, verdict }: { score: number; verdict: Verdict }) {
  const colors: Record<Verdict, string> = {
    CLEAN: '#22C55E',
    WATCH: '#F59E0B',
    RISKY: '#F97316',
    DANGER: '#EF4444',
    UNKNOWN: '#6B7280',
    DATA_INCOMPLETE: '#F59E0B',
  }
  const color = colors[verdict]
  const pct = Math.min(100, Math.max(0, score))
  const circumference = 2 * Math.PI * 45
  const offset = circumference - (pct / 100) * circumference

  return (
    <div className="relative w-32 h-32 mx-auto">
      <svg className="w-32 h-32 -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="45" stroke="#1F2937" strokeWidth="8" fill="none" />
        <circle
          cx="50" cy="50" r="45"
          stroke={color}
          strokeWidth="8"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-1000"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold font-mono" style={{ color }}>{score}</span>
        <span className="text-xs text-text-muted">/100</span>
      </div>
    </div>
  )
}

function FactorBar({ factor }: { factor: ScanResult['factors'][0] }) {
  const pct = (factor.score / factor.maxScore) * 100
  const statusColors = {
    safe: 'bg-safe',
    warning: 'bg-watch',
    danger: 'bg-risk',
    critical: 'bg-danger',
    unknown: 'bg-text-muted',
  }

  return (
    <div className="py-2.5 border-b border-border/30 last:border-0">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <StatusDot status={factor.status} />
          <span className="text-sm font-medium text-text-primary">{factor.name}</span>
        </div>
        <span className="text-xs font-mono text-text-secondary">{factor.score}/{factor.maxScore}</span>
      </div>
      <div className="w-full h-1.5 bg-bg rounded-full overflow-hidden mb-1.5">
        <div
          className={`h-full rounded-full transition-all duration-700 ${statusColors[factor.status]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-text-muted leading-relaxed">{factor.explanation}</p>
      {factor.detectedIssues.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {factor.detectedIssues.map((issue, i) => (
            <span key={i} className="px-1.5 py-0.5 text-[10px] bg-danger/10 text-danger rounded">
              {issue}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function EmptyState() {
  const { t } = useI18n()
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-16 h-16 rounded-full bg-bg-elevated border border-border flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
        </svg>
      </div>
      <h3 className="text-base font-semibold text-text-primary mb-1.5">{t('scan.noToken')}</h3>
      <p className="text-sm text-text-muted max-w-xs">
        {t('scan.emptyState')}
      </p>
      <a href="#feed" className="mt-4 px-4 py-2 text-xs font-medium bg-bg-elevated border border-border rounded-lg text-text-primary hover:border-accent-cyan/50 transition-colors">
        {t('hero.secondaryButton')}
      </a>
    </div>
  )
}

function LoadingState() {
  const { t } = useI18n()
  const steps = [
    t('scan.loadingContract'),
    t('scan.loadingLiquidity'),
    t('scan.loadingHolder'),
    t('scan.loadingBundle'),
    'Reviewing volume and candle momentum',
    t('scan.loadingVerdict'),
  ]

  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="relative w-16 h-16 mb-6">
        <div className="absolute inset-0 rounded-full border-2 border-accent-cyan/20" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-accent-cyan animate-spin" />
        <div className="absolute inset-2 rounded-full border-2 border-transparent border-t-accent-cyan/50 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }} />
      </div>
      <h3 className="text-base font-semibold text-text-primary mb-4">{t('scan.loadingTitle')}</h3>
      <div className="space-y-2 text-left max-w-xs w-full">
        {steps.map((step, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <div className={`w-1.5 h-1.5 rounded-full ${i < 3 ? 'bg-accent-cyan' : 'bg-border animate-pulse'}`} />
            <span className={i < 3 ? 'text-text-secondary' : 'text-text-muted'}>{step}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function ShareButtons({ result }: { result: ScanResult }) {
  const { t } = useI18n()
  const text = `ApeGuard Scan\n\nToken: $${result.symbol}\nScore: ${result.totalScore}/100\nVerdict: ${result.verdict}\n\nTop risks:\n${result.redFlags.slice(0, 3).map(f => `- ${f}`).join('\n')}\n\nLive token radar for Solana risk.`

  const shareX = () => {
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank')
  }

  const shareTelegram = () => {
    window.open(`https://t.me/share/url?text=${encodeURIComponent(text)}`, '_blank')
  }

  const copyResult = async () => {
    try { await navigator.clipboard.writeText(text) } catch {}
  }

  return (
    <div className="flex gap-2 mt-4">
      <button onClick={shareX} className="flex-1 px-3 py-2 text-xs font-medium bg-bg-elevated border border-border rounded-lg text-text-secondary hover:text-text-primary hover:border-border-subtle transition-colors">
        {t('result.shareToX')}
      </button>
      <button onClick={shareTelegram} className="flex-1 px-3 py-2 text-xs font-medium bg-bg-elevated border border-border rounded-lg text-text-secondary hover:text-text-primary hover:border-border-subtle transition-colors">
        {t('result.shareToTelegram')}
      </button>
      <button onClick={copyResult} className="flex-1 px-3 py-2 text-xs font-medium bg-bg-elevated border border-border rounded-lg text-text-secondary hover:text-text-primary hover:border-border-subtle transition-colors">
        {t('result.shareCopy')}
      </button>
    </div>
  )
}

function ResultView({ result }: { result: ScanResult }) {
  const { t } = useI18n()
  return (
    <div className="p-4 sm:p-5 space-y-5 max-h-[calc(100vh-200px)] overflow-y-auto">
      <div className="text-center pb-4 border-b border-border/50">
        <div className="flex items-center justify-center gap-2 mb-2">
          <span className="text-xl font-bold text-text-primary">${result.symbol}</span>
          <RiskBadge verdict={result.verdict} />
        </div>
        <p className="text-xs text-text-muted mb-1">{result.name}</p>
        <div className="flex items-center justify-center gap-1 text-xs text-text-muted font-mono">
          <span>{result.address.slice(0, 6)}...{result.address.slice(-6)}</span>
          <CopyButton text={result.address} />
        </div>

        <div className="mt-4">
          <ScoreMeter score={result.totalScore} verdict={result.verdict} />
          <p className="mt-2 text-xs text-text-muted">{t('result.confidence')} <span className="text-text-secondary font-medium">{result.confidence}</span></p>
        </div>

        <p className="mt-3 text-sm text-text-secondary leading-relaxed max-w-sm mx-auto">{result.verdictCopy}</p>
      </div>

      {result.narrative && (
        <div>
          <h4 className="text-sm font-semibold text-text-primary mb-2">{t('narrative.potentialThesis')}</h4>
          <TokenNarrativeCard narrative={result.narrative} />
        </div>
      )}

      <div>
        <h4 className="text-sm font-semibold text-text-primary mb-2">{t('result.whyThisVerdict')}</h4>
        <div className="space-y-1.5">
          {result.topReasons.length > 0 ? result.topReasons.map((r, i) => (
            <div key={i} className="flex items-start gap-2 text-xs text-text-secondary">
              <span className="text-danger mt-0.5">{'>'}</span>
              <span>{r}</span>
            </div>
          )) : (
            <p className="text-xs text-text-muted">{t('result.noRedFlags')}</p>
          )}
        </div>
      </div>

      <div>
        <h4 className="text-sm font-semibold text-text-primary mb-2">{t('result.riskBreakdown')}</h4>
        <div>
          {result.factors.map((f, i) => (
            <FactorBar key={i} factor={f} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <h4 className="text-sm font-semibold text-danger mb-2">{t('result.redFlags')}</h4>
          <div className="space-y-1">
            {result.redFlags.map((f, i) => (
              <div key={i} className="flex items-start gap-1.5 text-xs">
                <span className="text-danger mt-0.5">!</span>
                <span className="text-text-secondary">{f}</span>
              </div>
            ))}
            {result.redFlags.length === 0 && <p className="text-xs text-text-muted">{t('result.noRedFlags')}</p>}
          </div>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-safe mb-2">{t('result.greenFlags')}</h4>
          <div className="space-y-1">
            {result.greenFlags.map((f, i) => (
              <div key={i} className="flex items-start gap-1.5 text-xs">
                <span className="text-safe mt-0.5">+</span>
                <span className="text-text-secondary">{f}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div>
        <h4 className="text-sm font-semibold text-text-primary mb-2">{t('result.recommendedAction')}</h4>
        <p className="text-xs text-text-secondary leading-relaxed bg-bg-elevated rounded-lg p-3 border border-border">
          {result.recommendedAction}
        </p>
      </div>

      {result.entryConditions.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-text-primary mb-2">{t('result.entryConditions')}</h4>
          <div className="space-y-1">
            {result.entryConditions.map((c, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-text-muted">
                <span className="text-watch">{'>'}</span>
                <span>{c}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-text-muted pt-2 border-t border-border/50">
        <span>Scanned: {new Date(result.scannedAt).toLocaleTimeString()}</span>
        <span className="px-1.5 py-0.5 bg-safe/10 text-safe rounded text-[10px]">{result.dataFreshness}</span>
      </div>

      <ShareButtons result={result} />
    </div>
  )
}

export default function ScanResultPanel() {
  const { selectedAddress, scanResultsByAddress, scanningAddress } = useAppStore()
  const { t } = useI18n()

  const result = selectedAddress ? scanResultsByAddress[selectedAddress] : null
  const isLoading = scanningAddress !== null && scanningAddress === selectedAddress

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 lg:hidden" id="result-mobile">
      <div className="bg-bg-surface border border-border rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h2 className="text-sm font-semibold text-text-primary">{t('result.title')}</h2>
        </div>
        {isLoading ? <LoadingState /> : result ? <ResultView result={result} /> : <EmptyState />}
      </div>
    </section>
  )
}

export function DesktopScanPanel() {
  const { selectedAddress, scanResultsByAddress, scanningAddress } = useAppStore()
  const { t } = useI18n()

  const result = selectedAddress ? scanResultsByAddress[selectedAddress] : null
  const isLoading = scanningAddress !== null && scanningAddress === selectedAddress

  return (
    <div className="bg-bg-surface border border-border rounded-2xl overflow-hidden sticky top-20">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold text-text-primary">{t('result.title')}</h2>
        {result && <RiskBadge verdict={result.verdict} />}
      </div>
      {isLoading ? <LoadingState /> : result ? <ResultView result={result} /> : <EmptyState />}
    </div>
  )
}
