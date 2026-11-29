// 登入驗證：PBKDF2 密碼雜湊、HS256 JWT（WebCrypto，不用第三方套件）
import { HttpError } from './http.js'

const encoder = new TextEncoder()
const TOKEN_TTL_SECONDS = 30 * 60 // 跟舊版一樣 30 分鐘
const PBKDF2_ITERATIONS = 100000 // Workers 上 PBKDF2 的上限

const toBase64Url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const fromBase64Url = (text) => {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4)
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0))
}

const hmacKey = (secret) => {
  if (typeof secret !== 'string' || secret.length < 32) {
    // 沒設定密鑰時一律拒絕，不退回預設值
    throw new Error('JWT_KEY is missing or too short')
  }
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}

export const signToken = async ({ account, access }, secret) => {
  const now = Math.floor(Date.now() / 1000)
  const header = toBase64Url(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })))
  const payload = toBase64Url(encoder.encode(JSON.stringify({ account, access, iat: now, exp: now + TOKEN_TTL_SECONDS })))
  const signature = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(`${header}.${payload}`))
  return `${header}.${payload}.${toBase64Url(signature)}`
}

// 回傳 { account, access }；沒帶 token 回 null
export const readToken = async (request, secret) => {
  const authorization = request.headers.get('Authorization') || ''
  const [scheme, token] = authorization.split(' ')
  if (scheme !== 'Bearer' || !token || token === 'undefined' || token === 'null') return null

  const parts = token.split('.')
  if (parts.length !== 3) throw new HttpError(400, 'Token異常')
  let header, payload
  try {
    header = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[0])))
    payload = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[1])))
  } catch {
    throw new HttpError(400, 'Token異常')
  }
  if (header.alg !== 'HS256' || header.typ !== 'JWT') throw new HttpError(400, 'Token異常')

  const key = await hmacKey(secret)
  let valid = false
  try {
    valid = await crypto.subtle.verify('HMAC', key, fromBase64Url(parts[2]), encoder.encode(`${parts[0]}.${parts[1]}`))
  } catch {
    valid = false
  }
  if (!valid) throw new HttpError(400, 'Token異常')
  if (typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)) throw new HttpError(401, '登入過期')
  if (typeof payload.account !== 'string' || !['user', 'admin'].includes(payload.access)) throw new HttpError(400, 'Token異常')
  return { account: payload.account, access: payload.access }
}

export const requireUser = async (request, env) => {
  const user = await readToken(request, env.JWT_KEY)
  if (!user) throw new HttpError(401, '請先登入')
  return user
}

export const requireAdmin = async (request, env) => {
  const user = await requireUser(request, env)
  if (user.access !== 'admin') throw new HttpError(403, '沒有權限')
  return user
}

export const hashPassword = async (password, saltBase64Url) => {
  const salt = saltBase64Url ? fromBase64Url(saltBase64Url) : crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, key, 256)
  return { hash: toBase64Url(bits), salt: toBase64Url(salt) }
}

const timingSafeEqual = (a, b) => {
  const x = encoder.encode(a)
  const y = encoder.encode(b)
  if (x.length !== y.length) return false
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

// 帳號不存在時也跑一次雜湊，回應時間不洩漏帳號是否存在
const DUMMY_SALT = 'AAAAAAAAAAAAAAAAAAAAAA'
export const verifyPassword = async (password, user) => {
  const { hash } = await hashPassword(password, user ? user.password_salt : DUMMY_SALT)
  return Boolean(user) && timingSafeEqual(hash, user.password_hash)
}
