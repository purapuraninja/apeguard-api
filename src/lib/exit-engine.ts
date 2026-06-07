import { Position, ExitSignal, ExitSignalType, AppSettings } from '@/types'

export function evaluateExitSignals(
  position: Position,
  currentPriceSolPerToken: number,
  settings: AppSettings
): ExitSignal[] {
  const signals: ExitSignal[] = []

  if (!settings.exitLogicEnabled) {
    return [{ type: 'none', triggered: false, message: 'Exit logic disabled', suggestedAction: 'none' }]
  }

  const entryPrice = position.entryPriceSolPerToken
  if (entryPrice <= 0) return signals

  const pnlPercent = ((currentPriceSolPerToken - entryPrice) / entryPrice) * 100
  const highestPrice = position.highestPriceSolPerToken || entryPrice
  const drawdownFromHigh = highestPrice > 0 ? ((highestPrice - currentPriceSolPerToken) / highestPrice) * 100 : 0
  const holdTimeMinutes = (Date.now() - position.entryTime) / (1000 * 60)

  const tpSignal = evaluateTakeProfit(pnlPercent, settings.takeProfitPct)
  if (tpSignal) signals.push(tpSignal)

  const slSignal = evaluateStopLoss(pnlPercent, settings.stopLossPct)
  if (slSignal) signals.push(slSignal)

  const tsSignal = evaluateTrailingStop(pnlPercent, drawdownFromHigh, settings.trailingStopPct, highestPrice)
  if (tsSignal) signals.push(tsSignal)

  const mhSignal = evaluateMaxHold(holdTimeMinutes, settings.maxHoldMinutes)
  if (mhSignal) signals.push(mhSignal)

  if (signals.length === 0) {
    signals.push({
      type: 'none',
      triggered: false,
      message: 'No exit signal',
      suggestedAction: 'Hold position',
    })
  }

  return signals
}

function evaluateTakeProfit(pnlPercent: number, takeProfitPct: number): ExitSignal | null {
  if (pnlPercent >= takeProfitPct) {
    return {
      type: 'take_profit',
      triggered: true,
      message: `Take profit target reached: +${pnlPercent.toFixed(1)}% (target: +${takeProfitPct}%)`,
      suggestedAction: 'Consider selling to lock in profits',
      threshold: takeProfitPct,
      currentValue: pnlPercent,
    }
  }
  return null
}

function evaluateStopLoss(pnlPercent: number, stopLossPct: number): ExitSignal | null {
  if (pnlPercent <= -stopLossPct) {
    return {
      type: 'stop_loss',
      triggered: true,
      message: `Stop loss triggered: ${pnlPercent.toFixed(1)}% (limit: -${stopLossPct}%)`,
      suggestedAction: 'Consider selling to limit further losses',
      threshold: -stopLossPct,
      currentValue: pnlPercent,
    }
  }
  return null
}

function evaluateTrailingStop(
  pnlPercent: number,
  drawdownFromHigh: number,
  trailingStopPct: number,
  highestPrice: number
): ExitSignal | null {
  if (pnlPercent > 10 && drawdownFromHigh >= trailingStopPct) {
    return {
      type: 'trailing_stop',
      triggered: true,
      message: `Trailing stop triggered: -${drawdownFromHigh.toFixed(1)}% from high (limit: -${trailingStopPct}%)`,
      suggestedAction: 'Price dropped from peak, consider selling',
      threshold: trailingStopPct,
      currentValue: drawdownFromHigh,
    }
  }
  return null
}

function evaluateMaxHold(holdTimeMinutes: number, maxHoldMinutes: number): ExitSignal | null {
  if (holdTimeMinutes >= maxHoldMinutes) {
    const hours = (holdTimeMinutes / 60).toFixed(1)
    return {
      type: 'max_hold',
      triggered: true,
      message: `Max hold time reached: ${hours}h (limit: ${maxHoldMinutes / 60}h)`,
      suggestedAction: 'Position held too long, consider reviewing',
      threshold: maxHoldMinutes,
      currentValue: holdTimeMinutes,
    }
  }
  return null
}

export function getExitSignalColor(type: ExitSignalType): string {
  switch (type) {
    case 'take_profit': return 'text-safe bg-safe/10 border-safe/30'
    case 'stop_loss': return 'text-danger bg-danger/10 border-danger/30'
    case 'trailing_stop': return 'text-risk bg-risk/10 border-risk/30'
    case 'max_hold': return 'text-watch bg-watch/10 border-watch/30'
    case 'momentum_fade': return 'text-risk bg-risk/10 border-risk/30'
    case 'none': return 'text-text-muted bg-text-muted/10 border-text-muted/30'
  }
}

export function getExitSignalLabel(type: ExitSignalType): string {
  switch (type) {
    case 'take_profit': return 'Take Profit'
    case 'stop_loss': return 'Stop Loss'
    case 'trailing_stop': return 'Trailing Stop'
    case 'max_hold': return 'Max Hold'
    case 'momentum_fade': return 'Momentum Fade'
    case 'none': return 'No Signal'
  }
}

export function getExitConfigDescription(settings: AppSettings): string[] {
  return [
    `Take Profit: +${settings.takeProfitPct}%`,
    `Stop Loss: -${settings.stopLossPct}%`,
    `Trailing Stop: -${settings.trailingStopPct}% from high`,
    `Max Hold: ${settings.maxHoldMinutes / 60}h`,
    `Partial Sell: ${settings.partialSellPct}%`,
  ]
}
