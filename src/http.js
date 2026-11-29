// HTTP 共用：JSON 回應、錯誤、CORS、讀 body

export class HttpError extends Error {
  constructor (status, message) {
    super(message)
    this.status = status
  }
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Cache-Control': 'no-store'
}

export const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY_HEADERS }
})

export const ok = (body) => json(200, { success: true, ...body })

export const errorResponse = (error) => {
  if (error instanceof HttpError) {
    return json(error.status, { success: false, message: error.message })
  }
  // 不把例外內容回給使用者，也不記 request body（可能有密碼）
  console.error('unhandled error', error && error.name, error && error.message)
  return json(500, { success: false, message: '伺服器錯誤' })
}

const MAX_JSON_BYTES = 32 * 1024

export const readJson = async (request) => {
  const type = request.headers.get('content-type') || ''
  if (!type.includes('application/json')) throw new HttpError(400, '格式不符')
  const text = await request.text()
  if (text.length > MAX_JSON_BYTES) throw new HttpError(413, '資料太大')
  let body
  try {
    body = JSON.parse(text)
  } catch {
    throw new HttpError(400, '格式不符')
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, '格式不符')
  return body
}

// CORS：只允許設定好的前端網址；LOCAL_DEV=true（只在本機 .dev.vars 設）時也允許 localhost 的前端
export const allowedOrigin = (request, env) => {
  const origin = request.headers.get('Origin')
  if (!origin) return null
  const list = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
  if (list.includes(origin)) return origin
  if (env.LOCAL_DEV === 'true' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin
  return null
}

export const withCors = (response, origin) => {
  if (!origin) return response
  const res = new Response(response.body, response)
  res.headers.set('Access-Control-Allow-Origin', origin)
  res.headers.set('Access-Control-Allow-Credentials', 'true')
  res.headers.append('Vary', 'Origin')
  return res
}

export const preflight = (origin) => {
  if (!origin) return new Response(null, { status: 403 })
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '600',
      Vary: 'Origin'
    }
  })
}

export const clientIp = (request) => request.headers.get('CF-Connecting-IP') || 'local'

export const rateLimit = async (limiter, key) => {
  if (!limiter) return
  const { success } = await limiter.limit({ key })
  if (!success) throw new HttpError(429, '操作太頻繁，請稍後再試')
}
