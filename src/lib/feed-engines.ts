import { FeedToken, MomentumLabel, TrendingLabel, FeedCategory } from '@/types'

function parseAgeToSeconds(age: string): number {
  const match = age.match(/(\d+)([mhd])/)
  if (!match) return 999999
  const val = parseInt(match[1])
  switch (match[2]) {
    case 'm': return val * 60
    case 'h': return val * 3600
    case 'd': return val * 86400
    default: return 999999
  }
}

export function calculateMomentumScore(token: FeedToken): { score: number; label: MomentumLabel } {
  const priceChange = token.priceChangeM5 ?? token.priceChange ?? 0
  const volume = token.volume5m ?? 0
  const buys = token.buysM5 ?? token.buys ?? 0
  const sells = token.sellsM5 ?? token.sells ?? 0
  const liquidity = token.liquidity ?? 0
  const mcap = token.marketCap ?? 0
  const ageSeconds = parseAgeToSeconds(token.age)

  let priceChangeScore = 0
  if (priceChange >= 100) priceChangeScore = 100
  else if (priceChange >= 50) priceChangeScore = 85
  else if (priceChange >= 20) priceChangeScore = 70
  else if (priceChange >= 10) priceChangeScore = 55
  else if (priceChange >= 0) priceChangeScore = 40
  else if (priceChange >= -10) priceChangeScore = 25
  else priceChangeScore = 10

  let volumeScore = 0
  if (volume >= 100000) volumeScore = 100
  else if (volume >= 50000) volumeScore = 85
  else if (volume >= 20000) volumeScore = 70
  else if (volume >= 10000) volumeScore = 55
  else if (volume >= 5000) volumeScore = 40
  else if (volume >= 1000) volumeScore = 25
  else volumeScore = 10

  let txnsScore = 0
  const totalTxns = buys + sells
  if (totalTxns >= 200) txnsScore = 100
  else if (totalTxns >= 100) txnsScore = 80
  else if (totalTxns >= 50) txnsScore = 65
  else if (totalTxns >= 20) txnsScore = 50
  else if (totalTxns >= 10) txnsScore = 35
  else txnsScore = 20

  let buySellScore = 50
  if (buys > 0 && sells > 0) {
    const ratio = buys / sells
    if (ratio >= 1.5 && ratio <= 4) buySellScore = 90
    else if (ratio >= 1.2 && ratio <= 5) buySellScore = 75
    else if (ratio >= 0.8 && ratio <= 6) buySellScore = 60
    else if (ratio > 6) buySellScore = 30
    else buySellScore = 35
  }

  let liquiditySupport = 0
  if (liquidity >= 50000) liquiditySupport = 100
  else if (liquidity >= 25000) liquiditySupport = 80
  else if (liquidity >= 10000) liquiditySupport = 65
  else if (liquidity >= 5000) liquiditySupport = 50
  else if (liquidity >= 1000) liquiditySupport = 30
  else liquiditySupport = 10

  let mcapLiqBalance = 50
  if (mcap > 0 && liquidity > 0) {
    const ratio = mcap / liquidity
    if (ratio >= 1 && ratio <= 5) mcapLiqBalance = 90
    else if (ratio >= 1 && ratio <= 10) mcapLiqBalance = 70
    else if (ratio <= 20) mcapLiqBalance = 50
    else mcapLiqBalance = 25
  }

  let pairAgeScore = 50
  if (ageSeconds <= 300) pairAgeScore = 90
  else if (ageSeconds <= 1800) pairAgeScore = 75
  else if (ageSeconds <= 3600) pairAgeScore = 60
  else if (ageSeconds <= 86400) pairAgeScore = 40
  else pairAgeScore = 20

  const total = Math.round(
    priceChangeScore * 0.20 +
    volumeScore * 0.20 +
    txnsScore * 0.15 +
    buySellScore * 0.15 +
    liquiditySupport * 0.15 +
    mcapLiqBalance * 0.10 +
    pairAgeScore * 0.05
  )

  let label: MomentumLabel = 'building'
  if (priceChange > 100 && liquidity < 5000) label = 'overheated'
  else if (total >= 85) label = 'explosive'
  else if (total >= 70) label = 'strong'
  else if (total >= 50) label = 'building'
  else label = 'weak'

  if (buys > 0 && sells > 0 && (buys / sells > 10 || sells / buys > 10)) {
    label = 'overheated'
  }

  return { score: Math.max(0, Math.min(100, total)), label }
}

