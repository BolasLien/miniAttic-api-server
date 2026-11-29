// 訂單：顧客只看得到自己的訂單；店長看全部、改狀態、刪除
import { ok, readJson, HttpError } from '../http.js'
import { requireUser, requireAdmin } from '../auth.js'
import { all, first, updateByItem, deleteByItem, insertRow, ensureBelow } from '../db.js'
import * as v from '../validate.js'

const MAX_ORDERS = 300
const MAX_LINES = 20

const parseOrder = (row) => {
  const products = JSON.parse(row.products).map(p => ({
    item: p.item, amount: p.amount, name: p.name, src: p.img, price: p.price
  }))
  const payment = JSON.parse(row.payment)
  const orderPrice = products.reduce((sum, p) => sum + p.price * p.amount, 0) + payment.price
  return { item: row.item, account: row.account, products, payment, orderPrice, remark: row.remark, status: row.status }
}

const createOrder = async ({ request, env }) => {
  const user = await requireUser(request, env)
  const body = await readJson(request)
  if (!Array.isArray(body.products) || body.products.length === 0 || body.products.length > MAX_LINES) {
    throw new HttpError(400, '訂單沒有商品')
  }

  // 價格、品名都用資料庫裡的，不信任前端送來的數字
  const lines = new Map()
  for (const line of body.products) {
    if (!line || typeof line !== 'object') throw new HttpError(400, '訂單格式不符')
    const amount = v.int(line.amount, '數量', 0, 99) ?? 0
    if (amount === 0) continue
    const item = v.id(line.item, '商品編號')
    lines.set(item, (lines.get(item) || 0) + amount)
  }
  if (lines.size === 0) throw new HttpError(400, '訂單沒有商品')

  const products = []
  for (const [item, amount] of lines) {
    if (amount > 99) throw new HttpError(400, '數量要是 0～99 的整數')
    const p = await first(env.DB, 'SELECT * FROM products WHERE item = ? AND show = 1', item)
    if (!p) throw new HttpError(400, '有商品已經下架，請重新整理購物車')
    products.push({ item, amount, name: p.name, price: p.price, img: p.img })
  }

  const paymentItem = v.id(body.payment && body.payment.item, '付款方式')
  const pay = await first(env.DB, 'SELECT * FROM payments WHERE item = ? AND show = 1', paymentItem)
  if (!pay) throw new HttpError(400, '請選擇付款方式')
  const payment = { item: pay.item, name: pay.name, description: pay.description, price: pay.price }

  await ensureBelow(env.DB, 'orders', MAX_ORDERS)
  let item = Date.now()
  while (await first(env.DB, 'SELECT item FROM orders WHERE item = ?', String(item))) item++
  await insertRow(env.DB, 'orders', {
    item: String(item),
    account: user.account,
    products: JSON.stringify(products),
    payment: JSON.stringify(payment),
    remark: v.text(body.remark, '備註', 200) || '',
    status: 0
  })
  return ok({ message: '訂單送出成功' })
}

const getOrders = async ({ request, env }) => {
  const user = await requireUser(request, env)
  const isAdmin = user.access === 'admin'
  const rows = isAdmin
    ? await all(env.DB, 'SELECT * FROM orders ORDER BY rowid')
    : await all(env.DB, 'SELECT * FROM orders WHERE account = ? ORDER BY rowid', user.account)
  const datas = rows.map(parseOrder).map(o => {
    if (isAdmin) return o
    const { account, ...rest } = o
    return rest
  })
  return ok({ message: '資料查詢成功', datas })
}

const getOrderDetail = async ({ request, env, params }) => {
  const user = await requireUser(request, env)
  const item = v.id(params.item, '訂單編號')
  const row = user.access === 'admin'
    ? await first(env.DB, 'SELECT * FROM orders WHERE item = ?', item)
    : await first(env.DB, 'SELECT * FROM orders WHERE item = ? AND account = ?', item, user.account)
  if (!row) throw new HttpError(404, '沒有這筆訂單')
  const { item: id, products, payment, remark, status } = parseOrder(row)
  return ok({ message: '資料查詢成功', datas: [{ item: id, products, payment, remark, status }] })
}

// 舊版把整個 body 寫進資料庫；這裡只收狀態與備註
const updateOrder = async ({ request, env, params }) => {
  await requireAdmin(request, env)
  const body = await readJson(request)
  await updateByItem(env.DB, 'orders', v.id(params.item, '訂單編號'), v.defined({
    status: v.int(body.status, '訂單狀態', 0, 3),
    remark: v.text(body.remark, '備註', 200)
  }))
  return ok({ message: '訂單更新成功' })
}

const deleteOrder = async ({ request, env, params }) => {
  await requireAdmin(request, env)
  const row = await deleteByItem(env.DB, 'orders', v.id(params.item, '訂單編號'))
  return ok({ message: '資料已移除', result: parseOrder(row) })
}

export default [
  ['POST', '/orders', createOrder],
  ['GET', '/orders', getOrders],
  ['GET', '/orders/:item', getOrderDetail],
  ['PATCH', '/orders/:item', updateOrder],
  ['DELETE', '/orders/:item', deleteOrder]
]
