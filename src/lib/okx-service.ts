import { okxFetch, okxWeb3Fetch, isOkxConfigured } from './okx-auth'

interface OkxTokenMarketData {
  instId: string
  last: string
  lastSz: string
  askPx: string
  askSz: string
  bidPx: string
  bidSz: string
  open24h: string
  high24h: string
  low24h: string
  vol24h: string
  volCcy24h: string
  ts: string
  sodUtc0: string
  sodUtc8: string
}

interface OkxSwapQuote {
  quoteId: string
  fromToken: string
  toToken: string
  fromAmount: string
  toAmount: string
  priceImpact: string
  gasFee: string
  route: string
}

interface OkxTransactionRecord {
  txHash: string
  from: string
  to: string
  amount: string
  token: string
  timestamp: number
  type: string
  status: string
}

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

export async function getTokenMarketData(tokenAddress: string): Promise<{
  available: boolean
  data?: OkxTokenMarketData
  error?: string
}> {
  if (!isOkxConfigured()) {
    return { available: false, error: 'OKX not configured' }
  }

  const cacheKey = `okx:market:${tokenAddress}`
  const cached = getCached<OkxTokenMarketData>(cacheKey)
  if (cached) return { available: true, data: cached }

  const { data, error } = await okxFetch<OkxTokenMarketData[]>(
    `/api/v5/market/ticker?instId=${tokenAddress}-SOL`,
    { method: 'GET' }
  )

  if (error || !data || data.length === 0) {
    return { available: false, error: error || 'No data' }
  }

  setCache(cacheKey, data[0])
  return { available: true, data: data[0] }
}

export async function getTokenTransactions(tokenAddress: string): Promise<{
  available: boolean
  data?: OkxTransactionRecord[]
  error?: string
}> {
  if (!isOkxConfigured()) {
    return { available: false, error: 'OKX not configured' }
  }

  const cacheKey = `okx:txns:${tokenAddress}`
  const cached = getCached<OkxTransactionRecord[]>(cacheKey)
  if (cached) return { available: true, data: cached }

  const { data, error } = await okxWeb3Fetch<OkxTransactionRecord[]>(
    `/api/v5/dex/post-transaction/records?address=${tokenAddress}&chainIndex=501`,
    { method: 'GET' }
  )

  if (error) {
    return { available: false, error }
  }

  if (data) {
    setCache(cacheKey, data)
    return { available: true, data }
  }

  return { available: false, error: 'No transaction data' }
}

export async function getDexQuote(
  fromToken: string,
  toToken: string,
  amount: string
): Promise<{
  available: boolean
  data?: OkxSwapQuote
  error?: string
}> {
  if (!isOkxConfigured()) {
    return { available: false, error: 'OKX not configured' }
  }

  const { data, error } = await okxWeb3Fetch<OkxSwapQuote>(
    `/api/v5/dex/aggregator/quote?fromTokenAddress=${fromToken}&toTokenAddress=${toToken}&amount=${amount}&chainIndex=501`,
    { method: 'GET' }
  )

  if (error || !data) {
    return { available: false, error: error || 'No quote' }
  }

  return { available: true, data }
}

export async function getLargeTrades(
  tokenAddress: string,
  options: {
    minValueUsd?: number
    limit?: number
  } = {}
): Promise<{
  available: boolean
  data?: OkxTransactionRecord[]
  error?: string
}> {
  const { data, error } = await getTokenTransactions(tokenAddress)

  if (error || !data) {
    return { available: false, error }
  }

  const minValue = options.minValueUsd || 1000
  const limit = options.limit || 50

  const largeTrades = data
    .filter(tx => {
      const amount = parseFloat(tx.amount) || 0
      return amount >= minValue
    })
    .slice(0, limit)

  return { available: true, data: largeTrades }
}

export function normalizeOkxMarketData(raw: OkxTokenMarketData) {
  return {
    price: parseFloat(raw.last) || 0,
    priceChange24h: ((parseFloat(raw.last) - parseFloat(raw.open24h)) / parseFloat(raw.open24h)) * 100,
    volume24h: parseFloat(raw.volCcy24h) || 0,
    high24h: parseFloat(raw.high24h) || 0,
    low24h: parseFloat(raw.low24h) || 0,
    bid: parseFloat(raw.bidPx) || 0,
    ask: parseFloat(raw.askPx) || 0,
    spread: parseFloat(raw.askPx) - parseFloat(raw.bidPx),
    timestamp: parseInt(raw.ts) || Date.now(),
  }
}

export function parseOkxError(error: string): string {
  if (error.includes('not configured')) return 'OKX integration not configured.'
  if (error.includes('timeout')) return 'OKX request timeout. Try again.'
  if (error.includes('rate limit')) return 'OKX rate limit exceeded. Wait a moment.'
  if (error.includes('500')) return 'OKX server error. Try again later.'
  return error
}