export function calculateTrendingScore(token: FeedToken): { score: number; label: TrendingLabel } {
  const volume = token.volume5m ?? 0
  const buys = token.buysM5 ?? token.buys ?? 0
  const sells = token.sellsM5 ?? token.sells ?? 0
  const txns = token.txnsM5 ?? (buys + sells)
  const boosted = token.boosted ?? false
  const dexPaid = token.dexPaid ?? false
  const hasSocials = (token.socials?.length ?? 0) > 0
  const ageSeconds = parseAgeToSeconds(token.age)

  let volumeAccel = 0
  if (volume >= 100000) volumeAccel = 100
  else if (volume >= 50000) volumeAccel = 85
  else if (volume >= 20000) volumeAccel = 70
  else if (volume >= 10000) volumeAccel = 55
  else if (volume >= 5000) volumeAccel = 40
  else volumeAccel = 20

  let txnsAccel = 0
  if (txns >= 200) txnsAccel = 100
  else if (txns >= 100) txnsAccel = 80
  else if (txns >= 50) txnsAccel = 65
  else if (txns >= 20) txnsAccel = 50
  else txnsAccel = 25

  let buyActivity = 50
  if (buys > 0 && sells > 0) {
    const ratio = buys / sells
    if (ratio >= 1.3) buyActivity = 85
    else if (ratio >= 1.1) buyActivity = 70
    else if (ratio >= 0.9) buyActivity = 55
    else buyActivity = 35
  } else if (buys > 0) {
    buyActivity = 75
  }

  let boostScore = 30
  if (boosted && dexPaid) boostScore = 100
  else if (boosted) boostScore = 80
  else if (dexPaid) boostScore = 60

  let socialScore = 20
  if (hasSocials && token.socials!.length >= 3) socialScore = 100
  else if (hasSocials && token.socials!.length >= 2) socialScore = 75
  else if (hasSocials) socialScore = 50

  let freshness = 30
  if (ageSeconds <= 300) freshness = 100
  else if (ageSeconds <= 1800) freshness = 80
  else if (ageSeconds <= 3600) freshness = 60
  else if (ageSeconds <= 86400) freshness = 40
  else freshness = 20

  const total = Math.round(
    volumeAccel * 0.25 +
    txnsAccel * 0.20 +
    buyActivity * 0.15 +
    boostScore * 0.15 +
    socialScore * 0.10 +
    freshness * 0.10 +
    50 * 0.05
  )

  let label: TrendingLabel = 'organic'
  if (boosted && dexPaid) label = 'paid'
  else if (boosted) label = 'boosted'
  else if (hasSocials) label = 'social'

  if (volume > 50000 && buys + sells < 20) {
    label = 'suspicious'
  }

  return { score: Math.max(0, Math.min(100, total)), label }
}

export function classifyToken(token: FeedToken): FeedCategory[] {
  const categories: FeedCategory[] = []
  const ageSeconds = parseAgeToSeconds(token.age)

  if (ageSeconds <= 900) {
    categories.push('new_mint')
  }

  if (token.migrationStatus === 'migrated' && ageSeconds <= 3600) {
    categories.push('new_migrated')
  }

  const momentum = calculateMomentumScore(token)
  if (momentum.score >= 70 && momentum.label !== 'overheated') {
    categories.push('top_performer')
  }

  const trending = calculateTrendingScore(token)
  if (trending.score >= 60) {
    categories.push('trending')
  }

  return categories
}

export function getMomentumColor(label: MomentumLabel): string {
  switch (label) {
    case 'explosive': return 'text-safe bg-safe/10 border-safe/30'
    case 'strong': return 'text-accent-cyan bg-accent-cyan/10 border-accent-cyan/30'
    case 'building': return 'text-watch bg-watch/10 border-watch/30'
    case 'weak': return 'text-text-muted bg-text-muted/10 border-text-muted/30'
    case 'overheated': return 'text-risk bg-risk/10 border-risk/30'
  }
}

export function getTrendingColor(label: TrendingLabel): string {
  switch (label) {
    case 'organic': return 'text-safe bg-safe/10 border-safe/30'
    case 'boosted': return 'text-accent-purple bg-accent-purple/10 border-accent-purple/30'
    case 'paid': return 'text-accent-cyan bg-accent-cyan/10 border-accent-cyan/30'
    case 'social': return 'text-watch bg-watch/10 border-watch/30'
    case 'suspicious': return 'text-risk bg-risk/10 border-risk/30'
  }
}

export function getMomentumLabelDisplay(label: MomentumLabel): string {
  switch (label) {
    case 'explosive': return 'Explosive'
    case 'strong': return 'Strong'
    case 'building': return 'Building'
    case 'weak': return 'Weak'
    case 'overheated': return 'Overheated'
  }
}

export function getTrendingLabelDisplay(label: TrendingLabel): string {
  switch (label) {
    case 'organic': return 'Organic Trend'
    case 'boosted': return 'Boosted'
    case 'paid': return 'Dex Paid'
    case 'social': return 'Social Active'
    case 'suspicious': return 'Hype Risk'
  }
}

export function getCategoryDisplayName(category: FeedCategory): string {
  switch (category) {
    case 'new_mint': return 'New Mint'
    case 'new_migrated': return 'Migrated'
    case 'top_performer': return 'Top Performer'
    case 'trending': return 'Trending'
    case 'trade_candidate': return 'Candidate'
    case 'buy_recommendation': return 'Buy Rec'
  }
}

export function getCategoryColor(category: FeedCategory): string {
  switch (category) {
    case 'new_mint': return 'text-accent-cyan bg-accent-cyan/10 border-accent-cyan/30'
    case 'new_migrated': return 'text-accent-purple bg-accent-purple/10 border-accent-purple/30'
    case 'top_performer': return 'text-safe bg-safe/10 border-safe/30'
    case 'trending': return 'text-watch bg-watch/10 border-watch/30'
    case 'trade_candidate': return 'text-safe bg-safe/10 border-safe/30'
    case 'buy_recommendation': return 'text-safe bg-safe/10 border-safe/30'
  }
}

export function getCategoryPriority(category: FeedCategory): number {
  switch (category) {
    case 'buy_recommendation': return 1
    case 'trade_candidate': return 2
    case 'new_migrated': return 3
    case 'top_performer': return 4
    case 'trending': return 5
    case 'new_mint': return 6
  }
}
