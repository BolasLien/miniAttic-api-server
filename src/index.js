// 小閣樓示範後端：Cloudflare Worker + D1
// API 網址與回傳格式沿用舊版 Express 後端（git tag v1-express-mongodb），舊前台、舊後台只換 API 網址
import { json, errorResponse, allowedOrigin, withCors, preflight, rateLimit, clientIp } from './http.js'
import { ensureSeeded, resetDemoData } from './reset.js'
import account from './routes/account.js'
import catalog from './routes/catalog.js'
import pages from './routes/pages.js'
import orders from './routes/orders.js'
import images from './routes/images.js'

const routes = [...account, ...catalog, ...pages, ...orders, ...images].map(([method, path, handler]) => {
  const names = []
  const pattern = new RegExp('^' + path.replace(/:(\w+)/g, (_, name) => { names.push(name); return '([^/]+)' }) + '/?$')
  return { method, pattern, names, handler }
})

const match = (method, pathname) => {
  let pathMatched = false
  for (const route of routes) {
    const m = pathname.match(route.pattern)
    if (!m) continue
    pathMatched = true
    if (route.method !== method) continue
    let params
    try {
      params = Object.fromEntries(route.names.map((name, i) => [name, decodeURIComponent(m[i + 1])]))
    } catch {
      return { status: 400 }
    }
    return { route, params }
  }
  return { status: pathMatched ? 405 : 404 }
}

const handle = async (request, env) => {
  const url = new URL(request.url)
  // 只接受 HTTPS（本機 wrangler dev 除外），token 不會走明文
  if (url.protocol !== 'https:' && env.LOCAL_DEV !== 'true') {
    return json(403, { success: false, message: '請使用 HTTPS' })
  }
  const found = match(request.method, url.pathname)
  if (!found.route) {
    const messages = { 400: '網址格式不符', 404: '找不到這個網址', 405: '不支援這個操作' }
    return json(found.status, { success: false, message: messages[found.status] })
  }
  const ip = clientIp(request)
  if (request.method === 'GET') await rateLimit(env.READ_LIMITER, `read:${ip}`)
  else await rateLimit(env.WRITE_LIMITER, `write:${ip}`)
  await ensureSeeded(env)
  return found.route.handler({ request, env, params: found.params })
}

export default {
  async fetch (request, env) {
    const origin = allowedOrigin(request, env)
    if (request.method === 'OPTIONS') return preflight(origin)
    let response
    try {
      response = await handle(request, env)
    } catch (error) {
      response = errorResponse(error)
    }
    return withCors(response, origin)
  },

  // 每天清回預設資料（wrangler.jsonc 的 triggers.crons）
  async scheduled (controller, env, ctx) {
    ctx.waitUntil(resetDemoData(env))
  }
}
