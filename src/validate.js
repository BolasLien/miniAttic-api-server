// 輸入檢查：型別、長度、格式；不合格就回 400
import { HttpError } from './http.js'

export const ID_PATTERN = /^[A-Za-z0-9_-]{1,20}$/

export const id = (value, label = '編號') => {
  const text = value === undefined || value === null ? '' : String(value)
  if (!ID_PATTERN.test(text)) throw new HttpError(400, `${label}格式不符（英數字、- 或 _，20 字以內）`)
  return text
}

// 去掉控制字元（保留換行），限制長度
export const text = (value, label, max, { required = false } = {}) => {
  if (value === undefined || value === null) {
    if (required) throw new HttpError(400, `${label}必填`)
    return undefined
  }
  if (typeof value !== 'string' && typeof value !== 'number') throw new HttpError(400, `${label}格式不符`)
  // eslint-disable-next-line no-control-regex
  const clean = String(value).replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim()
  if (required && clean.length === 0) throw new HttpError(400, `${label}必填`)
  if (clean.length > max) throw new HttpError(400, `${label}最多 ${max} 個字`)
  return clean
}

export const int = (value, label, min, max) => {
  if (value === undefined || value === null || value === '') return undefined
  const n = typeof value === 'number' ? value : Number(String(value).trim())
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label}要是 ${min}～${max} 的整數`)
  return n
}

export const bool = (value) => {
  if (value === undefined || value === null) return undefined
  return value === true || value === 'true' || value === 1 ? 1 : 0
}

// 首頁連結只能是站內路徑（例如 /shop、/products/1001），避免 javascript: 或外部網址
export const link = (value) => {
  const clean = text(value, '超連結', 200)
  if (clean === undefined || clean === '') return clean
  if (!/^\/(?!\/)[A-Za-z0-9\-._~/?=&#%]*$/.test(clean)) throw new HttpError(400, '超連結只能填站內路徑，例如 /shop')
  return clean
}

// 只留有值的欄位，給 UPDATE 用
export const defined = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined))
