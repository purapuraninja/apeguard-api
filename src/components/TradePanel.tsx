'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Connection, Transaction, VersionedTransaction } from '@solana/web3.js'
import { useWallet } from '@/lib/wallet-provider'
import { useAppStore } from '@/lib/store'
import { getQuote, buildSwapTransaction, normalizeQuoteToPreview, parseJupiterError, SOLANA_MINTS, getSolscanUrl } from '@/lib/jupiter'
import { generateNarrativeFromCandidate } from '@/lib/narrative-engine'
import { RiskBadge, CandidateBadge, ScoreMeter, DataQualityBadge } from './ui'
import { shortenAddress } from '@/lib/mock-feed'
import { useI18n } from '@/i18n'
import { JupiterQuote, TradePreview, TradeDirection, TradeStatus, CandidateToken, TradeHistoryEntry, TokenNarrative } from '@/types'

interface TradePanelProps {
  token: CandidateToken
  onClose: () => void
  initialDirection?: TradeDirection
}

interface ValidationResult {
  valid: boolean
  reason?: string
}

export default function TradePanel({ token, onClose, initialDirection }: TradePanelProps) {
  const wallet = useWallet()
  const { t, lang } = useI18n()
  const {
    advancedMode, settings, addTradeHistory,
    openPosition, closePosition, partialClosePosition,
    getPositionByToken, tradePanelDirection,
  } = useAppStore()

  const existingPosition = getPositionByToken(token.address)
  const [direction, setDirection] = useState<TradeDirection>(initialDirection || tradePanelDirection || 'buy')
  const [amount, setAmount] = useState(() => {
    if (direction === 'sell' && existingPosition) {
      return existingPosition.remainingTokenAmount.toString()
    }
    return settings.defaultBuyAmount.toString()
  })
  const [slippage, setSlippage] = useState(settings.defaultSlippage || 3)
  const [customSlippage, setCustomSlippage] = useState('')
  const [quote, setQuote] = useState<JupiterQuote | null>(null)
  const [preview, setPreview] = useState<TradePreview | null>(null)
  const [tradeStatus, setTradeStatus] = useState<TradeStatus>('idle')
  const [txSignature, setTxSignature] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadingQuote, setLoadingQuote] = useState(false)
  const [checklist, setChecklist] = useState({
    understandRisk: false,
    reviewedScore: false,
    understandSlippage: false,
    understandFailure: false,
  })
  const [dynamicNarrative, setDynamicNarrative] = useState<TokenNarrative | null>(token.narrative || null)

  const tradeInProgress = useRef(false)
  const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC || 'https://api.mainnet-beta.solana.com'

  useEffect(() => {
    const narrative = generateNarrativeFromCandidate(
      token,
      undefined,
      quote ? true : undefined,
      preview?.priceImpact,
      undefined,
      undefined,
      undefined,
      lang
    )
    setDynamicNarrative(narrative)
  }, [token, quote, preview?.priceImpact, lang])

  const isExitMode = direction === 'sell' && !!existingPosition
  const isChecklistComplete = Object.values(checklist).every(Boolean)
  const effectiveSlippage = customSlippage ? parseInt(customSlippage) : slippage
  const isDryRun = settings.dryRunEnabled && !advancedMode
  const isBusy = ['preparing', 'awaiting-wallet', 'submitted', 'confirming'].includes(tradeStatus)

  const validateTrade = useCallback((): ValidationResult => {
    if (!wallet.connected) return { valid: false, reason: t('trade.walletNotConnected') }
    if (!quote) return { valid: false, reason: t('trade.noQuote') }

    const amountNum = parseFloat(amount)
    if (!amountNum || amountNum <= 0) return { valid: false, reason: t('trade.invalidAmount') }

    if (effectiveSlippage > settings.maxSlippage) {
      return { valid: false, reason: t('trade.slippageExceedsMax', { max: settings.maxSlippage }) }
    }

    if (tradeInProgress.current) {
      return { valid: false, reason: t('trade.tradeInProgress') }
    }

    if (direction === 'sell') {
      if (existingPosition) {
        const sellAmount = parseFloat(amount)
        if (sellAmount > existingPosition.remainingTokenAmount * 1.01) {
          return { valid: false, reason: t('trade.sellExceedsBalance', { amount: existingPosition.remainingTokenAmount.toFixed(4) }) }
        }
      }
      return { valid: true }
    }

    if (settings.maxBuyAmount > 0 && amountNum > settings.maxBuyAmount) {
      return { valid: false, reason: t('trade.amountExceedsMax', { max: settings.maxBuyAmount }) }
    }

    if (token.riskScore < settings.minRiskScoreForBuy) {
      return { valid: false, reason: t('trade.riskBelowMin', { score: token.riskScore, min: settings.minRiskScoreForBuy }) }
    }

    if (token.candidateScore.total < settings.minCandidateScoreForBuy) {
      return { valid: false, reason: t('trade.candidateBelowMin', { score: token.candidateScore.total, min: settings.minCandidateScoreForBuy }) }
    }

    if (token.liquidity < settings.minLiquidityForBuy) {
      return { valid: false, reason: t('trade.liquidityBelowMin', { liq: token.liquidity.toFixed(0), min: settings.minLiquidityForBuy }) }
    }

    if (preview && preview.priceImpact > settings.maxPriceImpact) {
      return { valid: false, reason: t('trade.priceImpactExceeds', { impact: preview.priceImpact.toFixed(2), max: settings.maxPriceImpact }) }
    }

    if (token.verdict === 'DANGER' && !advancedMode) {
      return { valid: false, reason: t('trade.dangerVerdict') }
    }

    if (token.dataQuality !== 'real' && !isDryRun) {
      return { valid: false, reason: t('trade.dataNotReal', { quality: token.dataQuality }) }
    }

    return { valid: true }
  }, [wallet.connected, quote, amount, direction, effectiveSlippage, token, preview, settings, advancedMode, isDryRun])

  const fetchQuote = useCallback(async () => {
    if (!amount || parseFloat(amount) <= 0) return

    setLoadingQuote(true)
    setError(null)

    try {
      const inputMint = direction === 'buy' ? SOLANA_MINTS.SOL : token.address
      const outputMint = direction === 'buy' ? token.address : SOLANA_MINTS.SOL
      const inputDecimals = direction === 'buy' ? 9 : (token.decimals || 6)
      const lamports = Math.floor(parseFloat(amount) * Math.pow(10, inputDecimals))

      const q = await getQuote({
        walletAddress: wallet.address || '',
        inputMint,
        outputMint,
        amount: lamports.toString(),
        slippageBps: effectiveSlippage * 100,
        mode: direction,
      })

      if (q) {
        setQuote(q)
        const p = normalizeQuoteToPreview(
          q,
          direction === 'buy' ? 'SOL' : token.symbol,
          direction === 'buy' ? token.symbol : 'SOL',
          effectiveSlippage * 100,
          token.decimals || 6
        )
        setPreview(p)
      } else {
        setError('No Jupiter route found for this token.')
      }
    } catch (err) {
      setError(parseJupiterError(err))
    } finally {
      setLoadingQuote(false)
    }
  }, [amount, direction, token.address, token.symbol, token.decimals, effectiveSlippage, wallet.address])

  useEffect(() => {
    const timer = setTimeout(fetchQuote, 500)
    return () => clearTimeout(timer)
  }, [fetchQuote])

  const recordTradeHistory = useCallback((
    status: 'success' | 'failed' | 'rejected',
    signature?: string,
    error?: string
  ) => {
    const entry: TradeHistoryEntry = {
      id: `trade-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
      tokenAddress: token.address,
      tokenSymbol: token.symbol,
      direction,
      inputAmount: amount,
      outputAmount: preview?.estimatedOutput || '0',
      estimatedOutput: preview?.estimatedOutput || '0',
      status,
      txSignature: signature,
      solscanUrl: signature ? getSolscanUrl(signature) : undefined,
      riskScore: token.riskScore,
      candidateScore: token.candidateScore.total,
    }
    addTradeHistory(entry)
  }, [token, direction, amount, preview, addTradeHistory])

  const handleTrade = async () => {
    const validation = validateTrade()
    if (!validation.valid) {
      setError(validation.reason || 'Validation failed')
      return
    }

    if (tradeInProgress.current) return
    tradeInProgress.current = true

    setTradeStatus('preparing')
    setError(null)

    try {
      if (isDryRun) {
        setTradeStatus('confirming')
        await new Promise(resolve => setTimeout(resolve, 1500))
        setTradeStatus('success')
        recordTradeHistory('success')
        tradeInProgress.current = false
        return
      }

      const txBase64 = await buildSwapTransaction(quote!, wallet.address || '')
      if (!txBase64) throw new Error('Failed to build transaction')

      setTradeStatus('awaiting-wallet')

      let transaction: Transaction | VersionedTransaction
      const txBuffer = Buffer.from(txBase64, 'base64')

      try {
        transaction = VersionedTransaction.deserialize(txBuffer)
      } catch {
        try {
          transaction = Transaction.from(txBuffer)
        } catch {
          throw new Error('Failed to deserialize transaction')
        }
      }

      setTradeStatus('submitted')
      const signature = await wallet.signAndSendTransaction(transaction)

      setTxSignature(signature)
      setTradeStatus('confirming')

      try {
        const conn = new Connection(RPC_URL, 'confirmed')
        const confirmation = await Promise.race([
          conn.confirmTransaction(signature, 'confirmed'),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Confirmation timeout')), 60000)),
        ])

        if (confirmation.value.err) {
          const failureReason = JSON.stringify(confirmation.value.err)
          setError(`Transaction failed on-chain: ${failureReason}`)
          setTradeStatus('failed')
          recordTradeHistory('failed', signature, failureReason)
          return
        }

        setTradeStatus('success')
        recordTradeHistory('success', signature)

        if (direction === 'buy') {
          const solAmount = parseFloat(amount)
          const tokenAmount = parseFloat(preview?.estimatedOutput || '0')
          const pricePerToken = tokenAmount > 0 ? solAmount / tokenAmount : 0

          openPosition({
            tokenAddress: token.address,
            tokenSymbol: token.symbol,
            tokenDecimals: token.decimals || 6,
            entryTx: signature,
            entrySolAmount: solAmount,
            entryTokenAmount: tokenAmount,
            entryPriceSolPerToken: pricePerToken,
            entryTime: Date.now(),
            riskScoreAtEntry: token.riskScore,
            candidateScoreAtEntry: token.candidateScore.total,
          })
        } else if (direction === 'sell' && existingPosition) {
          const tokenAmountSold = parseFloat(amount)
          const solReceived = parseFloat(preview?.estimatedOutput || '0')
          const isFullSell = tokenAmountSold >= existingPosition.remainingTokenAmount * 0.99

          if (isFullSell) {
            closePosition(existingPosition.id, signature, solReceived, tokenAmountSold)
          } else {
            partialClosePosition(existingPosition.id, signature, solReceived, tokenAmountSold)
          }
        }
      } catch (confirmErr: any) {
        const isTimeout = confirmErr?.message?.includes('timeout')
        setTradeStatus('submitted_unconfirmed')
        recordTradeHistory('failed', signature, isTimeout
          ? 'Transaction submitted but confirmation timed out. Check Solscan.'
          : 'Transaction submitted but confirmation failed. Check Solscan.'
        )
      }
    } catch (err: any) {
      const message = parseJupiterError(err)
      setError(message)
      const status = message.includes('rejected') ? 'rejected' : 'failed'
      setTradeStatus(status)
      recordTradeHistory(status, undefined, message)
    } finally {
      tradeInProgress.current = false
    }
  }

  const getStatusMessage = (): string => {
    if (isDryRun && tradeStatus !== 'idle') {
      return `[DRY RUN] ${getRealStatusMessage()}`
    }
    return getRealStatusMessage()
  }

  const getRealStatusMessage = (): string => {
    switch (tradeStatus) {
      case 'preparing': return t('trade.preparing')
      case 'awaiting-wallet': return t('trade.confirmWallet')
      case 'submitted': return t('trade.submitted')
      case 'confirming': return t('trade.confirming')
      case 'success': return t('trade.success')
      case 'failed': return t('trade.failed')
      case 'rejected': return t('trade.rejected')
      case 'submitted_unconfirmed': return t('trade.submittedUnconfirmed')
      default: return ''
    }
  }

  const validation = validateTrade()
  const canTrade = validation.valid && (isExitMode || isChecklistComplete)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-bg-surface border border-border rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent-cyan/10 flex items-center justify-center text-accent-cyan font-bold">
              {token.symbol?.charAt(0) || '?'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-text-primary">
                  {isExitMode ? t('trade.sell') : t('trade.buy')} {token.symbol}
                </h3>
                <DataQualityBadge quality={token.dataQuality} />
              </div>
              <p className="text-xs text-text-muted">{shortenAddress(token.address)}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-text-muted hover:text-text-primary transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-4 space-y-4">
          {isDryRun && (
            <div className="px-3 py-2 bg-watch/10 border border-watch/30 rounded text-xs text-watch font-mono">
              {t('trade.dryRunMode')}
            </div>
          )}

          {isExitMode && (
            <div className="px-3 py-2 bg-danger/10 border border-danger/30 rounded text-xs text-danger">
              {t('trade.exitMode', { amount: existingPosition.remainingTokenAmount.toFixed(2) })}
            </div>
          )}

          <div className="bg-bg-elevated rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <RiskBadge verdict={token.verdict} />
                {token.candidateType && <CandidateBadge type={token.candidateType} />}
              </div>
              <div className="flex items-center gap-2">
                <ScoreMeter score={token.riskScore} size={28} />
                <ScoreMeter score={token.candidateScore.total} size={28} />
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setDirection('buy')}
              className={`flex-1 py-2.5 text-sm font-mono rounded-lg border transition-colors ${
                direction === 'buy'
                  ? 'bg-safe/10 border-safe/30 text-safe'
                  : 'bg-bg-elevated border-border text-text-secondary hover:text-text-primary'
              }`}
            >
              {t('trade.buy')}
            </button>
            <button
              onClick={() => setDirection('sell')}
              className={`flex-1 py-2.5 text-sm font-mono rounded-lg border transition-colors ${
                direction === 'sell'
                  ? 'bg-danger/10 border-danger/30 text-danger'
                  : 'bg-bg-elevated border-border text-text-secondary hover:text-text-primary'
              }`}
            >
              {t('trade.sell')}
            </button>
          </div>

          <div>
            <label className="text-xs text-text-muted mb-1 block">
              {direction === 'buy' ? t('trade.solAmount') : t('trade.tokenAmount', { symbol: token.symbol })}
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.0"
              className="w-full px-3 py-2.5 text-sm font-mono bg-bg-elevated border border-border rounded-lg text-text-primary focus:border-accent-cyan/50 focus:outline-none"
            />
            {direction === 'buy' && (
              <div className="flex gap-2 mt-2">
                {['0.05', '0.1', '0.25', '0.5'].map(v => (
                  <button
                    key={v}
                    onClick={() => setAmount(v)}
                    className={`px-3 py-1 text-xs font-mono rounded border transition-colors ${
                      amount === v
                        ? 'bg-accent-cyan/10 border-accent-cyan/30 text-accent-cyan'
                        : 'bg-bg-elevated border-border text-text-secondary'
                    }`}
                  >
                    {v} SOL
                  </button>
                ))}
              </div>
            )}
            {direction === 'sell' && existingPosition && (
              <div className="flex gap-2 mt-2">
                {['25', '50', '75', '100'].map(pct => {
                  const tokenAmount = existingPosition.remainingTokenAmount * (parseInt(pct) / 100)
                  return (
                    <button
                      key={pct}
                      onClick={() => setAmount(tokenAmount.toString())}
                      className={`px-3 py-1 text-xs font-mono rounded border transition-colors ${
                        Math.abs(parseFloat(amount) - tokenAmount) < 0.01
                          ? 'bg-accent-cyan/10 border-accent-cyan/30 text-accent-cyan'
                          : 'bg-bg-elevated border-border text-text-secondary'
                      }`}
                    >
                      {pct}%
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div>
            <label className="text-xs text-text-muted mb-1 block">{t('trade.slippageTolerance')}</label>
            <div className="flex gap-2">
              {[1, 3, 5, 10].map(v => (
                <button
                  key={v}
                  onClick={() => { setSlippage(v); setCustomSlippage('') }}
                  className={`px-3 py-1.5 text-xs font-mono rounded border transition-colors ${
                    slippage === v && !customSlippage
                      ? 'bg-accent-cyan/10 border-accent-cyan/30 text-accent-cyan'
                      : 'bg-bg-elevated border-border text-text-secondary'
                  }`}
                >
                  {v}%
                </button>
              ))}
              <input
                type="number"
                value={customSlippage}
                onChange={(e) => setCustomSlippage(e.target.value)}
                placeholder={t('trade.custom')}
                className="w-20 px-2 py-1.5 text-xs font-mono bg-bg-elevated border border-border rounded text-text-primary"
              />
            </div>
            {effectiveSlippage > settings.maxSlippage && (
              <p className="text-xs text-danger mt-1">
                {t('trade.slippageExceedsMax', { max: settings.maxSlippage })}
              </p>
            )}
          </div>

          {preview && (
            <div className="bg-bg-elevated rounded-lg p-3">
              <div className="text-xs text-text-muted mb-2">{t('trade.quotePreview')}</div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-text-muted">{t('trade.estimatedOutput')}</span>
                  <span className="font-mono text-text-primary">{preview.estimatedOutput} {preview.outputToken}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-text-muted">{t('trade.minimumReceived')}</span>
                  <span className="font-mono text-text-primary">{preview.minimumReceived} {preview.outputToken}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-text-muted">{t('trade.priceImpact')}</span>
                  <span className={`font-mono ${preview.priceImpact > settings.maxPriceImpact ? 'text-danger' : preview.priceImpact > 2 ? 'text-risk' : 'text-safe'}`}>
                    {preview.priceImpact.toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-text-muted">{t('trade.route')}</span>
                  <span className="font-mono text-text-secondary">{preview.route}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-text-muted">{t('trade.slippage')}</span>
                  <span className="font-mono text-text-primary">{preview.slippage}%</span>
                </div>
              </div>
            </div>
          )}

          {dynamicNarrative && (
            <div className="bg-bg-elevated rounded-lg p-3">
              <div className="text-xs text-text-muted mb-2">{t('narrative.riskBasedSummary')}</div>
              <p className="text-xs text-text-secondary mb-2">{dynamicNarrative.potentialThesis}</p>
              <p className="text-xs text-text-muted italic">{dynamicNarrative.finalInterpretation}</p>
              {preview && preview.priceImpact > 0 && (
                <p className="text-xs text-risk mt-1">
                  Price Impact: {preview.priceImpact.toFixed(2)}%
                  {preview.priceImpact > 5 ? ' - High impact warning' : ''}
                </p>
              )}
            </div>
          )}

          {!isExitMode && (
            <div className="bg-bg-elevated rounded-lg p-3">
              <div className="text-xs text-text-muted mb-2">{t('trade.confirmation')}</div>
              <div className="space-y-2">
                {[
                  { key: 'understandRisk' as const, label: t('trade.understandRisk') },
                  { key: 'reviewedScore' as const, label: t('trade.reviewedScore') },
                  { key: 'understandSlippage' as const, label: t('trade.understandSlippage') },
                  { key: 'understandFailure' as const, label: t('trade.understandFailure') },
                ].map(item => (
                  <label key={item.key} className="flex items-start gap-2 text-xs text-text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checklist[item.key]}
                      onChange={(e) => setChecklist(prev => ({ ...prev, [item.key]: e.target.checked }))}
                      className="mt-0.5 rounded border-border bg-bg-elevated"
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>
          )}

          {!validation.valid && validation.reason && (
            <div className="px-3 py-2 bg-risk/10 border border-risk/30 rounded text-xs text-risk">
              {validation.reason}
            </div>
          )}

          {error && (
            <div className="px-3 py-2 bg-danger/10 border border-danger/30 rounded text-xs text-danger">
              {error}
            </div>
          )}

          {tradeStatus !== 'idle' && (
            <div className={`px-3 py-2 rounded text-xs ${
              tradeStatus === 'success' ? 'bg-safe/10 border border-safe/30 text-safe' :
              tradeStatus === 'failed' || tradeStatus === 'rejected' ? 'bg-danger/10 border border-danger/30 text-danger' :
              'bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan'
            }`}>
              <div className="flex items-center gap-2">
                {isBusy && (
                  <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                )}
                {getStatusMessage()}
              </div>
              {txSignature && (
                <a
                  href={getSolscanUrl(txSignature)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 block text-accent-cyan underline"
                >
                  {t('trade.viewOnSolscan')}
                </a>
              )}
            </div>
          )}

          <div className="flex gap-2">
            {!wallet.connected ? (
              <button
                onClick={wallet.connect}
                className="flex-1 py-2.5 text-sm font-mono bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan rounded-lg hover:bg-accent-cyan/20 transition-colors"
              >
                {t('trade.connectWallet')}
              </button>
            ) : tradeStatus === 'success' || tradeStatus === 'failed' || tradeStatus === 'rejected' || tradeStatus === 'submitted_unconfirmed' ? (
              <button
                onClick={onClose}
                className="flex-1 py-2.5 text-sm font-mono bg-bg-elevated border border-border text-text-secondary rounded-lg hover:text-text-primary transition-colors"
              >
                Close
              </button>
            ) : (
              <>
                <button
                  onClick={fetchQuote}
                  disabled={loadingQuote || isBusy}
                  className="px-4 py-2.5 text-sm font-mono bg-bg-elevated border border-border text-text-secondary rounded-lg hover:text-text-primary transition-colors disabled:opacity-50"
                >
                  {loadingQuote ? t('general.loading') : t('trade.refreshQuote')}
                </button>
                <button
                  onClick={handleTrade}
                  disabled={!canTrade || isBusy}
                  className={`flex-1 py-2.5 text-sm font-mono rounded-lg transition-colors disabled:opacity-50 ${
                    isDryRun
                      ? 'bg-watch/10 border border-watch/30 text-watch hover:bg-watch/20'
                      : direction === 'buy'
                      ? 'bg-safe/10 border border-safe/30 text-safe hover:bg-safe/20'
                      : 'bg-danger/10 border border-danger/30 text-danger hover:bg-danger/20'
                  }`}
                >
                  {isBusy
                    ? t('general.loading')
                    : isDryRun
                    ? `Dry Run ${direction === 'buy' ? t('trade.buy') : t('trade.sell')}`
                    : direction === 'buy'
                    ? `${t('trade.buy')} ${token.symbol}`
                    : `${t('trade.sell')} ${token.symbol}`
                  }
                </button>
              </>
            )}
          </div>

          <div className="text-xs text-text-muted text-center">
            {t('trade.notFinancialAdvice')}
          </div>
        </div>
      </div>
    </div>
  )
}
