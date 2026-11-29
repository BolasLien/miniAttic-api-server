// 商品、分類、付款方式，以及前台一次拿全部資料的 /webdata
import { ok, readJson, HttpError } from '../http.js'
import { requireAdmin } from '../auth.js'
import { all, first, updateByItem, deleteByItem, insertRow, ensureBelow, toBool } from '../db.js'
import * as v from '../validate.js'
import { DEFAULT_PRODUCT_IMAGE } from './images.js'

const LIMITS = { products: 60, categorys: 20, payments: 20 }

const productOut = (p) => ({
  item: p.item, src: p.img, class: p.class, name: p.name, show: toBool(p.show),
  subheading: p.subheading, intro: p.intro, price: p.price, description: p.description
})
const categoryOut = (c) => ({ item: c.item, name: c.name, show: toBool(c.show) })
const paymentOut = (p) => ({ item: p.item, name: p.name, price: p.price, description: p.description, show: toBool(p.show) })
export const pageOut = (p) => ({
  item: p.item, src: p.img, description1: p.description1, description2: p.description2,
  description3: p.description3, link: p.link, show: toBool(p.show)
})

const productFields = (body, required) => v.defined({
  class: v.text(body.class, '商品分類', 20, { required }),
  name: v.text(body.name, '商品名稱', 40, { required }),
  subheading: v.text(body.subheading, '副標題', 40),
  intro: v.text(body.intro, '簡述', 200),
  price: v.int(body.price, '價格', 0, 100000),
  description: v.text(body.description, '介紹', 1000),
  show: v.bool(body.show)
})

const paymentFields = (body) => v.defined({
  name: v.text(body.name, '付款方式名稱', 40),
  price: v.int(body.price, '運費', 0, 10000),
  description: v.text(body.description, '說明', 200),
  show: v.bool(body.show)
})

// ---- 前台 ----
const getWebData = async ({ env }) => {
  const db = env.DB
  const pages = (await all(db, 'SELECT * FROM pages WHERE show = 1 ORDER BY rowid'))
    .map(p => { const { show, ...rest } = pageOut(p); return rest })
  const products = (await all(db, 'SELECT * FROM products WHERE show = 1 ORDER BY rowid'))
    .map(p => { const { show, ...rest } = productOut(p); return rest })
  const categorys = (await all(db, 'SELECT * FROM categorys WHERE show = 1 ORDER BY item'))
    .map(c => ({ item: c.item, name: c.name }))
  const payments = (await all(db, 'SELECT * FROM payments WHERE show = 1 ORDER BY rowid'))
    .map(p => ({ item: p.item, name: p.name, description: p.description, price: p.price }))
  return ok({ message: '資料查詢成功', pages, products, categorys, payments })
}

// ---- 商品 ----
const getProducts = async ({ env }) => ok({
  message: '資料查詢成功',
  datas: (await all(env.DB, 'SELECT * FROM products ORDER BY rowid')).map(productOut)
})

const createProduct = async ({ request, env }) => {
  await requireAdmin(request, env)
  const fields = productFields(await readJson(request), true)
  await ensureBelow(env.DB, 'products', LIMITS.products)
  let item = Date.now()
  while (await first(env.DB, 'SELECT item FROM products WHERE item = ?', String(item))) item++
  const row = { item: String(item), img: DEFAULT_PRODUCT_IMAGE, price: 0, show: 0, ...fields }
  await insertRow(env.DB, 'products', row)
  return ok({ message: '資料建立成功', result: productOut(row) })
}

const updateProduct = async ({ request, env, params }) => {
  await requireAdmin(request, env)
  const item = v.id(params.item, '商品編號')
  await updateByItem(env.DB, 'products', item, productFields(await readJson(request), false))
  return ok({ message: '商品更新成功' })
}

const deleteProduct = async ({ request, env, params }) => {
  await requireAdmin(request, env)
  const row = await deleteByItem(env.DB, 'products', v.id(params.item, '商品編號'))
  return ok({ message: '資料已移除', result: productOut(row) })
}

// ---- 分類 ----
const getCategorys = async ({ env }) => ok({
  message: '資料查詢成功',
  datas: (await all(env.DB, 'SELECT * FROM categorys ORDER BY rowid')).map(categoryOut)
})

const createCategory = async ({ request, env }) => {
  await requireAdmin(request, env)
  const body = await readJson(request)
  const row = {
    item: v.id(body.item, '分類編號'),
    name: v.text(body.name, '分類名稱', 20) || '尚未定義名稱',
    show: v.bool(body.show) ?? 0
  }
  await ensureBelow(env.DB, 'categorys', LIMITS.categorys)
  await insertRow(env.DB, 'categorys', row)
  return ok({ message: '資料建立成功', result: categoryOut(row) })
}

const updateCategory = async ({ request, env, params }) => {
  await requireAdmin(request, env)
  const body = await readJson(request)
  await updateByItem(env.DB, 'categorys', v.id(params.item, '分類編號'), v.defined({
    name: v.text(body.name, '分類名稱', 20),
    show: v.bool(body.show)
  }))
  return ok({ message: '資料更新成功' })
}

const deleteCategory = async ({ request, env, params }) => {
  await requireAdmin(request, env)
  const item = v.id(params.item, '分類編號')
  if (item === '0') throw new HttpError(400, '「全部」分類不能刪除')
  const row = await deleteByItem(env.DB, 'categorys', item)
  return ok({ message: '資料已移除', result: categoryOut(row) })
}

// ---- 付款方式 ----
const getPayments = async ({ env }) => ok({
  message: '資料查詢成功',
  datas: (await all(env.DB, 'SELECT * FROM payments ORDER BY rowid')).map(paymentOut)
})

const createPayment = async ({ request, env }) => {
  await requireAdmin(request, env)
  const body = await readJson(request)
  const row = { item: v.id(body.item, '付款編號'), name: '', price: 0, description: '', show: 0, ...paymentFields(body) }
  await ensureBelow(env.DB, 'payments', LIMITS.payments)
  await insertRow(env.DB, 'payments', row)
  return ok({ message: '資料建立成功', result: paymentOut(row) })
}

const updatePayment = async ({ request, env, params }) => {
  await requireAdmin(request, env)
  await updateByItem(env.DB, 'payments', v.id(params.item, '付款編號'), paymentFields(await readJson(request)))
  return ok({ message: '資料更新成功' })
}

const deletePayment = async ({ request, env, params }) => {
  await requireAdmin(request, env)
  const row = await deleteByItem(env.DB, 'payments', v.id(params.item, '付款編號'))
  return ok({ message: '資料已移除', result: paymentOut(row) })
}

export default [
  ['GET', '/webdata', getWebData],
  ['GET', '/products', getProducts],
  ['POST', '/products', createProduct],
  ['PATCH', '/products/:item', updateProduct],
  ['DELETE', '/products/:item', deleteProduct],
  ['GET', '/categorys', getCategorys],
  ['POST', '/categorys', createCategory],
  ['PATCH', '/categorys/:item', updateCategory],
  ['DELETE', '/categorys/:item', deleteCategory],
  ['GET', '/payments', getPayments],
  ['POST', '/payments', createPayment],
  ['PATCH', '/payments/:item', updatePayment],
  ['DELETE', '/payments/:item', deletePayment]
]
