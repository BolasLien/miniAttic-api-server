// 圖片：GET /image/:item 從 Worker 靜態檔回圖；POST /img/:item 不存檔，換成一張現有圖片
import { ok, json, HttpError } from '../http.js'
import { requireAdmin } from '../auth.js'
import { first, updateByItem } from '../db.js'
import * as v from '../validate.js'

// public/images 裡的圖片（授權見 ASSETS.md）
export const IMAGES = [
  'about-tea-table.webp', 'brownie-classic.webp', 'brownie-fudge.webp', 'brownie-walnut.webp',
  'cake-strawberry.webp', 'cake-raspberry-cheese.webp', 'cake-berry-cheese.webp', 'tart-lemon.webp',
  'cookie-chocolate-chip.webp', 'cookie-peanut.webp', 'cookie-double-choc.webp',
  'hero-dessert-table-960.webp', 'hero-dessert-table-2000.webp', 'hero-fruit-tarts-960.webp', 'hero-fruit-tarts-2000.webp'
]
export const DEFAULT_PRODUCT_IMAGE = 'about-tea-table.webp'

// 舊前台 About.vue、News.vue 寫死的檔名
const ALIASES = {
  'about-1.jpg': 'about-tea-table.webp',
  'about-2.jpg': 'hero-fruit-tarts-960.webp',
  'about-3.jpg': 'cake-strawberry.webp',
  'post-1.jpg': 'brownie-classic.webp',
  'post-2.jpg': 'hero-dessert-table-960.webp',
  'post-3.jpg': 'brownie-fudge.webp'
}

const UPLOAD_POOL = IMAGES.filter(name => !name.startsWith('hero-'))
const MAX_UPLOAD_BYTES = 1024 * 1024

const getImage = async ({ request, env, params }) => {
  const name = ALIASES[params.item] || params.item
  if (!IMAGES.includes(name)) return json(404, { success: false, message: '找不到圖片' })
  const asset = await env.ASSETS.fetch(new URL(`/images/${name}`, request.url))
  if (!asset.ok) return json(404, { success: false, message: '找不到圖片' })
  return new Response(asset.body, {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff'
    }
  })
}

const upload = async ({ request, env, params }) => {
  await requireAdmin(request, env)
  const item = v.id(params.item, '編號')
  const type = request.headers.get('content-type') || ''
  if (!type.includes('multipart/form-data')) throw new HttpError(400, '格式不符')
  // 一定要有 Content-Length，才能在讀 body 之前擋掉太大的檔案
  const length = Number(request.headers.get('content-length'))
  if (!length) throw new HttpError(411, '格式不符')
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) throw new HttpError(400, '檔案太大')

  let form
  try {
    form = await request.formData()
  } catch {
    throw new HttpError(400, '格式不符')
  }
  const file = form.get('image')
  if (!file || typeof file === 'string' || !String(file.type).startsWith('image/')) throw new HttpError(400, '格式不符')
  if (file.size >= MAX_UPLOAD_BYTES) throw new HttpError(400, '檔案太大')

  const collection = form.get('collection')
  const table = collection === 'product' ? 'products' : collection === 'page' ? 'pages' : null
  if (!table) throw new HttpError(400, '格式不符')

  // 示範站不保存上傳的檔案（避免公開網址被拿來放檔案），改成換一張現有的示範圖片
  const current = await first(env.DB, `SELECT img FROM ${table} WHERE item = ?`, item)
  if (!current) throw new HttpError(404, '沒有這個東西')
  const choices = UPLOAD_POOL.filter(name => name !== current.img)
  const name = choices[crypto.getRandomValues(new Uint32Array(1))[0] % choices.length]
  await updateByItem(env.DB, table, item, { img: name })
  return ok({ message: '圖片上傳成功（示範網站不保存上傳的檔案，已換成另一張示範圖片）', name })
}

export default [
  ['GET', '/image/:item', getImage],
  ['POST', '/img/:item', upload]
]
