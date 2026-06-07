import { DexMarketData, DexTokenProfile, DexBoostedToken, DexPaidOrder, DexMarketScore } from '@/types'

const BASE_URL = 'https://api.dexscreener.com'

const cache = new Map<string, { data: unknown; timestamp: number }>()
const CACHE_TTL = 30000

function getCached<T>(key: string): T | null {
  const entry = cache.get(key)
  if (entry && Date.now() - entry.timestamp < CACHE_TTL) return entry.data as T
  return null
}

function setCache(key: string, data: unknown) {
  cache.set(key, { data, timestamp: Date.now() })
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { 'Accept': 'application/json' },
      next: { revalidate: 30 },
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

function normalizePair(pair: any, tokenAddress: string): DexMarketData {
  const now = Date.now()
  const createdAt = pair.pairCreatedAt ? new Date(pair.pairCreatedAt).getTime() : undefined

  return {
    tokenAddress,
    chainId: 'solana',
    dexId: pair.dexId,
    pairAddress: pair.pairAddress,
    pairUrl: pair.url,
    baseToken: pair.baseToken ? {
      address: pair.baseToken.address,
      name: pair.baseToken.name,
      symbol: pair.baseToken.symbol,
    } : undefined,
    quoteToken: pair.quoteToken ? {
      address: pair.quoteToken.address,
      name: pair.quoteToken.name,
      symbol: pair.quoteToken.symbol,
    } : undefined,
    priceUsd: pair.priceUsd ? parseFloat(pair.priceUsd) : undefined,
    priceNative: pair.priceNative ? parseFloat(pair.priceNative) : undefined,
    liquidityUsd: pair.liquidity?.usd,
    fdv: pair.fdv,
    marketCap: pair.marketCap,
    volumeM5: pair.volume?.m5,
    volumeH1: pair.volume?.h1,
    volumeH6: pair.volume?.h6,
    volumeH24: pair.volume?.h24,
    buysM5: pair.txns?.m5?.buys,
    sellsM5: pair.txns?.m5?.sells,
    txnsM5: pair.txns?.m5 ? (pair.txns.m5.buys + pair.txns.m5.sells) : undefined,
    priceChangeM5: pair.priceChange?.m5,
    priceChangeH1: pair.priceChange?.h1,
    pairCreatedAt: createdAt,
    ageSeconds: createdAt ? Math.floor((now - createdAt) / 1000) : undefined,
    lastUpdatedAt: now,
  }
}

export async function getTokenPairs(tokenAddress: string): Promise<DexMarketData[]> {
  const cacheKey = `pairs:${tokenAddress}`
  const cached = getCached<DexMarketData[]>(cacheKey)
  if (cached) return cached

  const data = await fetchJson<any>(`${BASE_URL}/token-pairs/v1/solana/${tokenAddress}`)
  if (!data || !Array.isArray(data)) return []

  const pairs = data
    .filter((p: any) => p.chainId === 'solana')
    .map((p: any) => normalizePair(p, tokenAddress))
    .sort((a: DexMarketData, b: DexMarketData) => (b.liquidityUsd || 0) - (a.liquidityUsd || 0))

  setCache(cacheKey, pairs)
  return pairs
}

export async function getBestPair(tokenAddress: string): Promise<DexMarketData | null> {
  const pairs = await getTokenPairs(tokenAddress)
  return pairs[0] || null
}

export async function getTokens(tokenAddresses: string[]): Promise<Map<string, DexMarketData>> {
  const result = new Map<string, DexMarketData>()
  const uncached: string[] = []

  for (const addr of tokenAddresses) {
    const cached = getCached<DexMarketData>(`token:${addr}`)
    if (cached) {
      result.set(addr, cached)
    } else {
      uncached.push(addr)
    }
  }

  if (uncached.length === 0) return result

  const batchSize = 30
  for (let i = 0; i < uncached.length; i += batchSize) {
    const batch = uncached.slice(i, i + batchSize)
    const addresses = batch.join(',')

    const data = await fetchJson<any>(`${BASE_URL}/tokens/v1/solana/${addresses}`)
    if (data && Array.isArray(data)) {
      for (const pair of data) {
        const tokenAddr = pair.baseToken?.address
        if (tokenAddr && !result.has(tokenAddr)) {
          const normalized = normalizePair(pair, tokenAddr)
          result.set(tokenAddr, normalized)
          setCache(`token:${tokenAddr}`, normalized)
        }
      }
    }
  }

  return result
}

export async function searchPairs(query: string): Promise<DexMarketData[]> {
  const cacheKey = `search:${query}`
  const cached = getCached<DexMarketData[]>(cacheKey)
  if (cached) return cached

  const data = await fetchJson<any>(`${BASE_URL}/latest/dex/search?q=${encodeURIComponent(query)}`)
  if (!data || !data.pairs || !Array.isArray(data.pairs)) return []

  const pairs = data.pairs
    .filter((p: any) => p.chainId === 'solana')
    .map((p: any) => normalizePair(p, p.baseToken?.address || ''))

  setCache(cacheKey, pairs)
  return pairs
}

export async function getTokenProfiles(): Promise<DexTokenProfile[]> {
  const cacheKey = 'profiles:latest'
  const cached = getCached<DexTokenProfile[]>(cacheKey)
  if (cached) return cached

  const data = await fetchJson<any>(`${BASE_URL}/token-profiles/latest/v1`)
  if (!data || !Array.isArray(data)) return []

  const profiles = data
    .filter((p: any) => p.chainId === 'solana')
    .map((p: any) => ({
      url: p.url,
      chainId: p.chainId,
      tokenAddress: p.tokenAddress,
      icon: p.icon,
      header: p.header,
      description: p.description,
      links: p.links,
    }))

  setCache(cacheKey, profiles)
  return profiles
}

export async function getLatestBoosted(): Promise<DexBoostedToken[]> {
  const cacheKey = 'boosted:latest'
  const cached = getCached<DexBoostedToken[]>(cacheKey)
  if (cached) return cached

  const data = await fetchJson<any>(`${BASE_URL}/token-boosts/latest/v1`)
  if (!data || !Array.isArray(data)) return []

  const boosted = data
    .filter((b: any) => b.chainId === 'solana')
    .map((b: any) => ({
      chainId: b.chainId,
      tokenAddress: b.tokenAddress,
      icon: b.icon,
      description: b.description,
      links: b.links,
      totalAmount: b.totalAmount || 0,
    }))

  setCache(cacheKey, boosted)
  return boosted
}

export async function getTopBoosted(): Promise<DexBoostedToken[]> {
  const cacheKey = 'boosted:top'
  const cached = getCached<DexBoostedToken[]>(cacheKey)
  if (cached) return cached

  const data = await fetchJson<any>(`${BASE_URL}/token-boosts/top/v1`)
  if (!data || !Array.isArray(data)) return []

  const boosted = data
    .filter((b: any) => b.chainId === 'solana')
    .map((b: any) => ({
      chainId: b.chainId,
      tokenAddress: b.tokenAddress,
      icon: b.icon,
      description: b.description,
      links: b.links,
      totalAmount: b.totalAmount || 0,
    }))

  setCache(cacheKey, boosted)
  return boosted
}

export async function checkPaidOrders(tokenAddress: string): Promise<DexPaidOrder[]> {
  const cacheKey = `paid:${tokenAddress}`
  const cached = getCached<DexPaidOrder[]>(cacheKey)
  if (cached) return cached

  const data = await fetchJson<any>(`${BASE_URL}/orders/v1/solana/${tokenAddress}`)
  if (!data || !Array.isArray(data)) return []

  const orders = data.map((o: any) => ({
    type: o.type,
    status: o.status,
    paymentTimestamp: o.paymentTimestamp,
  }))

  setCache(cacheKey, orders)
  return orders
}

export async function enrichTokenWithDexScreener(
  tokenAddress: string
): Promise<{
  marketData: DexMarketData | null
  isBoosted: boolean
  isDexPaid: boolean
  dexMarketScore: DexMarketScore
}> {
  const [marketData, paidOrders] = await Promise.all([
    getBestPair(tokenAddress),
    checkPaidOrders(tokenAddress),
  ])

  const isBoosted = marketData?.boosted || false
  const isDexPaid = paidOrders.some(o => o.status === 'approved') || marketData?.dexPaid || false

  const dexMarketScore = calculateDexMarketScore(marketData, isBoosted, isDexPaid)

  return { marketData, isBoosted, isDexPaid, dexMarketScore }
}

export function calculateDexMarketScore(
  marketData: DexMarketData | null,
  isBoosted: boolean,
  isDexPaid: boolean
): DexMarketScore {
  if (!marketData) {
    return {
      total: 0,
      liquidityQuality: 0,
      volumeQuality: 0,
      buySellPressure: 0,
      marketCapLiquidityBalance: 0,
      pairAge: 0,
      priceChangeQuality: 0,
      boostDexPaidContext: 0,
    }
  }

  const liquidity = marketData.liquidityUsd || 0
  let liquidityQuality = 0
  if (liquidity >= 100000) liquidityQuality = 100
  else if (liquidity >= 50000) liquidityQuality = 85
  else if (liquidity >= 25000) liquidityQuality = 70
  else if (liquidity >= 10000) liquidityQuality = 55
  else if (liquidity >= 5000) liquidityQuality = 40
  else if (liquidity >= 1000) liquidityQuality = 20
  else liquidityQuality = 5

  const volume5m = marketData.volumeM5 || 0
  let volumeQuality = 0
  if (volume5m >= 50000) volumeQuality = 100
  else if (volume5m >= 20000) volumeQuality = 80
  else if (volume5m >= 10000) volumeQuality = 65
  else if (volume5m >= 5000) volumeQuality = 50
  else if (volume5m >= 1000) volumeQuality = 30
  else volumeQuality = 10

  const buys = marketData.buysM5 || 0
  const sells = marketData.sellsM5 || 0
  let buySellPressure = 50
  if (buys > 0 && sells > 0) {
    const ratio = buys / sells
    if (ratio >= 1.5 && ratio <= 4) buySellPressure = 90
    else if (ratio >= 1.2 && ratio <= 5) buySellPressure = 75
    else if (ratio >= 0.8 && ratio <= 6) buySellPressure = 60
    else if (ratio > 6) buySellPressure = 30
    else buySellPressure = 35
  }

  const mcap = marketData.marketCap || marketData.fdv || 0
  let marketCapLiquidityBalance = 50
  if (mcap > 0 && liquidity > 0) {
    const ratio = mcap / liquidity
    if (ratio >= 1 && ratio <= 5) marketCapLiquidityBalance = 90
    else if (ratio >= 1 && ratio <= 10) marketCapLiquidityBalance = 70
    else if (ratio <= 20) marketCapLiquidityBalance = 50
    else marketCapLiquidityBalance = 25
  }

  const ageSeconds = marketData.ageSeconds || 0
  let pairAge = 50
  if (ageSeconds >= 86400) pairAge = 90
  else if (ageSeconds >= 3600) pairAge = 75
  else if (ageSeconds >= 1800) pairAge = 60
  else if (ageSeconds >= 300) pairAge = 40
  else pairAge = 20

  const priceChange = marketData.priceChangeM5 || 0
  let priceChangeQuality = 50
  if (priceChange >= 5 && priceChange <= 50) priceChangeQuality = 85
  else if (priceChange >= 0 && priceChange <= 100) priceChangeQuality = 65
  else if (priceChange > 100) priceChangeQuality = 30
  else if (priceChange < -20) priceChangeQuality = 20
  else priceChangeQuality = 40

  let boostDexPaidContext = 50
  if (isBoosted && liquidity < 10000) boostDexPaidContext = 25
  else if (isBoosted && liquidity >= 10000) boostDexPaidContext = 60
  else if (isDexPaid && liquidity >= 5000) boostDexPaidContext = 65
  else if (!isBoosted && !isDexPaid) boostDexPaidContext = 55

  const total = Math.round(
    liquidityQuality * 0.25 +
    volumeQuality * 0.20 +
    buySellPressure * 0.15 +
    marketCapLiquidityBalance * 0.15 +
    pairAge * 0.10 +
    priceChangeQuality * 0.10 +
    boostDexPaidContext * 0.05
  )

  return {
    total: Math.max(0, Math.min(100, total)),
    liquidityQuality,
    volumeQuality,
    buySellPressure,
    marketCapLiquidityBalance,
    pairAge,
    priceChangeQuality,
    boostDexPaidContext,
  }
}

export function getDexScreenerUrl(tokenAddress: string): string {
  return `https://dexscreener.com/solana/${tokenAddress}`
}

export function getPairUrl(pairAddress: string): string {
  return `https://dexscreener.com/solana/${pairAddress}`
}

export function formatPairAge(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`
  return `${Math.floor(seconds / 86400)}d`
}
