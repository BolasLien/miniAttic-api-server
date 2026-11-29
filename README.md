# 小閣樓網路商店：API

小閣樓是三個 repo 組成的全端作品：

| 部分 | GitHub | 線上網址 |
| --- | --- | --- |
| 前台（Vue 2 + Bootstrap-Vue） | [miniAttic-front-app](https://github.com/BolasLien/miniAttic-front-app) | <https://bolaslien.github.io/miniAttic-front-app/> |
| 後台管理系統（Quasar） | [miniAttic-back-app](https://github.com/BolasLien/miniAttic-back-app) | <https://bolaslien.github.io/miniAttic-back-app/> |
| API（本 repo，Cloudflare Worker + D1） | [miniAttic-api-server](https://github.com/BolasLien/miniAttic-api-server) | <https://miniattic-api.bolaslien.com> |

## 示範帳號

這是作品集示範站，不收任何真實個資，也不開放註冊。請用下面的公開帳號登入：

| 用途 | 帳號 | 密碼 |
| --- | --- | --- |
| 前台顧客（下單、查訂單） | `demo@miniattic.test` | `demo1234` |
| 後台店長（管理商品、分類、付款方式、訂單、首頁內容） | `admin@miniattic.test` | `admin1234` |

後台改的東西會存起來、前台看得到；所有資料每天凌晨 3 點（台灣時間）清回預設。

## 架構

- Cloudflare Workers + D1（SQLite），不依賴其他平台
- API 網址與回傳格式沿用舊版（保留在 git tag `v1-express-mongodb`），舊前台、舊後台只換 API 網址
- 每天排程（`wrangler.jsonc` 的 `triggers.crons`）把資料清回 `src/seed.js` 的預設內容
- 後台上傳圖片不保存檔案，改成換一張現有的示範圖片（避免公開網址被拿來放檔案）
- 圖片來源與授權見 [ASSETS.md](ASSETS.md)

| 路徑 | 說明 |
| --- | --- |
| `src/index.js` | 路由、CORS、每日清除排程 |
| `src/routes/` | 各 API：`account`（登入、心跳）、`catalog`（商品、分類、付款、`/webdata`）、`pages`、`orders`、`images` |
| `src/auth.js` | 密碼雜湊（PBKDF2）與登入 token（HS256 JWT，30 分鐘） |
| `src/seed.js`、`src/reset.js` | 預設資料與清除 |
| `migrations/` | D1 資料表 |

## 本機開發

需要 Node.js 22。

```sh
npm install
# 本機密鑰（不進 git）
printf "JWT_KEY=%s\nLOCAL_DEV=true\n" "$(openssl rand -hex 32)" > .dev.vars
npm run db:migrate:local
npm run dev            # http://localhost:8787
```

手動清回預設資料：`curl "http://localhost:8787/__scheduled?cron=0+19+*+*+*"`（只有本機 `wrangler dev --test-scheduled` 有這個網址）。

前台、後台的開發模式預設就接 `http://localhost:8787`。

## 測試

```sh
npm test                                  # API 測試（自動啟動本機 Worker）
./e2e/build-apps.sh && npm run e2e        # 端到端：打包舊前台、舊後台，用瀏覽器走完顧客與店長流程（會錄影）
npx playwright test -c playwright.public.config.mjs  # 部署後：用公開網址走一次顧客與店長流程（店長的修改會在最後改回預設）
```

## 部署

```sh
npx wrangler secret put JWT_KEY   # 第一次：輸入 32 字以上的隨機字串
npm run deploy                    # 部署到 miniattic-api.bolaslien.com，再套用 D1 migration
```

D1 資料庫 `miniattic` 已建立（id 在 `wrangler.jsonc`）。資料庫是空的時候，第一個請求會自動寫入預設資料。
