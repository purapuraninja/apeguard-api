import {
  TokenNarrative,
  NarrativeTone,
  NarrativeConfidence,
  FeedToken,
  ScanResult,
  CandidateToken,
  FeedCategory,
  DataQuality,
  WhaleSignal,
} from '@/types'

type Language = 'id' | 'en'

interface NarrativeInput {
  tokenAddress: string
  symbol?: string
  categories: FeedCategory[]
  dataQuality: DataQuality
  riskScore?: number
  candidateScore?: number
  buyScore?: number
  whaleScore?: number
  whaleSignal?: WhaleSignal
  momentumScore?: number
  trendingScore?: number
  liquidity?: number
  marketCap?: number
  volume5m?: number
  buySellRatio?: number
  priceChange?: number
  verdict?: string
  mintAuthority?: boolean
  freezeAuthority?: boolean
  bundleRiskCritical?: boolean
  topHolderPct?: number
  jupiterRoute?: boolean
  priceImpact?: number
  suggestedMaxBuySize?: number
  boosted?: boolean
  dexPaid?: boolean
  redFlags?: string[]
  greenFlags?: string[]
  scanResult?: ScanResult
  lang?: Language
}

const BANNED_PHRASES = [
  'guaranteed profit',
  'safe buy',
  'must buy',
  'buy now',
  '100x',
  'sure win',
  'cannot lose',
  'risk-free',
  'all in',
  'guaranteed',
  'safe entry',
  'guaranteed early gem',
  'pasti cuan',
  'pasti naik',
  'aman 100%',
  'tanpa risiko',
]

function sanitizeNarrative(text: string): string {
  let cleaned = text
  for (const phrase of BANNED_PHRASES) {
    const regex = new RegExp(phrase, 'gi')
    cleaned = cleaned.replace(regex, '')
  }
  return cleaned.trim()
}

function l(id: string, en: string, lang: Language): string {
  return lang === 'id' ? id : en
}

function determineTone(input: NarrativeInput): NarrativeTone {
  if (input.verdict === 'DANGER') return 'avoid'
  if (input.mintAuthority || input.freezeAuthority) return 'avoid'
  if (input.bundleRiskCritical) return 'avoid'

  if (input.riskScore !== undefined && input.riskScore < 50) return 'avoid'

  if (input.whaleSignal === 'selling' && (input.whaleScore || 0) < 30) return 'high_risk'

  const buyScore = input.buyScore || 0
  const riskScore = input.riskScore || 0

  if (buyScore >= 85 && riskScore >= 75) return 'bullish_watch'
  if (buyScore >= 70 && riskScore >= 65) return 'neutral_watch'
  if (buyScore >= 60) return 'neutral_watch'

  if (input.momentumScore && input.momentumScore >= 70 && riskScore < 60) return 'high_risk'

  if (input.verdict === 'RISKY') return 'high_risk'

  return 'neutral_watch'
}

function determineConfidence(input: NarrativeInput): NarrativeConfidence {
  if (input.dataQuality === 'mock') return 'low'
  if (input.dataQuality === 'degraded') return 'low'

  if (!input.scanResult) return 'low'

  let score = 0
  if (input.riskScore !== undefined && input.riskScore >= 70) score += 2
  if (input.liquidity !== undefined && input.liquidity >= 10000) score += 2
  if (input.jupiterRoute) score += 1
  if (input.dataQuality === 'real') score += 2
  if (input.volume5m !== undefined && input.volume5m >= 5000) score += 1
  if (input.whaleScore !== undefined) score += 1

  if (score >= 7) return 'high'
  if (score >= 4) return 'medium'
  return 'low'
}

function generateCategoryLabels(input: NarrativeInput): string[] {
  const lang = input.lang || 'en'
  const labels: string[] = []
  for (const cat of input.categories) {
    switch (cat) {
      case 'new_mint': labels.push('New Mint'); break
      case 'new_migrated': labels.push(l('New Migrated', 'New Migrated', lang)); break
      case 'top_performer': labels.push(l('Top Performer', 'Top Performer', lang)); break
      case 'trending': labels.push(l('Trending', 'Trending', lang)); break
      case 'trade_candidate': labels.push(l('Trade Candidate', 'Trade Candidate', lang)); break
      case 'buy_recommendation': labels.push(l('Buy Recommendation', 'Buy Recommendation', lang)); break
    }
  }
  return labels
}

