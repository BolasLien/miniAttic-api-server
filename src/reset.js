// 清回預設資料：每天排程跑一次；資料庫是空的時候（第一次部署）也會自動跑
import { hashPassword } from './auth.js'
import { DEMO_ACCOUNTS, CATEGORYS, PRODUCTS, PAYMENTS, PAGES, demoOrders } from './seed.js'

const insert = (db, table, row) => {
  const keys = Object.keys(row)
  return db.prepare(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`)
    .bind(...keys.map(k => row[k]))
}

export const resetDemoData = async (env, now = Date.now()) => {
  const db = env.DB
  const users = await Promise.all(DEMO_ACCOUNTS.map(async ({ account, name, password, access }) => {
    const { hash, salt } = await hashPassword(password)
    return { account, name, access, password_hash: hash, password_salt: salt }
  }))

  // D1 batch 是單一交易：全部成功才生效
  await db.batch([
    ...['users', 'categorys', 'products', 'payments', 'pages', 'orders'].map(t => db.prepare(`DELETE FROM ${t}`)),
    ...users.map(u => insert(db, 'users', u)),
    ...CATEGORYS.map(c => insert(db, 'categorys', c)),
    ...PRODUCTS.map(p => insert(db, 'products', p)),
    ...PAYMENTS.map(p => insert(db, 'payments', p)),
    ...PAGES.map(p => insert(db, 'pages', p)),
    ...demoOrders(now).map(o => insert(db, 'orders', { ...o, products: JSON.stringify(o.products), payment: JSON.stringify(o.payment) }))
  ])
}

let seededInThisIsolate = false
export const ensureSeeded = async (env) => {
  if (seededInThisIsolate) return
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()
  if (!row || row.n === 0) await resetDemoData(env)
  seededInThisIsolate = true
}
