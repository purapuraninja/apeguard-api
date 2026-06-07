import { FeedToken, FeedCategory, FeedSource, MigrationStatus, QuickRiskBadge, DataQuality, DexMarketData } from '@/types'
import { fetchNewTokens, RugCheckNewToken } from './rugcheck-api'
import { calculateMomentumScore, calculateTrendingScore, classifyToken } from './feed-engines'
import { getTokens } from './dexscreener'

function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function generateAge(createdAt: string): string {
  const diff = Date.now() - new Date(createdAt).getTime()
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  return `${Math.floor(hours / 24)}d`
}

function inferSource(mint: string, program: string): string {
  if (mint.endsWith('pump') || mint.includes('pump')) return 'Pump.fun'
  if (program.includes('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')) return 'Raydium'
  return 'Other'
}

function inferFeedSources(mint: string, program: string): FeedSource[] {
  const sources: FeedSource[] = ['internal']
  if (mint.endsWith('pump') || mint.includes('pump')) {
    sources.push('pumpfun', 'pumpportal')
  }
  if (program.includes('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')) {
    sources.push('raydium')
  }
  return sources
}

function inferMigrationStatus(mint: string, ageSeconds: number): MigrationStatus {
  if (mint.includes('pump') && ageSeconds > 300 && Math.random() > 0.5) return 'migrated'
  if (ageSeconds < 60) return 'not_migrated'
  if (Math.random() > 0.7) return 'migrated'
  return 'not_migrated'
}

function inferQuickRiskBadge(hasScan: boolean, riskScore?: number): QuickRiskBadge {
  if (!hasScan) return 'needs_scan'
  if (!riskScore) return 'unknown'
  if (riskScore >= 80) return 'clean'
  if (riskScore >= 60) return 'watch'
  if (riskScore >= 40) return 'risky'
  return 'danger'
}

function applyDexScreenerData(token: FeedToken, dexData: DexMarketData | undefined): FeedToken {
  if (!dexData) {
    return { ...token, dataQuality: 'mock' }
  }

  const hasRealLiquidity = dexData.liquidityUsd !== undefined && dexData.liquidityUsd > 0
  const hasRealVolume = dexData.volumeM5 !== undefined && dexData.volumeM5 > 0
  const hasRealPrice = dexData.priceUsd !== undefined && dexData.priceUsd > 0

  if (!hasRealLiquidity && !hasRealVolume && !hasRealPrice) {
    return { ...token, dataQuality: 'degraded' }
  }

  return {
    ...token,
    marketCap: dexData.marketCap || dexData.fdv || token.marketCap,
    liquidity: dexData.liquidityUsd || token.liquidity,
    volume5m: dexData.volumeM5 || token.volume5m,
    buys: dexData.buysM5 || token.buys,
    sells: dexData.sellsM5 || token.sells,
    priceChange: dexData.priceChangeM5 ?? token.priceChange,
    fdv: dexData.fdv || token.fdv,
    volumeH1: dexData.volumeH1 || token.volumeH1,
    volumeH24: dexData.volumeH24 || token.volumeH24,
    buysM5: dexData.buysM5 || token.buysM5,
    sellsM5: dexData.sellsM5 || token.sellsM5,
    txnsM5: dexData.txnsM5 || token.txnsM5,
    priceChangeM5: dexData.priceChangeM5 ?? token.priceChangeM5,
    priceChangeH1: dexData.priceChangeH1 ?? token.priceChangeH1,
    dexId: dexData.dexId || token.dexId,
    pairAddress: dexData.pairAddress || token.pairAddress,
    pairUrl: dexData.pairUrl || token.pairUrl,
    boosted: dexData.boosted ?? token.boosted,
    dexPaid: dexData.dexPaid ?? token.dexPaid,
    dataQuality: 'real',
    feedSources: [...new Set([...token.feedSources, 'dexscreener'])] as FeedSource[],
  }
}