function generateThesis(input: NarrativeInput, tone: NarrativeTone): string {
  const symbol = input.symbol || 'TOKEN'
  const lang = input.lang || 'en'

  if (tone === 'avoid') {
    if (input.verdict === 'DANGER') {
      return l(
        `$${symbol} memiliki sinyal risiko kritis. Tidak direkomendasikan sampai struktur risiko membaik secara signifikan.`,
        `$${symbol} has critical risk signals detected. Not recommended until risk structure improves significantly.`,
        lang
      )
    }
    if (input.mintAuthority) {
      return l(
        `$${symbol} memiliki mint authority aktif, yang merupakan risiko contract kritis. Hindari sampai mint authority dicabut.`,
        `$${symbol} has active mint authority, which is a critical contract risk. Avoid until mint authority is revoked.`,
        lang
      )
    }
    if (input.bundleRiskCritical) {
      return l(
        `$${symbol} memiliki risiko bundle/sniper kritis. Aktivitas wallet terkoordinasi membuat setup ini tidak reliable.`,
        `$${symbol} has critical bundle/sniper risk detected. Coordinated wallet activity makes this setup unreliable.`,
        lang
      )
    }
    return l(
      `$${symbol} memiliki sinyal risiko yang meningkat sehingga tidak layak dipertimbangkan saat ini.`,
      `$${symbol} has elevated risk signals that make it unsuitable for consideration at this time.`,
      lang
    )
  }

  if (tone === 'high_risk') {
    if (input.categories.includes('top_performer')) {
      return l(
        `$${symbol} adalah top performer dengan momentum kuat, tapi pergerakan mungkin sudah overheated. Kualitas entry tergantung apakah volume organik dan liquidity bisa mendukung pergerakan.`,
        `$${symbol} is a top performer with strong momentum, but the move may be overheated. Entry quality depends on whether volume is organic and liquidity can support the move.`,
        lang
      )
    }
    return l(
      `$${symbol} menunjukkan beberapa sinyal positif, tapi risiko tetap tinggi. Hanya cocok dengan risk management ketat dan konfirmasi jelas.`,
      `$${symbol} shows some positive signals, but risk remains elevated. Only suitable with strict risk management and clear confirmation.`,
      lang
    )
  }

  if (input.categories.includes('buy_recommendation') && (input.buyScore || 0) >= 80) {
    return l(
      `$${symbol} saat ini adalah Buy Candidate karena memiliki skor gabungan kuat, liquidity cukup, momentum positif, dan tidak ada critical red flag.`,
      `$${symbol} is currently a Buy Candidate because it has a strong combined score, acceptable liquidity, positive momentum, and no critical red flags.`,
      lang
    )
  }

  if (input.categories.includes('trade_candidate')) {
    return l(
      `$${symbol} lolos filter kandidat saat ini karena risk score, liquidity, dan momentum sudah memenuhi syarat. Masih perlu konfirmasi sebelum entry agresif.`,
      `$${symbol} passed the current candidate filters because risk score, liquidity, and momentum are acceptable. It still needs confirmation before aggressive entry.`,
      lang
    )
  }

  if (input.categories.includes('new_migrated')) {
    return l(
      `$${symbol} baru saja migrated dan sekarang memiliki liquidity aktif. Menjadi lebih menarik jika volume tetap organik, liquidity terjaga, dan risiko top holder tetap terkendali.`,
      `$${symbol} recently migrated and now has active liquidity. It becomes more interesting if volume stays organic, liquidity holds, and top-holder risk remains controlled.`,
      lang
    )
  }

  if (input.categories.includes('trending')) {
    if (input.boosted || input.dexPaid) {
      return l(
        `$${symbol} mendapat perhatian dengan sinyal marketing aktif. Status trending saja tidak berarti aman. Setup membaik hanya jika risk score, liquidity, dan distribusi holder mengonfirmasi pergerakan.`,
        `$${symbol} is gaining attention with marketing signals active. Trending status alone does not mean it is safe. The setup improves only if risk score, liquidity, and holder distribution confirm the move.`,
        lang
      )
    }
    return l(
      `$${symbol} mendapat perhatian market. Setup membaik hanya jika risk score, liquidity, dan distribusi holder mengonfirmasi pergerakan.`,
      `$${symbol} is gaining market attention. The setup improves only if risk score, liquidity, and holder distribution confirm the move.`,
      lang
    )
  }

  if (input.categories.includes('new_mint')) {
    return l(
      `$${symbol} adalah peluncuran baru dengan riwayat sangat terbatas. Mungkin masih awal, tapi confidence rendah sampai liquidity, pertumbuhan holder, dan kualitas volume membaik.`,
      `$${symbol} is a fresh launch with very limited history. It may be early, but confidence is low until liquidity, holder growth, and volume quality improve.`,
      lang
    )
  }

  return l(
    `$${symbol} sedang dipantau. Analisis lebih lanjut diperlukan untuk menentukan kualitas setup.`,
    `$${symbol} is being monitored. Further analysis needed to determine setup quality.`,
    lang
  )
}

