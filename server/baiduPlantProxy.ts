import type { Connect, Plugin } from 'vite'
import type { IncomingMessage } from 'node:http'

type BaiduPlantResponse = {
  error_code?: number
  error_msg?: string
  result?: Array<{ name?: string; score?: number }>
}

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

/**
 * Same-origin Baidu plant proxy.
 * Browser → POST /api/identify → Baidu plant API.
 * API Key and Secret Key stay on the server.
 */
export function baiduPlantProxyPlugin(
  apiKey: string | undefined,
  secretKey: string | undefined,
): Plugin {
  let cachedToken = ''
  let tokenExpiresAt = 0

  const getAccessToken = async () => {
    if (cachedToken && Date.now() < tokenExpiresAt) return cachedToken

    const url = new URL('https://aip.baidubce.com/oauth/2.0/token')
    url.searchParams.set('grant_type', 'client_credentials')
    url.searchParams.set('client_id', apiKey ?? '')
    url.searchParams.set('client_secret', secretKey ?? '')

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

  const attach = (middlewares: Connect.Server) => {
    middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/api/identify') || req.method !== 'POST') {
        next()
        return
      }

      if (!apiKey || !secretKey) {
        res.statusCode = 503
        res.setHeader('Content-Type', 'application/json')
        res.end(
          JSON.stringify({
            error:
              'Baidu keys not configured (set BAIDU_API_KEY and BAIDU_SECRET_KEY in .env)',
          }),
        )
        return
      }

      try {
        const raw = await readBody(req)
        const payload = JSON.parse(raw.toString('utf8')) as { image?: string }
        const image = payload.image?.replace(/^data:image\/\w+;base64,/, '')
        if (!image) {
          res.statusCode = 400
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Expected JSON body with image base64' }))
          return
        }

        const token = await getAccessToken()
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
          res.statusCode = upstream.ok ? 502 : upstream.status
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              error: json.error_msg || `Baidu HTTP ${upstream.status}`,
              error_code: json.error_code,
            }),
          )
          return
        }

        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ result: json.result ?? [] }))
      } catch (err) {
        console.error('[baidu plant proxy]', err)
        res.statusCode = 502
        res.setHeader('Content-Type', 'application/json')
        res.end(
          JSON.stringify({
            error: err instanceof Error ? err.message : 'Proxy failed',
          }),
        )
      }
    })
  }

  return {
    name: 'baidu-plant-proxy',
    configureServer(server) {
      attach(server.middlewares)
    },
    configurePreviewServer(server) {
      attach(server.middlewares)
    },
  }
}
