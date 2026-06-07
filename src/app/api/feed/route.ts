import { NextResponse } from 'next/server'
import { generateMockTokens } from '@/lib/mock-feed'

export async function GET() {
  try {
    const tokens = await generateMockTokens(25)
    return NextResponse.json(tokens)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch feed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
