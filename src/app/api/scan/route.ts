import { NextRequest, NextResponse } from 'next/server'
import { scanToken, isValidSolanaAddress } from '@/lib/scan-engine'

export async function POST(req: NextRequest) {
  try {
    const { address } = await req.json()

    if (!address || typeof address !== 'string') {
      return NextResponse.json({ error: 'Address is required' }, { status: 400 })
    }

    if (!isValidSolanaAddress(address)) {
      return NextResponse.json({ error: 'Invalid Solana address' }, { status: 400 })
    }

    const result = await scanToken(address)
    return NextResponse.json(result)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Scan failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
