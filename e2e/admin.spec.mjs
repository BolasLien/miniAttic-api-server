// 舊後台：示範店長登入，管理商品、分類、付款方式、訂單、首頁內容；前台看得到改動；改的文字不會變成腳本；清除後回預設
import { test, expect } from '@playwright/test'

const FRONT = 'http://127.0.0.1:4101/#'
const BACK = 'http://127.0.0.1:4102/#'
const API = 'http://localhost:8787'

const XSS_PRODUCT = '<img src=x onerror=window.__xss=1>布朗尼'
const XSS_PAGE = '<script>window.__xss=2</script>新品上市'

// 舊後台用 window.alert 顯示結果；收下訊息並按確定
const collectAlerts = (page) => {
  const messages = []
  page.on('dialog', async dialog => { messages.push(dialog.message()); await dialog.accept() })
  return messages
}
// 等到這一步的訊息出現，然後清空，避免下一步誤認上一步的訊息
const waitAlert = async (messages, text) => {
  await expect.poll(() => messages.join(' / '), { timeout: 10000 }).toContain(text)
  messages.length = 0
}
const dialog = (page) => page.locator('.q-dialog')

test.beforeEach(async ({ request }) => {
  expect((await request.get(`${API}/__scheduled?cron=0+19+*+*+*`)).ok()).toBeTruthy()
})

