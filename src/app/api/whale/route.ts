import { NextRequest, NextResponse } from 'next/server'
import { analyzeWhaleActivity } from '@/lib/whale-engine'
import { isOkxConfigured } from '@/lib/okx-auth'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { tokenAddress, tokenSymbol, liquidity, marketCap, scanResult, dexData, config } = body

    if (!tokenAddress) {
      return NextResponse.json(
        { error: 'tokenAddress is required' },
        { status: 400 }
      )
    }

    const token = {
      address: tokenAddress,
      symbol: tokenSymbol || 'UNKNOWN',
      name: tokenSymbol || 'Unknown',
      logo: null,
      age: '0m',
      marketCap: marketCap || 0,
      liquidity: liquidity || 0,
      volume5m: 0,
      buys: 0,
      sells: 0,
      priceChange: 0,
      source: 'unknown',
      discoveredAt: Date.now(),
      categories: [],
      feedSources: [],
      dataQuality: 'mock' as const,
    }

    const result = await analyzeWhaleActivity(token, scanResult, dexData, config)

    return NextResponse.json({
      ...result,
      okxConfigured: isOkxConfigured(),
    })
  } catch (error: any) {
    console.error('Whale API error:', error)
    return NextResponse.json(
      { error: 'Failed to analyze whale activity', details: error.message },
      { status: 500 }
    )
  }
}

export async function GET() {
  return NextResponse.json({
    okxConfigured: isOkxConfigured(),
    endpoints: {
      POST: '/api/whale - Analyze whale activity for a token',
    },
  })
}
