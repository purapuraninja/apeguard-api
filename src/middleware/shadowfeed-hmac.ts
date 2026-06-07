// ShadowFeed HMAC Verification Middleware
// Place this in src/middleware/shadowfeed-hmac.ts
// Mount BEFORE any x402 payment middleware

import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'

const SHADOWFEED_SECRET = process.env.SHADOWFEED_PARTNER_SECRET || ''
const TIMESTAMP_TOLERANCE = 5 * 60 * 1000 // 5 minutes in ms
const usedNonces = new Map<string, number>()

// Clean old nonces every 10 minutes
setInterval(() => {
  const cutoff = Date.now() - TIMESTAMP_TOLERANCE * 2
  for (const [nonce, ts] of usedNonces) {
    if (ts < cutoff) usedNonces.delete(nonce)
  }
}, 10 * 60 * 1000)

export async function verifyShadowfeedHmac(req: NextRequest): Promise<boolean> {
  if (!SHADOWFEED_SECRET) return false

  const partner = req.headers.get('X-Sf-Partner')
  if (partner !== 'shadowfeed') return false

  const ts = parseInt(req.headers.get('X-Sf-Timestamp') ?? '', 10)
  const nonce = req.headers.get('X-Sf-Nonce') ?? ''
  const sig = req.headers.get('X-Sf-Signature') ?? ''

  if (!ts || !nonce || !sig) return false

  // Check timestamp tolerance
  if (Math.abs(Date.now() - ts * 1000) > TIMESTAMP_TOLERANCE) return false

  // Check nonce replay
  if (usedNonces.has(nonce)) return false

  // Get body hash
  let bodyHash = ''
  if (req.method !== 'GET') {
    try {
      const body = await req.clone().text()
      bodyHash = crypto.createHash('sha256').update(body).digest('hex')
    } catch {
      bodyHash = ''
    }
  }

  // Build canonical string
  const path = new URL(req.url).pathname
  const canonical = `${req.method}\n${path}\n${ts}\n${nonce}\n${bodyHash}`

  // Compute expected signature
  const expected = crypto
    .createHmac('sha256', SHADOWFEED_SECRET)
    .update(canonical)
    .digest('hex')

  if (sig !== expected) return false

  // Mark nonce as used
  usedNonces.set(nonce, Date.now())
  return true
}

// Next.js middleware handler
export async function shadowfeedMiddleware(req: NextRequest) {
  const isShadowfeed = req.headers.get('X-Sf-Partner') === 'shadowfeed'
  
  if (!isShadowfeed) return null // Not a ShadowFeed request, continue normal flow

  const isValid = await verifyShadowfeedHmac(req)
  
  if (!isValid) {
    return NextResponse.json(
      { error: 'Invalid ShadowFeed HMAC signature' },
      { status: 401 }
    )
  }

  // Valid ShadowFeed request — add header to skip x402
  const response = NextResponse.next()
  response.headers.set('X-Skip-X402', 'true')
  return response
}