function generateStrengths(input: NarrativeInput): string[] {
  const lang = input.lang || 'en'
  const strengths: string[] = []

  if (input.riskScore !== undefined && input.riskScore >= 70) {
    strengths.push(l(
      `Risk Score (${input.riskScore}) di atas batas minimum.`,
      `Risk Score (${input.riskScore}) is above the minimum threshold.`,
      lang
    ))
  }
  if (input.liquidity !== undefined && input.liquidity >= 10000) {
    strengths.push(l(
      `Liquidity ($${formatNum(input.liquidity)}) cukup untuk market cap saat ini.`,
      `Liquidity ($${formatNum(input.liquidity)}) is acceptable for current market cap.`,
      lang
    ))
  }
  if (input.volume5m !== undefined && input.volume5m >= 5000) {
    strengths.push(l(
      `Volume aktif dan menunjukkan minat market.`,
      `Volume is active and shows market interest.`,
      lang
    ))
  }
  if (input.jupiterRoute) {
    strengths.push(l(
      'Jupiter route tersedia untuk eksekusi trade.',
      'Jupiter route is available for trade execution.',
      lang
    ))
  }
  if (input.buySellRatio !== undefined && input.buySellRatio > 1.2) {
    strengths.push(l(
      `Tekanan beli lebih kuat dari tekanan jual (${input.buySellRatio.toFixed(1)}x).`,
      `Buy pressure is stronger than sell pressure (${input.buySellRatio.toFixed(1)}x).`,
      lang
    ))
  }
  if (input.whaleSignal === 'accumulation' && (input.whaleScore || 0) >= 60) {
    strengths.push(l(
      'Whale flow condong ke arah akumulasi.',
      'Whale flow is leaning toward accumulation.',
      lang
    ))
  }
  if (input.greenFlags && input.greenFlags.length > 0) {
    strengths.push(l(
      `Green flags: ${input.greenFlags.slice(0, 2).join(', ')}.`,
      `Green flags: ${input.greenFlags.slice(0, 2).join(', ')}.`,
      lang
    ))
  }
  if (!input.mintAuthority && !input.freezeAuthority) {
    strengths.push(l(
      'Contract safety: mint dan freeze authority sudah dicabut.',
      'Contract safety: mint and freeze authority are revoked.',
      lang
    ))
  }
  if (input.momentumScore !== undefined && input.momentumScore >= 70) {
    strengths.push(l(
      'Momentum score kuat.',
      'Momentum score is strong.',
      lang
    ))
  }
  if (input.categories.includes('new_migrated') && input.liquidity !== undefined && input.liquidity > 5000) {
    strengths.push(l(
      'Migration baru dengan liquidity aktif.',
      'Fresh migration with active liquidity.',
      lang
    ))
  }

  if (strengths.length === 0) {
    strengths.push(l(
      'Sinyal positif terbatas terdeteksi.',
      'Limited positive signals detected.',
      lang
    ))
  }

  return strengths.slice(0, 5)
}

