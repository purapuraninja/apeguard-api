import crypto from 'crypto'

const OKX_API_KEY = process.env.OKX_API_KEY || ''
const OKX_SECRET_KEY = process.env.OKX_SECRET_KEY || ''
const OKX_PASSPHRASE = process.env.OKX_PASSPHRASE || ''
const OKX_PROJECT_ID = process.env.OKX_PROJECT_ID || ''

export function isOkxConfigured(): boolean {
  return !!(OKX_API_KEY && OKX_SECRET_KEY && OKX_PASSPHRASE)
}

export function getOkxProjectId(): string {
  return OKX_PROJECT_ID
}

export function redactSecret(value: string): string {
  if (!value) return '[empty]'
  if (value.length <= 8) return '****'
  return value.slice(0, 4) + '****' + value.slice(-4)
}

export function generateOkxSignature(
  timestamp: string,
  method: string,
  requestPath: string,
  body: string = ''
): string {
  const prehash = timestamp + method.toUpperCase() + requestPath + body
  const hmac = crypto.createHmac('sha256', OKX_SECRET_KEY)
  hmac.update(prehash)
  return hmac.digest('base64')
}

export function getOkxAuthHeaders(
  method: string,
  requestPath: string,
  body: string = ''
): Record<string, string> {
  const timestamp = new Date().toISOString()
  const signature = generateOkxSignature(timestamp, method, requestPath, body)

  const headers: Record<string, string> = {
    'OK-ACCESS-KEY': OKX_API_KEY,
    'OK-ACCESS-SIGN': signature,
    'OK-ACCESS-TIMESTAMP': timestamp,
    'OK-ACCESS-PASSPHRASE': OKX_PASSPHRASE,
    'Content-Type': 'application/json',
  }

  if (OKX_PROJECT_ID) {
    headers['x-simulated-trading'] = '0'
  }

  return headers
}

export async function okxFetch<T>(
  path: string,
  options: {
    method?: string
    body?: any
    baseUrl?: string
    timeout?: number
  } = {}
): Promise<{ data: T | null; error: string | null }> {
  if (!isOkxConfigured()) {
    return { data: null, error: 'OKX credentials not configured' }
  }

  const {
    method = 'GET',
    body,
    baseUrl = process.env.OKX_BASE_URL || 'https://www.okx.com',
    timeout = 10000,
  } = options

  const bodyStr = body ? JSON.stringify(body) : ''
  const headers = getOkxAuthHeaders(method, path, bodyStr)
  const url = `${baseUrl}${path}`

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeout)

    const res = await fetch(url, {
      method,
      headers,
      body: method !== 'GET' ? bodyStr : undefined,
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    if (!res.ok) {
      const errorText = await res.text().catch(() => 'Unknown error')
      return { data: null, error: `OKX API error ${res.status}: ${errorText}` }
    }

    const json = await res.json()

    if (json.code !== '0' && json.code !== 0) {
      return { data: null, error: `OKX error: ${json.msg || json.data?.msg || 'Unknown'}` }
    }

    return { data: json.data as T, error: null }
  } catch (err: any) {
    if (err.name === 'AbortError') {
      return { data: null, error: 'OKX request timeout' }
    }
    return { data: null, error: `OKX fetch failed: ${err.message}` }
  }
}

export async function okxWeb3Fetch<T>(
  path: string,
  options: {
    method?: string
    body?: any
    timeout?: number
  } = {}
): Promise<{ data: T | null; error: string | null }> {
  const baseUrl = process.env.OKX_WEB3_BASE_URL || 'https://web3.okx.com'
  return okxFetch<T>(path, { ...options, baseUrl })
}
