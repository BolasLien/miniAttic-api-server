// API 測試：啟動本機 wrangler dev（獨立的測試資料庫），用舊前台、舊後台實際送的格式打 API
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createHmac } from 'node:crypto'

const PORT = 8799
const API = `http://localhost:${PORT}`
const STATE = '.wrangler/test-state'
let dev

const call = async (method, path, { token, body, headers = {}, raw } = {}) => {
  const res = await fetch(API + path, {
    method,
    headers: {
      ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      // 每次用不同的測試 IP，避免測試之間互相吃到頻率限制
      'CF-Connecting-IP': `198.51.100.${Math.floor(Math.random() * 250)}`,
      ...headers
    },
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined)
  })
  const text = await res.text()
  let data
  try { data = JSON.parse(text) } catch { data = text }
  return { status: res.status, data, headers: res.headers }
}

const login = async (account, password) => (await call('POST', '/login', { body: { account, password } })).data.token
const resetNow = () => fetch(`${API}/__scheduled?cron=0+19+*+*+*`)

before(async () => {
  execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', STATE], { stdio: 'ignore' })
  dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--test-scheduled', '--persist-to', STATE], { stdio: 'ignore', detached: true })
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${API}/heartbeat`)).ok) break } catch {}
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  await resetNow()
})

after(() => { process.kill(-dev.pid) })

test('前台 /webdata 回傳預設資料，格式跟舊版一樣', async () => {
  const { status, data } = await call('GET', '/webdata')
  assert.equal(status, 200)
  assert.equal(data.success, true)
  assert.equal(data.products.length, 10)
  assert.deepEqual(Object.keys(data.products[0]).sort(), ['class', 'description', 'intro', 'item', 'name', 'price', 'src', 'subheading'])
  assert.deepEqual(data.categorys.map(c => c.item), ['0', '1', '2', '3'])
  assert.equal(data.payments[0].item, '1')
  assert.ok(data.pages.find(p => p.item === 'carousel-item-1').src.endsWith('.webp'))
})

test('圖片：商品圖與舊前台寫死的 about-1.jpg 都拿得到，不在清單的檔名 404', async () => {
  const a = await fetch(`${API}/image/brownie-classic.webp`)
  assert.equal(a.status, 200)
  assert.equal(a.headers.get('content-type'), 'image/webp')
  assert.equal((await fetch(`${API}/image/about-1.jpg`)).status, 200)
  assert.equal((await fetch(`${API}/image/..%2Fwrangler.jsonc`)).status, 404)
})

test('登入：密碼錯回 404，顧客與店長回傳舊格式', async () => {
  assert.equal((await call('POST', '/login', { body: { account: 'demo@miniattic.test', password: 'wrong' } })).status, 404)
  const user = await call('POST', '/login', { body: { account: 'demo@miniattic.test', password: 'demo1234' } })
  assert.equal(user.status, 200)
  assert.equal(user.data.name, '示範顧客')
  assert.equal(user.data.account, 'demo@miniattic.test')
  const admin = await call('POST', '/login', { body: { account: 'admin@miniattic.test', password: 'admin1234' } })
  assert.equal(admin.data.access, 'admin')
  assert.equal(admin.data.user, 'admin@miniattic.test')
  assert.equal((await call('GET', '/heartbeat', { token: admin.data.token })).data, true)
  assert.equal((await call('GET', '/heartbeat')).data, false)
})

test('註冊關閉：示範站不收個資', async () => {
  const { status, data } = await call('POST', '/users', { body: { name: '王小明', phone: '0912345678', account: 'a@b.c', password: '12345678' } })
  assert.equal(status, 403)
  assert.match(data.message, /不開放註冊/)
})

test('權限：沒登入 401、顧客不能改商品 403、偽造或過期 token 被擋', async () => {
  const user = await login('demo@miniattic.test', 'demo1234')
  assert.equal((await call('POST', '/products', { body: { name: 'x', class: '1' } })).status, 401)
  assert.equal((await call('POST', '/products', { token: user, body: { name: 'x', class: '1' } })).status, 403)
  assert.equal((await call('PATCH', '/orders/1', { token: user, body: { status: 3 } })).status, 403)

  // 把 access 改成 admin 但簽章不變
  const [h, , s] = user.split('.')
  const forged = Buffer.from(JSON.stringify({ account: 'demo@miniattic.test', access: 'admin', exp: 9999999999 })).toString('base64url')
  assert.equal((await call('GET', '/orders', { token: `${h}.${forged}.${s}` })).status, 400)
  // alg: none
  const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')
  assert.equal((await call('GET', '/orders', { token: `${none}.${forged}.` })).status, 400)

  // 用本機密鑰簽一張過期的 token
  const key = readFileSync('.dev.vars', 'utf8').match(/^JWT_KEY=(.*)$/m)[1]
  const head = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(JSON.stringify({ account: 'admin@miniattic.test', access: 'admin', exp: 1 })).toString('base64url')
  const sig = createHmac('sha256', key).update(`${head}.${body}`).digest('base64url')
  assert.equal((await call('GET', '/orders', { token: `${head}.${body}.${sig}` })).status, 401)
})

test('店長新增／修改／刪除商品、分類、付款方式，前台看得到', async () => {
  const admin = await login('admin@miniattic.test', 'admin1234')

  const created = await call('POST', '/products', { token: admin, body: { class: '1', name: '測試布朗尼', subheading: '2 入', intro: '簡述', price: '199', description: '介紹', show: true } })
  assert.equal(created.status, 200)
  const item = created.data.result.item
  await call('PATCH', `/products/${item}`, { token: admin, body: { class: '1', name: '改名布朗尼', price: 250, show: true } })
  let web = (await call('GET', '/webdata')).data
  assert.equal(web.products.find(p => p.item === item).name, '改名布朗尼')
  assert.equal(web.products.find(p => p.item === item).price, 250)
  assert.equal((await call('DELETE', `/products/${item}`, { token: admin })).status, 200)
  assert.equal((await call('DELETE', `/products/${item}`, { token: admin })).status, 404)

  assert.equal((await call('POST', '/categorys', { token: admin, body: { item: '9', name: '塔派', show: true } })).status, 200)
  assert.equal((await call('POST', '/categorys', { token: admin, body: { item: '9', name: '重複', show: true } })).data.message, '編號重複')
  await call('PATCH', '/categorys/9', { token: admin, body: { name: '塔與派', show: true } })
  web = (await call('GET', '/webdata')).data
  assert.equal(web.categorys.find(c => c.item === '9').name, '塔與派')
  assert.equal((await call('DELETE', '/categorys/9', { token: admin })).status, 200)

  assert.equal((await call('POST', '/payments', { token: admin, body: { item: '8', name: 'LINE Pay', price: 30, description: '示範', show: true } })).status, 200)
  await call('PATCH', '/payments/8', { token: admin, body: { name: 'LINE Pay', price: 0, description: '免運', show: true } })
  web = (await call('GET', '/webdata')).data
  assert.equal(web.payments.find(p => p.item === '8').description, '免運')
  assert.equal((await call('DELETE', '/payments/8', { token: admin })).status, 200)
})

test('首頁內容：店長改的文字前台看得到；連結只能填站內路徑', async () => {
  const admin = await login('admin@miniattic.test', 'admin1234')
  const xss = '<img src=x onerror=alert(1)>'
  assert.equal((await call('PATCH', '/pages/intro-item-1', { token: admin, body: { show: true, description1: xss, link: '/shop' } })).status, 200)
  const page = (await call('GET', '/pages/intro')).data.datas.find(p => p.item === 'intro-item-1')
  // API 原樣回傳文字；舊前台用 {{ }} 顯示（會跳脫），e2e 測試另外驗證不會執行
  assert.equal(page.description1, xss)
  assert.equal((await call('PATCH', '/pages/intro-item-1', { token: admin, body: { link: 'javascript:alert(1)' } })).status, 400)
  assert.equal((await call('PATCH', '/pages/intro-item-1', { token: admin, body: { link: '//evil.example' } })).status, 400)
})

test('訂單：價格以伺服器為準、顧客只看得到自己的、店長改狀態', async () => {
  const user = await login('demo@miniattic.test', 'demo1234')
  const admin = await login('admin@miniattic.test', 'admin1234')

  // 舊前台 Cart.vue 送的格式（含 name／price，但價格要被忽略）
  const sent = await call('POST', '/orders', {
    token: user,
    body: { products: [{ item: '1001', name: '經典濃巧克力布朗尼', price: 1, amount: 2 }, { item: '1004', amount: 0 }], payment: { item: 2, name: '超商取貨付款', price: 0 }, remark: '測試' }
  })
  assert.equal(sent.status, 200)
  assert.equal(sent.data.message, '訂單送出成功')
  assert.equal((await call('POST', '/orders', { token: user, body: { products: [{ item: '1001', amount: 0 }], payment: { item: 1 } } })).status, 400)

  const mine = (await call('GET', '/orders', { token: user })).data.datas
  assert.ok(mine.every(o => o.account === undefined))
  const order = mine.find(o => o.remark === '測試')
  assert.equal(order.orderPrice, 320 * 2 + 60)
  assert.equal(order.status, 0)
  assert.equal((await call('GET', `/orders/${order.item}`, { token: user })).data.datas[0].item, order.item)

  const all = (await call('GET', '/orders', { token: admin })).data.datas
  const other = all.find(o => o.account === 'guest@miniattic.test')
  assert.equal((await call('GET', `/orders/${other.item}`, { token: user })).status, 404)

  // 舊後台 Orders.vue 會把整筆訂單送回來；只有 status 會被寫入
  assert.equal((await call('PATCH', `/orders/${order.item}`, { token: admin, body: { ...order, account: 'x', status: 2, orderPrice: 1 } })).status, 200)
  const updated = (await call('GET', '/orders', { token: user })).data.datas.find(o => o.item === order.item)
  assert.equal(updated.status, 2)
  assert.equal(updated.orderPrice, 700)
  assert.equal((await call('PATCH', `/orders/${order.item}`, { token: admin, body: { status: 9 } })).status, 400)
  assert.equal((await call('DELETE', `/orders/${order.item}`, { token: admin })).status, 200)
})

test('上傳圖片：不存檔，換成現有圖片；不是圖片就拒絕', async () => {
  const admin = await login('admin@miniattic.test', 'admin1234')
  const form = new FormData()
  form.append('image', new Blob([new Uint8Array(100)], { type: 'image/jpeg' }), '1001.jpg')
  form.append('collection', 'product')
  const res = await fetch(`${API}/img/1001`, { method: 'POST', headers: { Authorization: `Bearer ${admin}`, 'CF-Connecting-IP': '198.51.100.251' }, body: form })
  const data = await res.json()
  assert.equal(res.status, 200)
  assert.notEqual(data.name, 'brownie-classic.webp')
  assert.equal((await fetch(`${API}/image/${data.name}`)).status, 200)
  const products = (await call('GET', '/products')).data.datas
  assert.equal(products.find(p => p.item === '1001').src, data.name)

  const bad = new FormData()
  bad.append('image', new Blob(['<script>'], { type: 'text/html' }), 'x.html')
  bad.append('collection', 'product')
  assert.equal((await fetch(`${API}/img/1001`, { method: 'POST', headers: { Authorization: `Bearer ${admin}` }, body: bad })).status, 400)
})

test('每天清除：排程跑完回到預設資料', async () => {
  const admin = await login('admin@miniattic.test', 'admin1234')
  await call('POST', '/products', { token: admin, body: { class: '1', name: '會被清掉', show: true } })
  await call('PATCH', '/pages/minifooter-item', { token: admin, body: { description1: '被改掉的頁尾' } })
  await call('DELETE', '/payments/1', { token: admin })

  assert.equal((await resetNow()).status, 200)
  const web = (await call('GET', '/webdata')).data
  assert.equal(web.products.length, 10)
  assert.ok(!web.products.some(p => p.name === '會被清掉'))
  assert.match(web.pages.find(p => p.item === 'minifooter-item').description1, /示範商店/)
  assert.equal(web.payments[0].item, '1')
  assert.equal((await call('GET', '/products')).data.datas.find(p => p.item === '1001').src, 'brownie-classic.webp')
})

test('CORS：只對允許的網址回 Allow-Origin', async () => {
  const good = await call('GET', '/webdata', { headers: { Origin: 'https://bolaslien.github.io' } })
  assert.equal(good.headers.get('access-control-allow-origin'), 'https://bolaslien.github.io')
  const evil = await call('GET', '/webdata', { headers: { Origin: 'https://evil.github.io' } })
  assert.equal(evil.headers.get('access-control-allow-origin'), null)
  const pre = await fetch(`${API}/orders`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' } })
  assert.equal(pre.status, 403)
})

test('錯誤處理：格式錯 400、不存在的網址 404、不回傳例外內容', async () => {
  const admin = await login('admin@miniattic.test', 'admin1234')
  assert.equal((await call('POST', '/categorys', { token: admin, raw: '{bad json', headers: { 'Content-Type': 'application/json' } })).status, 400)
  assert.equal((await call('POST', '/categorys', { token: admin, raw: 'a=b', headers: { 'Content-Type': 'text/plain' } })).status, 400)
  assert.equal((await call('GET', '/nope')).status, 404)
  assert.equal((await call('POST', '/categorys', { token: admin, body: { item: '../x', name: 'x' } })).status, 400)
  assert.equal((await call('POST', '/products', { token: admin, body: { class: '1', name: 'x'.repeat(41) } })).status, 400)
})

test('登入有頻率限制（同一個 IP 一分鐘 10 次）', async () => {
  const headers = { 'CF-Connecting-IP': '203.0.113.9' }
  const statuses = []
  for (let i = 0; i < 12; i++) {
    statuses.push((await call('POST', '/login', { headers, body: { account: 'admin@miniattic.test', password: 'guess' + i } })).status)
  }
  assert.ok(statuses.includes(429), `沒有被擋：${statuses.join(',')}`)
})