function generateRisks(input: NarrativeInput): string[] {
  const lang = input.lang || 'en'
  const risks: string[] = []

  if (input.dataQuality !== 'real') {
    risks.push(l(
      `Kualitas market data ${input.dataQuality}. Data mungkin tidak reliable.`,
      `Market data quality is ${input.dataQuality}. Data may not be reliable.`,
      lang
    ))
  }
  if (input.liquidity !== undefined && input.liquidity < 5000) {
    risks.push(l(
      `Liquidity sangat rendah ($${formatNum(input.liquidity)}). Slippage tinggi dan risiko rug.`,
      `Liquidity is critically low ($${formatNum(input.liquidity)}). High slippage and rug risk.`,
      lang
    ))
  } else if (input.liquidity !== undefined && input.liquidity < 10000) {
    risks.push(l(
      `Liquidity tipis ($${formatNum(input.liquidity)}). Mungkin tidak mendukung entry besar.`,
      `Liquidity is thin ($${formatNum(input.liquidity)}). May not support large entries.`,
      lang
    ))
  }
  if (input.mintAuthority) {
    risks.push(l(
      'Mint authority aktif. Supply token bisa diubah.',
      'Mint authority is active. Token supply can be changed.',
      lang
    ))
  }
  if (input.freezeAuthority) {
    risks.push(l(
      'Freeze authority aktif. Akun token bisa dibekukan.',
      'Freeze authority is active. Token accounts can be frozen.',
      lang
    ))
  }
  if (input.bundleRiskCritical) {
    risks.push(l(
      'Risiko bundle/sniper kritis terdeteksi. Aktivitas wallet terkoordinasi.',
      'Critical bundle/sniper risk detected. Coordinated wallet activity.',
      lang
    ))
  }
  if (input.topHolderPct !== undefined && input.topHolderPct > 40) {
    risks.push(l(
      `Top holder mengontrol ${input.topHolderPct.toFixed(1)}% supply. Risiko konsentrasi tinggi.`,
      `Top holders control ${input.topHolderPct.toFixed(1)}% of supply. High concentration risk.`,
      lang
    ))
  }
  if (input.priceImpact !== undefined && input.priceImpact > 5) {
    risks.push(l(
      `Price impact tinggi (${input.priceImpact.toFixed(2)}%). Kualitas eksekusi buruk.`,
      `Price impact is high (${input.priceImpact.toFixed(2)}%). Poor execution quality.`,
      lang
    ))
  }
  if (input.whaleSignal === 'selling') {
    risks.push(l(
      'Whale flow menunjukkan tekanan jual.',
      'Whale flow indicates selling pressure.',
      lang
    ))
  }
  if (input.boosted || input.dexPaid) {
    risks.push(l(
      'Trending mungkin didorong marketing. Belum tentu minat organik.',
      'Trending may be marketing-driven. Not necessarily organic interest.',
      lang
    ))
  }
  if (input.categories.includes('new_mint')) {
    risks.push(l(
      'Token sangat baru dengan data terbatas. Bisa berbalik cepat.',
      'Token is very new with limited data. Can reverse quickly.',
      lang
    ))
  }
  if (input.categories.includes('top_performer')) {
    risks.push(l(
      'Harga mungkin sudah extended. Risiko chase tinggi.',
      'Price may already be extended. Chase risk is elevated.',
      lang
    ))
  }
  if (input.redFlags && input.redFlags.length > 0) {
    risks.push(l(
      `Red flags: ${input.redFlags.slice(0, 2).join(', ')}.`,
      `Red flags: ${input.redFlags.slice(0, 2).join(', ')}.`,
      lang
    ))
  }
  if (!input.jupiterRoute) {
    risks.push(l(
      'Jupiter route tidak tersedia. Eksekusi trade belum siap.',
      'Jupiter route not available. Trade execution is not ready.',
      lang
    ))
  }

  if (risks.length === 0) {
    risks.push(l(
      'Tidak ada critical risk terdeteksi, tapi risiko standar memecoin tetap berlaku.',
      'No critical risks detected, but standard memecoin risk applies.',
      lang
    ))
  }

  return risks.slice(0, 5)
}

