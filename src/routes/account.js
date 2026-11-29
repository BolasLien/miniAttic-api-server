// 登入、登出、註冊、心跳
import { ok, json, readJson, HttpError, rateLimit, clientIp } from '../http.js'
import { signToken, readToken, verifyPassword } from '../auth.js'
import { first } from '../db.js'
import * as v from '../validate.js'

const login = async ({ request, env }) => {
  await rateLimit(env.LOGIN_LIMITER, `login:${clientIp(request)}`)
  const body = await readJson(request)
  const account = v.text(body.account, '帳號', 100) || ''
  const password = typeof body.password === 'string' && body.password.length <= 100 ? body.password : ''

  const user = account ? await first(env.DB, 'SELECT * FROM users WHERE account = ?', account.toLowerCase()) : null
  if (!(await verifyPassword(password, user))) throw new HttpError(404, '帳號密碼錯誤')

  const token = await signToken({ account: user.account, access: user.access }, env.JWT_KEY)
  // 回傳格式照舊：前台讀 account／name，後台讀 user／access
  if (user.access === 'admin') {
    return ok({ message: '登入成功', user: user.account, access: 'admin', name: user.name, token })
  }
  return ok({ message: '登入成功', account: user.account, name: user.name, token })
}

// token 是無狀態的 30 分鐘 JWT；登出由前端清掉 token（舊前台、舊後台都會清 vuex 狀態）
const logout = async () => ok({ message: '掰掰，歡迎下次再來' })

// 示範站不收任何個資，所以不開放註冊
const register = async () => json(403, { success: false, message: '示範網站不開放註冊，請使用示範帳號 demo@miniattic.test／demo1234 登入' })

const heartbeat = async ({ request, env }) => {
  const user = await readToken(request, env.JWT_KEY)
  return json(200, Boolean(user))
}

export default [
  ['POST', '/login', login],
  ['DELETE', '/login', logout],
  ['POST', '/users', register],
  ['GET', '/heartbeat', heartbeat]
]
