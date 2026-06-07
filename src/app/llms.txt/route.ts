import { NextResponse } from 'next/server'

export async function GET() {
  const content = `# ApeGuard — Solana Token Risk Intelligence API
> Real-time Solana memecoin risk scanner. Scan any token for rug pull risks, whale activity, and buy signals.

## Quick Start
\`\`\`bash
# Get live token feed
curl https://api.pura2.ninja/api/feed

# Scan a token
curl -X POST https://api.pura2.ninja/api/scan \\
  -H "Content-Type: application/json" \\
  -d '{"address":"DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"}'

# Analyze whale activity
curl -X POST https://api.pura2.ninja/api/whale \\
  -H "Content-Type: application/json" \\
  -d '{"tokenAddress":"DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263","tokenSymbol":"BONK"}'
\`\`\`

## Endpoints
- \`GET /api/feed\` — Live token feed (trending Solana tokens)
- \`POST /api/scan\` — Full 7-factor token risk analysis
- \`POST /api/whale\` — Whale activity analysis

## Data Sources
- RugCheck API — contract safety, holder distribution
- DEXScreener — market data, volume, pairs
- OKX — market trades, candle data
- Jupiter — route availability, price impact

## Pricing
Available on multiple marketplaces:
- RapidAPI: https://rapidapi.com/purapuraninja/api/apeguard-solana-scanner
- Apify: https://apify.com/purapuraninja~apeguard-solana-scanner
- pay.sh: https://github.com/solana-foundation/pay-skills/pull/122
- ShadowFeed: https://shadowfeed.app
`

  return new NextResponse(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