function generateEntryTrigger(input: NarrativeInput): string[] {
  const lang = input.lang || 'en'
  const triggers: string[] = []

  if (input.categories.includes('new_mint')) {
    triggers.push(l(
      'Tunggu lebih banyak data sebelum mempertimbangkan entry.',
      'Wait for more data before considering entry.',
      lang
    ))
    triggers.push(l(
      'Konfirmasi pertumbuhan liquidity dan holder terlebih dahulu.',
      'Confirm liquidity and holder growth first.',
      lang
    ))
    return triggers
  }

  triggers.push(l(
    'Tunggu konfirmasi candle berikutnya.',
    'Wait for next candle confirmation.',
    lang
  ))

  if (input.liquidity !== undefined && input.liquidity > 0) {
    triggers.push(l(
      `Konfirmasi liquidity tetap di atas $${formatNum(input.liquidity)}.`,
      `Confirm liquidity stays above $${formatNum(input.liquidity)}.`,
      lang
    ))
  }
  if (input.priceImpact !== undefined && input.priceImpact > 0) {
    triggers.push(l(
      'Konfirmasi price impact tetap di bawah batas yang dikonfigurasi.',
      'Confirm price impact stays below configured threshold.',
      lang
    ))
  }
  if (input.buySellRatio !== undefined && input.buySellRatio > 1) {
    triggers.push(l(
      'Konfirmasi tekanan beli tetap lebih kuat dari tekanan jual.',
      'Confirm buy pressure remains stronger than sell pressure.',
      lang
    ))
  }
  if (input.suggestedMaxBuySize !== undefined && input.suggestedMaxBuySize > 0) {
    triggers.push(l(
      `Ukuran buy maksimal yang disarankan: ${input.suggestedMaxBuySize.toFixed(2)} SOL berdasarkan liquidity dan risiko.`,
      `Suggested max buy size: ${input.suggestedMaxBuySize.toFixed(2)} SOL based on liquidity and risk.`,
      lang
    ))
  }

  return triggers.slice(0, 4)
}

function generateInvalidation(input: NarrativeInput): string[] {
  const lang = input.lang || 'en'
  const invalidation: string[] = []

  if (input.riskScore !== undefined) {
    invalidation.push(l(
      `Risk Score turun di bawah ${Math.max(50, input.riskScore - 10)}.`,
      `Risk Score drops below ${Math.max(50, input.riskScore - 10)}.`,
      lang
    ))
  }
  if (input.whaleSignal === 'accumulation') {
    invalidation.push(l(
      'Whale flow berubah negatif kuat.',
      'Whale flow turns strongly negative.',
      lang
    ))
  }
  if (input.liquidity !== undefined) {
    invalidation.push(l(
      'Liquidity turun drastis.',
      'Liquidity drops sharply.',
      lang
    ))
  }
  invalidation.push(l(
    'Bundle risk menjadi kritis.',
    'Bundle risk becomes critical.',
    lang
  ))
  invalidation.push(l(
    'Harga menembus support terakhir dengan volume lemah.',
    'Price breaks recent support with weak volume.',
    lang
  ))

  return invalidation.slice(0, 4)
}

