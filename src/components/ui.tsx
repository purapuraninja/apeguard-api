'use client'

import { Verdict, CandidateType, DataQuality, TradeReadiness, WhaleBias, DataCompleteness } from '@/types'

const verdictConfig: Record<Verdict, { label: string; color: string; bg: string }> = {
  CLEAN: { label: 'CLEAN', color: 'text-safe', bg: 'bg-safe/10 border-safe/30' },
  WATCH: { label: 'WATCH', color: 'text-watch', bg: 'bg-watch/10 border-watch/30' },
  RISKY: { label: 'RISKY', color: 'text-risk', bg: 'bg-risk/10 border-risk/30' },
  DANGER: { label: 'DANGER', color: 'text-danger', bg: 'bg-danger/10 border-danger/30' },
  UNKNOWN: { label: 'UNKNOWN', color: 'text-text-muted', bg: 'bg-text-muted/10 border-text-muted/30' },
  DATA_INCOMPLETE: { label: 'DATA INCOMPLETE', color: 'text-watch', bg: 'bg-watch/10 border-watch/30' },
}

const candidateConfig: Record<CandidateType, { label: string; color: string; bg: string }> = {
  strong: { label: 'Strong Candidate', color: 'text-safe', bg: 'bg-safe/10 border-safe/30' },
  watch: { label: 'Watch Candidate', color: 'text-accent-cyan', bg: 'bg-accent-cyan/10 border-accent-cyan/30' },
  speculative: { label: 'Speculative', color: 'text-risk', bg: 'bg-risk/10 border-risk/30' },
}

const dataQualityConfig: Record<DataQuality, { label: string; color: string }> = {
  real: { label: 'Live', color: 'text-safe bg-safe/10 border-safe/30' },
  degraded: { label: 'Partial', color: 'text-watch bg-watch/10 border-watch/30' },
  mock: { label: 'Sim', color: 'text-risk bg-risk/10 border-risk/30' },
}

export function RiskBadge({ verdict }: { verdict: Verdict }) {
  const cfg = verdictConfig[verdict]
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-mono font-semibold rounded border ${cfg.color} ${cfg.bg}`}>
      {cfg.label}
    </span>
  )
}

export function CandidateBadge({ type }: { type: CandidateType }) {
  const cfg = candidateConfig[type]
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-mono font-semibold rounded border ${cfg.color} ${cfg.bg}`}>
      {cfg.label}
    </span>
  )
}

export function ScoreMeter({ score, size = 48 }: { score: number; size?: number }) {
  const radius = (size - 6) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (score / 100) * circumference
  const color = score >= 80 ? '#22C55E' : score >= 60 ? '#F59E0B' : score >= 40 ? '#F97316' : '#EF4444'

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#1F2937"
        strokeWidth={4}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={4}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
      />
    </svg>
  )
}

export function StatusDot({ status }: { status: 'safe' | 'warning' | 'danger' | 'critical' | 'unknown' }) {
  const colors = {
    safe: 'bg-safe',
    warning: 'bg-watch',
    danger: 'bg-risk',
    critical: 'bg-danger',
    unknown: 'bg-text-muted',
  }
  return <span className={`inline-block w-2 h-2 rounded-full ${colors[status]}`} />
}

export function CopyButton({ text }: { text: string }) {
  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = text
        textarea.style.position = 'fixed'
        textarea.style.left = '-9999px'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
    } catch (err) {
      console.error('Copy failed:', err)
    }
  }
  return (
    <button
      onClick={handleCopy}
      className="ml-1 text-text-muted hover:text-accent-cyan transition-colors"
      title="Copy address"
    >
      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <rect x="9" y="9" width="13" height="13" rx="2" />
        <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
      </svg>
    </button>
  )
}

export function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 py-3 px-4 animate-pulse">
      <div className="w-8 h-8 bg-bg-elevated rounded-full" />
      <div className="flex-1 space-y-2">
        <div className="h-3 bg-bg-elevated rounded w-20" />
        <div className="h-2 bg-bg-elevated rounded w-32" />
      </div>
      <div className="h-3 bg-bg-elevated rounded w-16" />
      <div className="h-3 bg-bg-elevated rounded w-12" />
      <div className="h-6 bg-bg-elevated rounded w-16" />
    </div>
  )
}

export function DataQualityBadge({ quality }: { quality: DataQuality }) {
  const cfg = dataQualityConfig[quality] || dataQualityConfig.mock
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono rounded border ${cfg.color}`}>
      {cfg.label}
    </span>
  )
}

const tradeReadinessConfig: Record<TradeReadiness, { label: string; color: string; bg: string }> = {
  READY_TO_REVIEW: { label: 'Ready', color: 'text-safe', bg: 'bg-safe/10 border-safe/30' },
  NEEDS_REVIEW: { label: 'Needs Review', color: 'text-watch', bg: 'bg-watch/10 border-watch/30' },
  NO_ROUTE: { label: 'No Route', color: 'text-risk', bg: 'bg-risk/10 border-risk/30' },
  RISK_BLOCKED: { label: 'Risk Blocked', color: 'text-danger', bg: 'bg-danger/10 border-danger/30' },
}

export function TradeReadinessBadge({ readiness }: { readiness: TradeReadiness }) {
  const cfg = tradeReadinessConfig[readiness]
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-mono font-semibold rounded border ${cfg.color} ${cfg.bg}`}>
      {cfg.label}
    </span>
  )
}

const whaleBiasConfig: Record<WhaleBias, { label: string; color: string; bg: string }> = {
  STRONG_ACCUMULATION: { label: 'Strong Accum', color: 'text-safe', bg: 'bg-safe/10 border-safe/30' },
  ACCUMULATION: { label: 'Accumulation', color: 'text-safe', bg: 'bg-safe/10 border-safe/30' },
  NEUTRAL: { label: 'Neutral', color: 'text-text-muted', bg: 'bg-text-muted/10 border-text-muted/30' },
  MIXED: { label: 'Mixed', color: 'text-watch', bg: 'bg-watch/10 border-watch/30' },
  DISTRIBUTION: { label: 'Distribution', color: 'text-risk', bg: 'bg-risk/10 border-risk/30' },
  DANGEROUS: { label: 'Dangerous', color: 'text-danger', bg: 'bg-danger/10 border-danger/30' },
  UNKNOWN: { label: 'Unknown', color: 'text-text-muted', bg: 'bg-text-muted/10 border-text-muted/30' },
}

export function WhaleBiasBadge({ bias }: { bias: WhaleBias }) {
  const cfg = whaleBiasConfig[bias]
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-mono font-semibold rounded border ${cfg.color} ${cfg.bg}`}>
      {cfg.label}
    </span>
  )
}

const dataCompletenessConfig: Record<DataCompleteness, { label: string; color: string; bg: string }> = {
  complete: { label: 'Complete', color: 'text-safe', bg: 'bg-safe/10 border-safe/30' },
  partial: { label: 'Partial', color: 'text-watch', bg: 'bg-watch/10 border-watch/30' },
  incomplete: { label: 'Incomplete', color: 'text-danger', bg: 'bg-danger/10 border-danger/30' },
}

export function DataCompletenessBadge({ completeness }: { completeness: DataCompleteness }) {
  const cfg = dataCompletenessConfig[completeness]
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-mono font-semibold rounded border ${cfg.color} ${cfg.bg}`}>
      {cfg.label}
    </span>
  )
}
