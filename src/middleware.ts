// Next.js Middleware — ShadowFeed HMAC verification
// File: src/middleware.ts
// Runs on every request before route handlers

import { NextRequest, NextResponse } from 'next/server'
import { shadowfeedMiddleware } from './middleware/shadowfeed-hmac'

export async function middleware(req: NextRequest) {
  // Check if this is a ShadowFeed request
  const sfResult = await shadowfeedMiddleware(req)
  if (sfResult) return sfResult

  // Normal requests continue to API routes
  return NextResponse.next()
}

export const config = {
  matcher: ['/api/:path*'],
}
