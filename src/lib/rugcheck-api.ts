const RUGCHECK_BASE = 'https://api.rugcheck.xyz/v1'

export interface RugCheckRisk {
  name: string
  value: string
  description: string
  score: number
  level: 'warn' | 'danger' | 'critical' | 'info'
}

export interface RugCheckTopHolder {
  address: string
  pct: number
  insider: boolean
  owner?: string
}

export interface RugCheckReport {
  mint: string
  tokenMeta: {
    name: string
    symbol: string
    uri: string
    mutable: boolean
    updateAuthority: string
  }
  token: {
    mintAuthority: string | null
    freezeAuthority: string | null
    supply: string
    decimals: number
  }
  creator: string
  risks: RugCheckRisk[]
  score: number
  score_normalised: number
  topHolders: RugCheckTopHolder[]
  lpLockedPct: number
  totalMarketLiquidity: number
  totalHolders: number
  rugged: boolean
  graphInsidersDetected: number
  insiderNetworks: Array<{
    id: string
    size: number
    type: string
    tokenAmount: string
    activeAccounts: number
  }>
  verification: {
    name: string
    symbol: string
    description: string
    jup_verified: boolean
    links: string[]
  } | null
  detectedAt: string
  deployPlatform: string | null
}

export interface RugCheckSummary {
  tokenProgram: string
  risks: RugCheckRisk[]
  score: number
  score_normalised: number
  lpLockedPct: number
}

export interface RugCheckNewToken {
  mint: string
  decimals: number
  symbol: string
  creator: string
  mintAuthority: string
  freezeAuthority: string
  program: string
  createAt: string
  updatedAt: string
}

export async function fetchTokenReport(mint: string): Promise<RugCheckReport> {
  const res = await fetch(`${RUGCHECK_BASE}/tokens/${mint}/report`, {
    next: { revalidate: 30 },
  })
  if (!res.ok) {
    throw new Error(`RugCheck API error: ${res.status}`)
  }
  return res.json()
}

export async function fetchTokenSummary(mint: string): Promise<RugCheckSummary> {
  const res = await fetch(`${RUGCHECK_BASE}/tokens/${mint}/report/summary`, {
    next: { revalidate: 30 },
  })
  if (!res.ok) {
    throw new Error(`RugCheck API error: ${res.status}`)
  }
  return res.json()
}

export async function fetchNewTokens(): Promise<RugCheckNewToken[]> {
  const res = await fetch(`${RUGCHECK_BASE}/stats/new_tokens`, {
    next: { revalidate: 10 },
  })
  if (!res.ok) {
    throw new Error(`RugCheck API error: ${res.status}`)
  }
  return res.json()
}
