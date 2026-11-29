// 舊前台：逛首頁、看商品、加購物車、下單、查訂單
import { test, expect } from '@playwright/test'

const FRONT = 'http://127.0.0.1:4101/#'
const API = 'http://localhost:8787'

const swalOk = async (page) => {
  await page.locator('.swal2-confirm').click()
  await expect(page.locator('.swal2-container')).toHaveCount(0)
}

test.beforeEach(async ({ request }) => {
  expect((await request.get(`${API}/__scheduled?cron=0+19+*+*+*`)).ok()).toBeTruthy()
})

test('顧客：首頁 → 分類 → 商品 → 購物車 → 下單 → 查訂單', async ({ page }) => {
  await page.goto(`${FRONT}/`)
  // 首頁輪播、最新消息、精選商品都有內容
  await expect(page.getByText('最新消息').first()).toBeVisible()
  await expect(page.getByText('招牌布朗尼天天現烤')).toBeVisible()
  await expect(page.locator('#carousel-1 img').first()).toHaveAttribute('src', /\/image\/hero-dessert-table-2000\.webp$/)
  await expect(page.getByText('這是作品集示範商店')).toBeVisible()

  // 分類篩選
  await page.goto(`${FRONT}/shop`)
  await page.getByRole('link', { name: '蛋糕', exact: true }).click()
  await expect(page.getByText('草莓鮮奶油蛋糕')).toBeVisible()
  await expect(page.getByText('巧克力豆餅乾')).toHaveCount(0)

  // 先登入示範顧客
  await page.goto(`${FRONT}/login`)
  await page.locator('#input-account').fill('demo@miniattic.test')
  await page.locator('#input-password').fill('demo1234')
  await page.getByRole('button', { name: '會員登入' }).click()
  await swalOk(page)

  // 商品頁加到購物車（數量 2）
  await page.goto(`${FRONT}/products/1004`)
  await expect(page.locator('h3', { hasText: '草莓鮮奶油蛋糕' })).toBeVisible()
  await expect(page.locator('.item-image img')).toHaveJSProperty('complete', true)
  await page.locator('.quantity button', { hasText: '+' }).click()
  await page.getByRole('button', { name: '加到購物車' }).click()

  // 結帳三步驟：選「超商取貨付款」、寫備註、送出
  await page.goto(`${FRONT}/cart`)
  await expect(page.getByText('以下是您選購的商品')).toBeVisible()
  await page.getByRole('button', { name: '下一步' }).click()
  await page.locator('label[for="2"]').first().click()
  await page.getByRole('button', { name: '下一步' }).click()
  await page.locator('#textarea').fill('e2e 測試訂單')
  await page.getByRole('button', { name: '送出' }).click()
  await expect(page.locator('.swal2-title, .swal2-html-container').first()).toBeVisible()
  await expect(page.getByText('訂單送出成功')).toBeVisible()
  await swalOk(page)

  // 訂單列表：新訂單在、金額 = 160×數量 + 60 運費
  await expect(page).toHaveURL(/#\/order$/)
  const row = page.locator('.item', { hasText: '超商取貨付款' }).last()
  await expect(row).toBeVisible()
  const total = (await row.innerText()).match(/NT\$\s*(\d+)/)
  expect(total).not.toBeNull()
  const amount = (Number(total[1]) - 60) / 160
  expect(Number.isInteger(amount) && amount >= 1).toBeTruthy()
  await expect(row.getByText('尚未付款')).toBeVisible()

  // 訂單明細
  await row.getByRole('link').first().click()
  await expect(page).toHaveURL(/#\/order\/\d+$/)
  await expect(page.getByText('草莓鮮奶油蛋糕')).toBeVisible()
  await expect(page.getByText('超商取貨付款')).toBeVisible()
  await page.screenshot({ path: 'test-results/storefront-order-detail.png', fullPage: true })
})
