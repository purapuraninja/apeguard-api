'use client'

import { TokenNarrative, NarrativeTone, NarrativeConfidence } from '@/types'
import {
  getNarrativeToneLabel,
  getNarrativeToneColor,
  getConfidenceLabel,
  getConfidenceColor,
} from '@/lib/narrative-engine'
import { useI18n } from '@/i18n'

interface TokenNarrativeCardProps {
  narrative: TokenNarrative
  compact?: boolean
}

export default function TokenNarrativeCard({ narrative, compact = false }: TokenNarrativeCardProps) {
  const { t } = useI18n()
  if (compact) {
    return <CompactNarrative narrative={narrative} />
  }

  return (
    <div className="bg-bg-elevated rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-text-primary">{t('narrative.potentialThesis')}</span>
          <ToneBadge tone={narrative.tone} />
        </div>
        <ConfidenceBadge confidence={narrative.confidence} />
      </div>

      <p className="text-sm text-text-secondary">{narrative.potentialThesis}</p>

      {narrative.categoryLabels.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {narrative.categoryLabels.map((label, i) => (
            <span key={i} className="text-[10px] px-1.5 py-0.5 rounded border font-mono text-text-muted bg-text-muted/10 border-text-muted/30">
              {label}
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <h4 className="text-xs font-semibold text-safe mb-1">{t('narrative.whyInteresting')}</h4>
          <ul className="space-y-1">
            {narrative.mainStrengths.map((s, i) => (
              <li key={i} className="text-xs text-text-secondary flex items-start gap-1">
                <span className="text-safe mt-0.5">+</span>
                {s}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-danger mb-1">{t('narrative.whatCanGoWrong')}</h4>
          <ul className="space-y-1">
            {narrative.mainRisks.map((r, i) => (
              <li key={i} className="text-xs text-text-secondary flex items-start gap-1">
                <span className="text-danger mt-0.5">-</span>
                {r}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <h4 className="text-xs font-semibold text-accent-cyan mb-1">{t('narrative.entryTrigger')}</h4>
          <ul className="space-y-1">
            {narrative.entryTrigger.map((t, i) => (
              <li key={i} className="text-xs text-text-secondary">- {t}</li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-risk mb-1">{t('narrative.invalidation')}</h4>
          <ul className="space-y-1">
            {narrative.invalidation.map((inv, i) => (
              <li key={i} className="text-xs text-text-secondary">- {inv}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="pt-2 border-t border-border">
        <p className="text-xs text-text-muted italic">{narrative.finalInterpretation}</p>
        <p className="text-[10px] text-text-muted mt-1">
          {t('narrative.lastUpdated')}: {new Date(narrative.lastUpdatedAt).toLocaleTimeString()}
        </p>
      </div>
    </div>
  )
}

function CompactNarrative({ narrative }: { narrative: TokenNarrative }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <ToneBadge tone={narrative.tone} />
        <ConfidenceBadge confidence={narrative.confidence} />
      </div>
      <p className="text-xs text-text-secondary">{narrative.potentialThesis}</p>
      <p className="text-xs text-text-muted italic">{narrative.finalInterpretation}</p>
    </div>
  )
}

function ToneBadge({ tone }: { tone: NarrativeTone }) {
  const { lang } = useI18n()
  const label = getNarrativeToneLabel(tone, lang)
  const color = getNarrativeToneColor(tone)
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono ${color}`}>
      {label}
    </span>
  )
}

function ConfidenceBadge({ confidence }: { confidence: NarrativeConfidence }) {
  const { lang } = useI18n()
  const label = getConfidenceLabel(confidence, lang)
  const color = getConfidenceColor(confidence)
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono ${color}`}>
      {label}
    </span>
  )
}

export function NarrativeSummary({ narrative }: { narrative: TokenNarrative }) {
  const { lang } = useI18n()
  return (
    <div className="text-xs text-text-secondary">
      <span className={`inline-flex items-center gap-1 ${getNarrativeToneColor(narrative.tone).split(' ')[0]}`}>
        {getNarrativeToneLabel(narrative.tone, lang)}
      </span>
      <span className="mx-1">-</span>
      <span>{narrative.finalInterpretation}</span>
    </div>
  )
}
