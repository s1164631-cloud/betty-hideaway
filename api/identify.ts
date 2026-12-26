declare const process: {
  env: Record<string, string | undefined>
}

type BaiduPlantResponse = {
  error_code?: number
  error_msg?: string
  result?: Array<{ name?: string; score?: number }>
}

type IdentifyRequest = {
  method?: string
  body?: { image?: string } | string
}

type IdentifyResponse = {
  status: (code: number) => IdentifyResponse
  json: (body: unknown) => void
  setHeader: (name: string, value: string) => void
}

let cachedToken = ''
let tokenExpiresAt = 0

function readBody(body: IdentifyRequest['body']) {
  if (!body) return {}
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as { image?: string }
    } catch {
      return {}
    }
  }
  return body
}

async function getAccessToken(apiKey: string, secretKey: string) {
  if (cachedToken && Date.now() < tokenExpiresAt) return cachedToken

  const url = new URL('https://aip.baidubce.com/oauth/2.0/token')
  url.searchParams.set('grant_type', 'client_credentials')
  url.searchParams.set('client_id', apiKey)
  url.searchParams.set('client_secret', secretKey)

  const res = await fetch(url, { method: 'POST' })
  const json = (await res.json()) as {
    access_token?: string
    expires_in?: number
    error?: string
    error_description?: string
  }
  if (!res.ok || !json.access_token) {
    throw new Error(
      json.error_description || json.error || `token HTTP ${res.status}`,
    )
  }

  cachedToken = json.access_token
  const ttlSec = Math.max(60, (json.expires_in ?? 2592000) - 120)
  tokenExpiresAt = Date.now() + ttlSec * 1000
  return cachedToken
}

/** Vercel serverless proxy: browser → POST /api/identify → Baidu plant API. */
export default async function handler(
  req: IdentifyRequest,
  res: IdentifyResponse,
) {
  res.setHeader('Content-Type', 'application/json')

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  const apiKey = (process.env.BAIDU_API_KEY || '').trim()
  const secretKey = (process.env.BAIDU_SECRET_KEY || '').trim()
  if (!apiKey || !secretKey) {
    res.status(503).json({
      error:
        'Baidu keys not configured (set BAIDU_API_KEY and BAIDU_SECRET_KEY)',
    })
    return
  }

  try {
    const payload = readBody(req.body)
    const image = payload.image?.replace(/^data:image\/\w+;base64,/, '')
    if (!image) {
      res.status(400).json({ error: 'Expected JSON body with image base64' })
      return
    }

    const token = await getAccessToken(apiKey, secretKey)
    const body = new URLSearchParams()
    body.set('image', image)

    const upstream = await fetch(
      `https://aip.baidubce.com/rest/2.0/image-classify/v1/plant?access_token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          accept: 'application/json',
        },
        body,
      },
    )

    const json = (await upstream.json()) as BaiduPlantResponse
    if (!upstream.ok || json.error_code) {
      res.status(upstream.ok ? 502 : upstream.status).json({
        error: json.error_msg || `Baidu HTTP ${upstream.status}`,
        error_code: json.error_code,
      })
      return
    }

    res.status(200).json({ result: json.result ?? [] })
  } catch (err) {
    console.error('[baidu plant proxy]', err)
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Proxy failed',
    })
  }
}