function generateFinalInterpretation(input: NarrativeInput, tone: NarrativeTone): string {
  const symbol = input.symbol || 'TOKEN'
  const lang = input.lang || 'en'

  switch (tone) {
    case 'bullish_watch':
      return l(
        `Kandidat private menarik untuk $${symbol}, tapi hanya valid selama liquidity, momentum, dan struktur risiko tetap mendukung.`,
        `Interesting private candidate for $${symbol}, but only valid while liquidity, momentum, and risk structure remain supportive.`,
        lang
      )
    case 'neutral_watch':
      return l(
        `Pantau dulu. $${symbol} perlu konfirmasi lebih lanjut sebelum memenuhi syarat sebagai setup kuat.`,
        `Watch first. $${symbol} needs more confirmation before it qualifies as a strong setup.`,
        lang
      )
    case 'high_risk':
      return l(
        `Setup berisiko tinggi untuk $${symbol}. Hanya pertimbangkan dengan risk management ketat dan sinyal konfirmasi jelas.`,
        `High-risk setup for $${symbol}. Only consider with strict risk management and clear confirmation signals.`,
        lang
      )
    case 'avoid':
      return l(
        `Tidak direkomendasikan untuk $${symbol} saat ini. Sinyal risiko kritis terdeteksi.`,
        `Not recommended for $${symbol} at this time. Critical risk signals present.`,
        lang
      )
  }
}

function formatNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return n.toFixed(0)
}

export function generateTokenNarrative(input: NarrativeInput): TokenNarrative {
  const tone = determineTone(input)
  const confidence = determineConfidence(input)
  const categoryLabels = generateCategoryLabels(input)

  let potentialThesis = generateThesis(input, tone)
  let finalInterpretation = generateFinalInterpretation(input, tone)

  potentialThesis = sanitizeNarrative(potentialThesis)
  finalInterpretation = sanitizeNarrative(finalInterpretation)

  const mainStrengths = generateStrengths(input).map(sanitizeNarrative)
  const mainRisks = generateRisks(input).map(sanitizeNarrative)
  const entryTrigger = generateEntryTrigger(input).map(sanitizeNarrative)
  const invalidation = generateInvalidation(input).map(sanitizeNarrative)

  return {
    tokenAddress: input.tokenAddress,
    symbol: input.symbol,
    categoryLabels,
    potentialThesis,
    mainStrengths,
    mainRisks,
    entryTrigger,
    invalidation,
    confidence,
    finalInterpretation,
    tone,
    lastUpdatedAt: Date.now(),
  }
}

export function generateNarrativeFromScanResult(
  scanResult: ScanResult,
  feedToken?: FeedToken,
  candidateToken?: CandidateToken,
  whaleSignal?: WhaleSignal,
  whaleScore?: number,
  lang: Language = 'en'
): TokenNarrative {
  const riskFactor = scanResult.factors.find(f => f.name === 'Contract Safety')
  const bundleFactor = scanResult.factors.find(f => f.name === 'Bundle / Sniper Risk')
  const holderFactor = scanResult.factors.find(f => f.name === 'Holder Distribution')

  const topHolderPct = holderFactor
    ? parseFloat(holderFactor.explanation.match(/(\d+\.?\d*)%/)?.[1] || '0')
    : undefined

  const buySellRatio = feedToken && feedToken.sells > 0
    ? feedToken.buys / feedToken.sells
    : undefined

  return generateTokenNarrative({
    tokenAddress: scanResult.address,
    symbol: scanResult.symbol,
    categories: feedToken?.categories || (candidateToken ? ['trade_candidate'] : []),
    dataQuality: feedToken?.dataQuality || 'mock',
    riskScore: scanResult.totalScore,
    candidateScore: candidateToken?.candidateScore.total,
    buyScore: undefined,
    whaleScore,
    whaleSignal,
    momentumScore: feedToken?.momentumScore,
    trendingScore: feedToken?.trendingScore,
    liquidity: feedToken?.liquidity,
    marketCap: feedToken?.marketCap,
    volume5m: feedToken?.volume5m,
    buySellRatio,
    priceChange: feedToken?.priceChange,
    verdict: scanResult.verdict,
    mintAuthority: riskFactor?.status === 'critical' && riskFactor.detectedIssues.some(i => i.toLowerCase().includes('mint')),
    freezeAuthority: riskFactor?.status === 'critical' && riskFactor.detectedIssues.some(i => i.toLowerCase().includes('freeze')),
    bundleRiskCritical: bundleFactor?.status === 'critical',
    topHolderPct,
    jupiterRoute: undefined,
    priceImpact: undefined,
    boosted: feedToken?.boosted,
    dexPaid: feedToken?.dexPaid,
    redFlags: scanResult.redFlags,
    greenFlags: scanResult.greenFlags,
    scanResult,
    lang,
  })
}