export async function generateMockTokens(count: number = 20, dexScreenerEnabled: boolean = true): Promise<FeedToken[]> {
  try {
    const newTokens = await fetchNewTokens()
    const tokens = newTokens.slice(0, count)
    const addresses = tokens.map(t => t.mint)

    let dexDataMap = new Map<string, DexMarketData>()
    if (dexScreenerEnabled) {
      try {
        dexDataMap = await getTokens(addresses)
      } catch {
        // DexScreener unavailable, use mock data
      }
    }

    return tokens.map((t: RugCheckNewToken) => {
      const createdAt = new Date(t.createAt).getTime()
      const ageSeconds = Math.floor((Date.now() - createdAt) / 1000)
      const liquidity = randomBetween(2, 50) * 1000
      const marketCap = randomBetween(5, 500) * 1000
      const buys = randomBetween(5, 300)
      const sells = randomBetween(2, 150)
      const volume5m = randomBetween(1, 200) * 1000

      const baseToken: FeedToken = {
        address: t.mint,
        symbol: t.symbol || '???',
        name: t.symbol || 'Unknown',
        logo: null,
        age: generateAge(t.createAt),
        marketCap,
        liquidity,
        volume5m,
        buys,
        sells,
        priceChange: randomBetween(-80, 500),
        source: inferSource(t.mint, t.program),
        discoveredAt: createdAt,
        categories: [],
        feedSources: inferFeedSources(t.mint, t.program),
        dataQuality: 'mock',
        fdv: marketCap * randomBetween(1, 3),
        volumeH1: volume5m * randomBetween(3, 12),
        volumeH24: volume5m * randomBetween(50, 200),
        buysM5: buys,
        sellsM5: sells,
        txnsM5: buys + sells,
        priceChangeM5: randomBetween(-50, 200),
        priceChangeH1: randomBetween(-80, 500),
        priceChangeH24: randomBetween(-90, 1000),
        dexId: Math.random() > 0.5 ? 'raydium' : 'pumpfun',
        pairAddress: generateFakeAddress(),
        pairUrl: `https://dexscreener.com/solana/${t.mint}`,
        boosted: Math.random() > 0.8,
        dexPaid: Math.random() > 0.85,
        migrationStatus: inferMigrationStatus(t.mint, ageSeconds),
        migratedAt: Math.random() > 0.5 ? Date.now() - randomBetween(0, 3600000) : undefined,
        quickRiskBadge: 'needs_scan',
        creator: generateFakeAddress(),
        holderCount: randomBetween(10, 5000),
        socials: Math.random() > 0.6 ? [{ type: 'twitter', url: 'https://x.com' }] : undefined,
      }

      const enrichedToken = applyDexScreenerData(baseToken, dexDataMap.get(t.mint))

      const momentum = calculateMomentumScore(enrichedToken)
      const trending = calculateTrendingScore(enrichedToken)
      const categories = classifyToken(enrichedToken)

      return {
        ...enrichedToken,
        momentumScore: momentum.score,
        momentumLabel: momentum.label,
        trendingScore: trending.score,
        trendingLabel: trending.label,
        categories,
      }
    })
  } catch {
    return generateFallbackTokens(count)
  }
}

function generateFallbackTokens(count: number): FeedToken[] {
  const symbols = ['BONK', 'WIF', 'POPCAT', 'MYRO', 'WEN', 'BOME', 'SLERF', 'MEW', 'PNUT', 'GOAT',
    'MOODENG', 'CHILLGUY', 'GRIFFAIN', 'AI16Z', 'FARTCOIN', 'TURBO', 'NEIRO', 'GIGA', 'MICHI', 'PONKE',
    'SAMO', 'CATO', 'DOGGO', 'NOS', 'PYTH']
  const now = Date.now()

  return Array.from({ length: count }, (_, i) => {
    const sym = symbols[i % symbols.length]
    const mcap = randomBetween(5, 500) * 1000
    const liquidity = randomBetween(2, Math.floor(mcap * 0.6))
    const buys = randomBetween(5, 300)
    const sells = randomBetween(2, 150)
    const volume5m = randomBetween(1, 200) * 1000
    const ageMinutes = randomBetween(1, 59)
    const ageSeconds = ageMinutes * 60
    const isMigrated = Math.random() > 0.6
    const hasBoost = Math.random() > 0.75
    const hasDexPaid = Math.random() > 0.8

    const baseToken: FeedToken = {
      address: generateFakeAddress(),
      symbol: sym,
      name: sym,
      logo: null,
      age: `${ageMinutes}m`,
      marketCap: mcap,
      liquidity,
      volume5m,
      buys,
      sells,
      priceChange: randomBetween(-80, 500),
      source: i % 2 === 0 ? 'Pump.fun' : 'Raydium',
      discoveredAt: now - randomBetween(0, 600000),
      categories: [],
      feedSources: ['internal', i % 2 === 0 ? 'pumpfun' : 'raydium'] as FeedSource[],
      dataQuality: 'mock',
      fdv: mcap * randomBetween(1, 3),
      volumeH1: volume5m * randomBetween(3, 12),
      volumeH24: volume5m * randomBetween(50, 200),
      buysM5: buys,
      sellsM5: sells,
      txnsM5: buys + sells,
      priceChangeM5: randomBetween(-50, 200),
      priceChangeH1: randomBetween(-80, 500),
      priceChangeH24: randomBetween(-90, 1000),
      dexId: i % 2 === 0 ? 'pumpfun' : 'raydium',
      pairAddress: generateFakeAddress(),
      pairUrl: `https://dexscreener.com/solana/${generateFakeAddress()}`,
      boosted: hasBoost,
      dexPaid: hasDexPaid,
      migrationStatus: isMigrated ? 'migrated' : 'not_migrated',
      migratedAt: isMigrated ? now - randomBetween(0, 3600000) : undefined,
      quickRiskBadge: 'needs_scan',
      creator: generateFakeAddress(),
      holderCount: randomBetween(10, 5000),
      socials: Math.random() > 0.6 ? [{ type: 'twitter', url: 'https://x.com' }] : undefined,
    }

    const momentum = calculateMomentumScore(baseToken)
    const trending = calculateTrendingScore(baseToken)
    const categories = classifyToken(baseToken)

    return {
      ...baseToken,
      momentumScore: momentum.score,
      momentumLabel: momentum.label,
      trendingScore: trending.score,
      trendingLabel: trending.label,
      categories,
    }
  })
}

function generateFakeAddress(): string {
  const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  let result = ''
  for (let i = 0; i < 44; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`
  return `$${n}`
}

export function shortenAddress(addr: string): string {
  if (addr.length <= 8) return addr
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`
}
