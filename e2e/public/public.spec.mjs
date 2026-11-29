// 部署後驗收：用公開網址走一次顧客與店長流程（npx playwright test -c playwright.public.config.mjs）
// 店長的修改會在最後改回預設；自己新增的東西會在流程裡刪掉
import { test, expect } from '@playwright/test'

const FRONT = 'https://bolaslien.github.io/miniAttic-front-app/#'
const BACK = 'https://bolaslien.github.io/miniAttic-back-app/#'
const API = 'https://miniattic-api.bolaslien.com'
const MARK = `E2E${Date.now().toString().slice(-5)}`

const collectAlerts = (page) => {
  const messages = []
  page.on('dialog', async dialog => { messages.push(dialog.message()); await dialog.accept() })
  return messages
}
const waitAlert = async (messages, text) => {
  await expect.poll(() => messages.join(' / '), { timeout: 15000 }).toContain(text)
  messages.length = 0
}
const dialog = (page) => page.locator('.q-dialog')

test.describe.configure({ mode: 'serial' })

test('公開網址：顧客逛首頁 → 分類 → 商品 → 購物車 → 下單 → 查訂單', async ({ page }) => {
  await page.goto(`${FRONT}/`)
  await expect(page.getByText('招牌布朗尼天天現烤')).toBeVisible()
  await expect(page.locator('#carousel-1 img').first()).toHaveAttribute('src', new RegExp(`^${API}/image/`))
  await expect(page.getByRole('link', { name: '圖片來源' })).toHaveAttribute('href', `${API}/`)

  await page.goto(`${FRONT}/shop`)
  await page.getByRole('link', { name: '蛋糕', exact: true }).click()
  await expect(page.getByText('草莓鮮奶油蛋糕')).toBeVisible()
  await expect(page.getByText('巧克力豆餅乾')).toHaveCount(0)

  await page.goto(`${FRONT}/login`)
  await expect(page.getByText('示範帳號：demo@miniattic.test')).toBeVisible()
  await page.locator('#input-account').fill('demo@miniattic.test')
  await page.locator('#input-password').fill('demo1234')
  await page.getByRole('button', { name: '會員登入' }).click()
  await page.locator('.swal2-confirm').click()

  await page.goto(`${FRONT}/products/1004`)
  await expect(page.locator('h3', { hasText: '草莓鮮奶油蛋糕' })).toBeVisible()
  await page.locator('.quantity button', { hasText: '+' }).click()
  await page.getByRole('button', { name: '加到購物車' }).click()

  await page.goto(`${FRONT}/cart`)
  await page.getByRole('button', { name: '下一步' }).click()
  await page.locator('label[for="2"]').first().click()
  await page.getByRole('button', { name: '下一步' }).click()
  await page.locator('#textarea').fill(`${MARK} 公開網址驗收`)
  await page.getByRole('button', { name: '送出' }).click()
  await expect(page.getByText('訂單送出成功')).toBeVisible()
  await page.locator('.swal2-confirm').click()

  await expect(page).toHaveURL(/#\/order$/)
  const row = page.locator('.item', { hasText: '超商取貨付款' }).last()
  await expect(row.getByText('尚未付款')).toBeVisible()
  await row.getByRole('link').first().click()
  await expect(page.getByText(`${MARK} 公開網址驗收`)).toBeVisible()
  await expect(page.getByText('草莓鮮奶油蛋糕')).toBeVisible()
  await page.screenshot({ path: 'test-results/public-order-detail.png', fullPage: true })
})

test('公開網址：店長改商品、分類、付款、訂單、首頁 → 前台看得到', async ({ page, browser, request }) => {
  const alerts = collectAlerts(page)

  await page.goto(`${BACK}/login`)
  await expect(page.getByText('示範店長帳號：admin@miniattic.test')).toBeVisible()
  await page.getByLabel('輸入帳號').fill('admin@miniattic.test')
  await page.getByLabel('輸入密碼').fill('admin1234')
  await page.getByRole('button', { name: '登入' }).click()
  await expect(page.getByText('登入成功')).toBeVisible()
  await page.getByRole('button', { name: 'OK' }).click()

  // 商品：新增、修改
  await page.goto(`${BACK}/Products`)
  await expect(page.locator('.text-h4', { hasText: '商品列表' })).toBeVisible()
  await page.getByRole('button', { name: '新增商品' }).click()
  await dialog(page).getByPlaceholder('商品名稱').fill(`${MARK} 新品`)
  await dialog(page).locator('.q-select').click()
  await page.locator('.q-menu .q-item', { hasText: '蛋糕' }).click()
  await dialog(page).getByPlaceholder('價格').fill('210')
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '資料建立成功')
  await page.locator('tr', { hasText: '經典濃巧克力布朗尼' }).getByRole('button', { name: '編輯內容' }).click()
  await dialog(page).getByPlaceholder('商品名稱').fill(`${MARK} 布朗尼`)
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '商品更新成功')

  // 分類：新增、修改
  await page.goto(`${BACK}/Category`)
  await expect(page.locator('.text-h4', { hasText: '分類列表' })).toBeVisible()
  await page.getByRole('button', { name: '新增分類' }).click()
  await dialog(page).getByPlaceholder('序號').fill('9')
  await dialog(page).getByPlaceholder('分類名稱').fill(`${MARK}分類`)
  await dialog(page).locator('.q-toggle').click()
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '資料建立成功')
  await page.locator('tr', { hasText: '餅乾' }).getByRole('button', { name: '編輯內容' }).click()
  await dialog(page).getByPlaceholder('商品名稱').fill(`${MARK}餅乾`)
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '資料更新成功')

  // 付款方式：新增、修改
  await page.goto(`${BACK}/Payment`)
  await expect(page.locator('.text-h4', { hasText: '付款方式' })).toBeVisible()
  await page.getByRole('button', { name: '新增分類' }).click()
  await dialog(page).getByPlaceholder('序號').fill('9')
  await dialog(page).getByPlaceholder('名稱').fill(`${MARK} 付款`)
  await dialog(page).getByPlaceholder('價格').fill('30')
  await dialog(page).getByPlaceholder('說明').fill('驗收用')
  await dialog(page).locator('.q-toggle').click()
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '資料建立成功')
  await page.locator('tr', { hasText: '宅配貨到付款' }).getByRole('button', { name: '編輯內容' }).click()
  await dialog(page).getByPlaceholder('說明').fill(`${MARK} 改過的說明`)
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '資料更新成功')

  // 訂單：把上一個測試下的單改成「待出貨」
  await page.goto(`${BACK}/Orders`)
  await expect(page.locator('.text-h4', { hasText: '訂單列表' })).toBeVisible()
  await page.locator('tr', { hasText: `${MARK} 公開網址驗收` }).getByRole('button', { name: '編輯內容' }).click()
  await dialog(page).locator('.q-select').click()
  await page.locator('.q-menu .q-item', { hasText: '待出貨' }).click()
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '訂單更新成功')

  // 首頁內容
  await page.goto(`${BACK}/intro`)
  const card = page.locator('.edit', { hasText: 'intro-item-1' })
  await card.getByPlaceholder('圖片描述').fill(`${MARK} 最新消息`)
  await card.getByRole('button', { name: '保存' }).click()
  await waitAlert(alerts, '資料更新成功')

  // 前台看得到
  const front = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: test.info().outputPath('front-video') } })
  const shop = await front.newPage()
  await shop.goto(`${FRONT}/`)
  await expect(shop.getByText(`${MARK} 最新消息`)).toBeVisible()
  await shop.goto(`${FRONT}/shop`)
  await expect(shop.getByText(`${MARK} 新品`)).toBeVisible()
  await expect(shop.getByText(`${MARK} 布朗尼`)).toBeVisible()
  await expect(shop.getByRole('link', { name: `${MARK}分類` })).toBeVisible()
  await expect(shop.getByRole('link', { name: `${MARK}餅乾` })).toBeVisible()
  await shop.screenshot({ path: 'test-results/public-front-after-admin.png', fullPage: true })
  await shop.goto(`${FRONT}/login`)
  await shop.locator('#input-account').fill('demo@miniattic.test')
  await shop.locator('#input-password').fill('demo1234')
  await shop.getByRole('button', { name: '會員登入' }).click()
  await shop.locator('.swal2-confirm').click()
  await shop.goto(`${FRONT}/order`)
  await expect(shop.locator('.item', { hasText: '超商取貨付款' }).last().getByText('待出貨')).toBeVisible()
  await shop.goto(`${FRONT}/products/1004`)
  await shop.getByRole('button', { name: '加到購物車' }).click()
  await shop.goto(`${FRONT}/cart`)
  await shop.getByRole('button', { name: '下一步' }).click()
  await expect(shop.getByText(`${MARK} 付款`)).toBeVisible()
  await expect(shop.getByText(`${MARK} 改過的說明`)).toBeVisible()
  await front.close()

  // 刪掉自己新增的（用後台畫面）
  const token = (await (await request.post(`${API}/login`, { data: { account: 'admin@miniattic.test', password: 'admin1234' } })).json()).token
  const auth = { Authorization: `Bearer ${token}` }
  const created = (await (await request.get(`${API}/products`)).json()).datas.find(p => p.name === `${MARK} 新品`)
  expect(created).toBeTruthy()
  await page.goto(`${BACK}/Category`)
  await expect(page.locator('.text-h4', { hasText: '分類列表' })).toBeVisible()
  await page.locator('tr', { hasText: `${MARK}分類` }).getByRole('button', { name: '刪除' }).click()
  await waitAlert(alerts, '資料已移除')
  await page.goto(`${BACK}/Payment`)
  await expect(page.locator('.text-h4', { hasText: '付款方式' })).toBeVisible()
  await page.locator('tr', { hasText: `${MARK} 付款` }).getByRole('button', { name: '刪除' }).click()
  await waitAlert(alerts, '資料已移除')

  // 改回預設（新商品可能在表格第 2 頁，用 API 刪）
  expect((await request.delete(`${API}/products/${created.item}`, { headers: auth })).ok()).toBeTruthy()
  const restore = [
    ['/products/1001', { class: '1', name: '經典濃巧克力布朗尼', show: true }],
    ['/categorys/3', { name: '餅乾', show: true }],
    ['/payments/4', { name: '宅配貨到付款', price: 120, description: '黑貓宅配，收貨時付現', show: true }],
    ['/pages/intro-item-1', { show: true, description1: '招牌布朗尼天天現烤', link: '/products/1001' }]
  ]
  for (const [path, data] of restore) {
    expect((await request.patch(`${API}${path}`, { headers: auth, data })).ok()).toBeTruthy()
  }
  const web = await (await request.get(`${API}/webdata`)).json()
  expect(web.products.length).toBe(10)
  expect(web.categorys.map(c => c.name)).toEqual(['全部 ALL', '布朗尼', '蛋糕', '餅乾'])
  expect(web.payments.length).toBe(4)
  expect(JSON.stringify(web)).not.toContain(MARK)
})