export function generateNarrativeFromCandidate(
  candidate: CandidateToken,
  buyScore?: number,
  jupiterRoute?: boolean,
  priceImpact?: number,
  whaleScore?: number,
  whaleSignal?: WhaleSignal,
  suggestedMaxBuySize?: number,
  lang: Language = 'en'
): TokenNarrative {
  const buySellRatio = candidate.sells > 0 ? candidate.buys / candidate.sells : undefined

  const categories = candidate.categories.length > 0
    ? [...candidate.categories, 'trade_candidate' as FeedCategory]
    : ['trade_candidate' as FeedCategory]

  if (buyScore !== undefined && buyScore >= 80) {
    categories.push('buy_recommendation' as FeedCategory)
  }

  return generateTokenNarrative({
    tokenAddress: candidate.address,
    symbol: candidate.symbol,
    categories: [...new Set(categories)],
    dataQuality: candidate.dataQuality,
    riskScore: candidate.riskScore,
    candidateScore: candidate.candidateScore.total,
    buyScore,
    whaleScore,
    whaleSignal,
    momentumScore: candidate.candidateScore.momentumScore,
    liquidity: candidate.liquidity,
    marketCap: candidate.marketCap,
    volume5m: candidate.volume5m,
    buySellRatio,
    priceChange: candidate.priceChange,
    verdict: candidate.verdict,
    mintAuthority: candidate.redFlags.some(f => f.toLowerCase().includes('mint authority')),
    freezeAuthority: candidate.redFlags.some(f => f.toLowerCase().includes('freeze authority')),
    bundleRiskCritical: candidate.redFlags.some(f => f.toLowerCase().includes('bundle')),
    jupiterRoute,
    priceImpact,
    suggestedMaxBuySize,
    redFlags: candidate.redFlags,
    greenFlags: candidate.greenFlags,
    scanResult: candidate.scanResult,
    lang,
  })
}

export function getNarrativeTableSummary(narrative: TokenNarrative): string {
  return narrative.finalInterpretation
}

export function getNarrativeToneLabel(tone: NarrativeTone, lang: Language = 'en'): string {
  switch (tone) {
    case 'bullish_watch': return l('Bullish Watch', 'Bullish Watch', lang)
    case 'neutral_watch': return l('Neutral Watch', 'Neutral Watch', lang)
    case 'high_risk': return l('High Risk', 'High Risk', lang)
    case 'avoid': return l('Avoid', 'Avoid', lang)
  }
}

export function getNarrativeToneColor(tone: NarrativeTone): string {
  switch (tone) {
    case 'bullish_watch': return 'text-safe bg-safe/10 border-safe/30'
    case 'neutral_watch': return 'text-accent-cyan bg-accent-cyan/10 border-accent-cyan/30'
    case 'high_risk': return 'text-risk bg-risk/10 border-risk/30'
    case 'avoid': return 'text-danger bg-danger/10 border-danger/30'
  }
}

export function getConfidenceLabel(confidence: NarrativeConfidence, lang: Language = 'en'): string {
  switch (confidence) {
    case 'high': return l('High Confidence', 'High Confidence', lang)
    case 'medium': return l('Medium Confidence', 'Medium Confidence', lang)
    case 'low': return l('Low Confidence', 'Low Confidence', lang)
  }
}

export function getConfidenceColor(confidence: NarrativeConfidence): string {
  switch (confidence) {
    case 'high': return 'text-safe bg-safe/10 border-safe/30'
    case 'medium': return 'text-watch bg-watch/10 border-watch/30'
    case 'low': return 'text-text-muted bg-text-muted/10 border-text-muted/30'
  }
}