test('店長：後台改商品、分類、付款、訂單、首頁 → 前台看得到 → 每天清回預設', async ({ page, browser, request }) => {
  const alerts = collectAlerts(page)

  // ---- 登入 ----
  await page.goto(`${BACK}/login`)
  await page.getByLabel('輸入帳號').fill('admin@miniattic.test')
  await page.getByLabel('輸入密碼').fill('admin1234')
  await page.getByRole('button', { name: '登入' }).click()
  await expect(page.getByText('登入成功')).toBeVisible()
  await page.getByRole('button', { name: 'OK' }).click()

  // ---- 商品：新增、修改（名稱放 HTML）、刪除 ----
  await page.goto(`${BACK}/Products`)
  await expect(page.locator('.text-h4', { hasText: '商品列表' })).toBeVisible()
  await expect(page.getByText('經典濃巧克力布朗尼')).toBeVisible()
  await page.getByRole('button', { name: '新增商品' }).click()
  await dialog(page).getByPlaceholder('商品名稱').fill('示範新品蛋糕')
  await dialog(page).locator('.q-select').click()
  await page.locator('.q-menu .q-item', { hasText: '蛋糕' }).click()
  await dialog(page).getByPlaceholder('副標題').fill('單片')
  await dialog(page).getByPlaceholder('簡述').fill('後台新增的商品')
  await dialog(page).getByPlaceholder('價格').fill('210')
  await dialog(page).getByPlaceholder('介紹').fill('e2e 新增')
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '資料建立成功')

  await page.locator('tr', { hasText: '經典濃巧克力布朗尼' }).getByRole('button', { name: '編輯內容' }).click()
  await dialog(page).getByPlaceholder('商品名稱').fill(XSS_PRODUCT)
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '商品更新成功')

  await page.locator('tr', { hasText: '焦糖淋醬布朗尼' }).getByRole('button', { name: '刪除' }).click()
  await waitAlert(alerts, '資料已移除')

  // ---- 分類：新增、修改、刪除 ----
  await page.goto(`${BACK}/Category`)
  await expect(page.locator('.text-h4', { hasText: '分類列表' })).toBeVisible()
  await page.getByRole('button', { name: '新增分類' }).click()
  await dialog(page).getByPlaceholder('序號').fill('9')
  await dialog(page).getByPlaceholder('分類名稱').fill('塔派')
  await dialog(page).locator('.q-toggle').click()
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '資料建立成功')
  await expect(page.locator('tr', { hasText: '塔派' })).toBeVisible()

  await page.locator('tr', { hasText: '布朗尼' }).getByRole('button', { name: '編輯內容' }).click()
  await dialog(page).getByPlaceholder('商品名稱').fill('布朗尼系列')
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '資料更新成功')

  alerts.length = 0
  await page.locator('tr', { hasText: '塔派' }).getByRole('button', { name: '刪除' }).click()
  await waitAlert(alerts, '資料已移除')

  // ---- 付款方式：新增、修改、刪除 ----
  await page.goto(`${BACK}/Payment`)
  await expect(page.locator('.text-h4', { hasText: '付款方式' })).toBeVisible()
  await page.getByRole('button', { name: '新增分類' }).click()
  await dialog(page).getByPlaceholder('序號').fill('8')
  await dialog(page).getByPlaceholder('名稱').fill('LINE Pay（示範）')
  await dialog(page).getByPlaceholder('價格').fill('30')
  await dialog(page).getByPlaceholder('說明').fill('不會真的扣款')
  await dialog(page).locator('.q-toggle').click()
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '資料建立成功')

  alerts.length = 0
  await page.locator('tr', { hasText: '宅配貨到付款' }).getByRole('button', { name: '編輯內容' }).click()
  await dialog(page).getByPlaceholder('說明').fill('黑貓宅配，收貨時付現（後台改過）')
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '資料更新成功')

  alerts.length = 0
  await page.locator('tr', { hasText: '超商代碼繳費・宅配' }).getByRole('button', { name: '刪除' }).click()
  await waitAlert(alerts, '資料已移除')

  // ---- 訂單：把「尚未付款」改成「待出貨」 ----
  await page.goto(`${BACK}/Orders`)
  await expect(page.locator('.text-h4', { hasText: '訂單列表' })).toBeVisible()
  await page.locator('tr', { hasText: '尚未付款' }).getByRole('button', { name: '編輯內容' }).click()
  await dialog(page).locator('.q-select').click()
  await page.locator('.q-menu .q-item', { hasText: '待出貨' }).click()
  await dialog(page).getByRole('button', { name: '送出' }).click()
  await waitAlert(alerts, '訂單更新成功')

  // ---- 首頁內容：最新消息第一格放 HTML、換圖片、改頁尾 ----
  await page.goto(`${BACK}/intro`)
  const card = page.locator('.edit', { hasText: 'intro-item-1' })
  await card.getByPlaceholder('圖片描述').fill(XSS_PAGE)
  await card.getByRole('button', { name: '保存' }).click()
  await waitAlert(alerts, '資料更新成功')

  await card.locator('input[type=file]').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(2048, 1) })
  await card.getByRole('button', { name: '上傳' }).click()
  await waitAlert(alerts, '圖片上傳成功')

  alerts.length = 0
  await page.goto(`${BACK}/miniFooter`)
  await page.getByPlaceholder('內容').first().fill('頁尾：後台改過的文字')
  await page.getByRole('button', { name: '保存' }).first().click()
  await waitAlert(alerts, '資料更新成功')
  await page.screenshot({ path: 'test-results/admin-footer.png', fullPage: true })

  // ---- 前台看得到改動，HTML 只當文字顯示 ----
  const front = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: test.info().outputPath('front-video') } })
  const shop = await front.newPage()
  const frontDialogs = collectAlerts(shop)
  await shop.goto(`${FRONT}/`)
  await expect(shop.getByText(XSS_PAGE)).toBeVisible()
  await expect(shop.getByText('頁尾：後台改過的文字')).toBeVisible()
  await expect(shop.locator('.banner-box, .cover').first()).toBeVisible()

  await shop.goto(`${FRONT}/shop`)
  await expect(shop.getByText(XSS_PRODUCT)).toBeVisible()
  await expect(shop.getByText('示範新品蛋糕')).toBeVisible()
  await expect(shop.getByText('焦糖淋醬布朗尼')).toHaveCount(0)
  await expect(shop.getByRole('link', { name: '布朗尼系列' })).toBeVisible()
  await expect(shop.getByRole('link', { name: '塔派' })).toHaveCount(0)
  await shop.screenshot({ path: 'test-results/front-after-admin.png', fullPage: true })
  expect(await shop.evaluate(() => window.__xss)).toBeUndefined()
  expect(frontDialogs).toEqual([])

  // 付款方式與訂單狀態
  await shop.goto(`${FRONT}/login`)
  await shop.locator('#input-account').fill('demo@miniattic.test')
  await shop.locator('#input-password').fill('demo1234')
  await shop.getByRole('button', { name: '會員登入' }).click()
  await shop.locator('.swal2-confirm').click()
  await shop.goto(`${FRONT}/order`)
  await expect(shop.getByText('待出貨').first()).toBeVisible()
  await expect(shop.getByText('尚未付款')).toHaveCount(0)
  await shop.goto(`${FRONT}/products/1004`)
  await shop.getByRole('button', { name: '加到購物車' }).click()
  await shop.goto(`${FRONT}/cart`)
  await shop.getByRole('button', { name: '下一步' }).click()
  await expect(shop.getByText('LINE Pay（示範）')).toBeVisible()
  await expect(shop.getByText('黑貓宅配，收貨時付現（後台改過）')).toBeVisible()
  await expect(shop.getByText('超商代碼繳費・宅配')).toHaveCount(0)
  expect(await shop.evaluate(() => window.__xss)).toBeUndefined()

  // ---- 每天清除：排程跑完，前台回到預設 ----
  expect((await request.get(`${API}/__scheduled?cron=0+19+*+*+*`)).ok()).toBeTruthy()
  await shop.goto(`${FRONT}/shop`)
  await shop.reload()
  await expect(shop.getByText('焦糖淋醬布朗尼')).toBeVisible()
  await expect(shop.getByText('經典濃巧克力布朗尼')).toBeVisible()
  await expect(shop.getByText('示範新品蛋糕')).toHaveCount(0)
  await shop.goto(`${FRONT}/`)
  await expect(shop.getByText('招牌布朗尼天天現烤')).toBeVisible()
  await expect(shop.getByText('這是作品集示範商店')).toBeVisible()
  await front.close() // 存下前台錄影
})
