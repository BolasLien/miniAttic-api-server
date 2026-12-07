# 小閣樓 API 資安自我檢查

- 最後審查：2026-11-29（6.1.1 於 2026-12-07 重檢）
- CASA 規格：ADA CASA Specification v2.1.1（2026-06-03），逐條依 Test Guide 的 AL1 判定
- 範圍：`miniAttic-api-server`（Cloudflare Worker + D1）；舊前台 `miniAttic-front-app`、舊後台 `miniAttic-back-app` 只看與 API 互動的部分（顯示後台寫入的文字、token 存放、相依套件）
- 這是自我檢查，不是 ADA 認證；沒有跑 ADA 指定的 DAST（Burp Suite）掃描，需要掃描證據的條目以程式碼與自動測試為證據

## 結論

| 等級 | 數量 | 項目 |
| --- | --- | --- |
| CRITICAL | 0 | |
| HIGH | 0 | |
| MEDIUM | 0 | （MEDIUM-1 舊後台 Quasar 1 漏洞：2026-12-07 升級 Quasar 2 後已清） |
| LOW／INFO | 4 | 公開的示範帳號（1.2.1）、示範店長沒有 MFA（3.3.1）、PBKDF2 次數受平台上限、所有訪客共用一個示範顧客帳號 |

CASA 55 條：符合 34、不符合 2（1.2.1、3.3.1）、不適用 19。CRITICAL／HIGH 為 0。

## 威脅模型（示範站的前提）

- 這是作品集示範站：示範帳號（顧客、店長）公開寫在 README，任何人都能用店長身分改示範資料，這是刻意的設計。
- 不收任何真實個資：註冊關閉（`POST /users` 回 403），訂單只有示範帳號。
- 能被改的只有 D1 裡的示範資料，每天 03:00（台灣時間）由排程整批清回預設（`src/reset.js`），寫入有數量上限與頻率限制。
- 因此要防的是：越權拿到不該有的能力（例如改到 Cloudflare 帳號或其他服務）、把站變成攻擊別人的工具（存放檔案、XSS、開放轉址）、把資源耗盡。

## CASA 逐條判定

證據路徑：`src/` 為本 repo；`front:` 指 `miniAttic-front-app`，`back:` 指 `miniAttic-back-app`；測試名稱指 `test/api.test.mjs` 與 `e2e/*.spec.mjs`。

| 條目 | 判定 | 證據 | 等級 |
| --- | --- | --- | --- |
| 1.1.1 防暴力破解 | 符合 | 自建登入；登入每 IP 每分鐘 10 次（`wrangler.jsonc` LOGIN_LIMITER、`src/routes/account.js:8`）；PBKDF2 讓每次嘗試有成本；測試「登入有頻率限制」實測第 11 次回 429 | |
| 1.1.2 系統產生的初始密碼 | 不適用 | 沒有系統產生密碼或啟用碼 | |
| 1.1.3 密碼雜湊 | 符合 | PBKDF2-SHA256、每帳號 16 bytes 隨機 salt、100,000 次（`src/auth.js:6`、`:74`）；比對用固定時間比較（`src/auth.js:81`）。次數低於 OWASP 建議見 LOW-3 | |
| 1.2.1 公開介面不能有預設帳密 | 不符合 | 示範帳號的帳密刻意公開（`src/seed.js:3`、README）；店長只能改示範資料，每天清除，見 LOW-1 | LOW |
| 1.3.1～1.3.4 Out-of-band 驗證碼 | 不適用 | 沒有簡訊、Email 驗證碼 | |
| 2.1.1 URL 不帶密碼或 token | 符合 | token 只放 `Authorization: Bearer` 標頭（`src/auth.js:35`）；API 不讀 query string | |
| 2.2.1 登出讓 session 失效 | 符合 | 沒有伺服器端有狀態的 session 或 refresh token；登出時前台、後台清掉存放的 token（front:`src/store/index.js:125`、back:`src/store/mutations.js:7`）；token 本身 30 分鐘到期（2.2.3） | |
| 2.2.2 改密碼後終止其他 session | 不適用 | 沒有改密碼、重設密碼功能 | |
| 2.2.3 無法撤銷的 token 24 小時內到期 | 符合 | JWT `exp` = 簽發後 30 分鐘（`src/auth.js:5`）；過期 token 回 401（測試「權限…過期 token 被擋」） | |
| 2.3.1／2.3.2 Cookie Secure／HttpOnly | 不適用 | 不用 cookie 存 session | |
| 2.3.3 用 session token 而非固定金鑰 | 符合 | 每次登入簽發新的 JWT（`src/routes/account.js:16`） | |
| 2.3.4 無狀態 token 防竄改 | 符合 | HS256 簽章、固定演算法（拒絕 `alg: none` 等，`src/auth.js:47`）、WebCrypto 驗章（`:52`）、密鑰少於 32 字直接失敗（`:17`）；測試驗證竄改 payload 與 `alg: none` 都回 400 | |
| 2.4.1 敏感操作需要完整登入 | 不適用 | 沒有帳號修改或金流等敏感交易；後台寫入都要店長 token（3.1.1） | |
| 3.1.1 最小權限、在伺服器端檢查 | 符合 | 所有寫入 API 呼叫 `requireAdmin`，下單與查訂單呼叫 `requireUser`（`src/routes/*.js` 共 16 處）；舊版任何登入者都能改商品，已修正；測試「顧客不能改商品 403」 | |
| 3.1.2 權限資料不能被使用者改 | 符合 | 身分與權限只來自簽章過的 token（`src/auth.js:57`～`:59`）；改訂單只收 `status`、`remark`，送整筆訂單也不會改帳號或金額（`src/routes/orders.js:94`；測試「訂單…」） | |
| 3.1.3 存取控制失敗時拒絕 | 符合 | 驗證失敗一律拋錯、統一回錯誤（`src/http.js:22`）；密鑰缺失時拋錯而非放行 | |
| 3.1.4 防 IDOR | 符合 | 顧客查訂單、看明細都加 `account = ?`（`src/routes/orders.js:69`、`:83`）；測試驗證看別人的訂單回 404 | |
| 3.1.5 CSRF | 符合 | 不用 cookie，身分只來自前端主動帶的 Authorization 標頭，瀏覽器跨站請求不會自動帶上；寫入要 `application/json` 或 multipart 且必須帶 token。未跑 ADA DAST 掃描 | |
| 3.1.6 目錄列表 | 符合 | 靜態檔只開 `public/`，不列目錄；`/image/:item` 只回白名單內的檔名（`src/routes/images.js:31`；測試 `..%2Fwrangler.jsonc` 回 404） | |
| 3.2.1／3.2.2 OAuth | 不適用 | 沒有 OAuth | |
| 3.3.1 管理介面 MFA | 不符合 | 示範店長帳號刻意公開、沒有 MFA；見 LOW-2 | LOW |
| 4.1.1 全程 TLS | 符合 | 非 HTTPS 請求回 403（`src/index.js:38`，本機以 `--var LOCAL_DEV:false` 實測回「請使用 HTTPS」；部署後 `http://miniattic-api.bolaslien.com/webdata` 實測回 403）；網域走 Cloudflare 憑證 | |
| 4.1.2 可信任的憑證 | 符合 | 對外只有 Cloudflare 管理的憑證；Worker 沒有對外連線（只用 D1、靜態檔 binding） | |
| 4.1.3 沒有弱加密 | 符合 | SHA-256 HMAC、PBKDF2-SHA256；舊版的 MD5 密碼已移除 | |
| 4.1.4 加密模組安全失敗 | 符合 | 驗章例外一律當成無效 token（`src/auth.js:51`～`:56`）；沒有對稱式加解密，不會有 padding oracle | |
| 5.1.1 HTTP 參數汙染 | 符合 | 不讀 query string，只讀 JSON body 與路徑參數；路徑參數有格式檢查（`src/validate.js:4`） | |
| 5.1.2 轉址限制 | 符合 | API 沒有轉址；首頁連結只能是站內路徑，`javascript:`、`//evil` 會被擋（`src/validate.js:39`；測試「連結只能填站內路徑」） | |
| 5.1.3 不用 eval | 符合 | 全專案沒有 `eval`、`new Function` | |
| 5.1.4 樣板注入 | 符合 | API 只回 JSON，沒有伺服器端樣板 | |
| 5.1.5 SSRF | 符合 | 沒有依使用者輸入對外連線；`/image/:item` 只讀自己的靜態檔白名單 | |
| 5.1.6 XML／XPath 注入 | 不適用 | 不處理 XML | |
| 5.1.7 XSS | 符合 | 舊前台、舊後台都用 Vue `{{ }}` 顯示 API 資料（會跳脫），前台唯一的 `v-html`（front:`src/views/News.vue:23`）只顯示寫死的文字；圖片網址只能是伺服器指定的檔名；API 回應帶 `nosniff` 與 `default-src 'none'` CSP（`src/http.js:10`）。e2e「店長…」把 `<img onerror>`、`<script>` 寫進商品名稱與首頁，前台只當文字顯示、腳本沒有執行（`window.__xss` 為 undefined） | |
| 5.1.8 資料庫注入 | 符合 | 所有值都用 D1 參數綁定；表名、欄位名來自程式內白名單（`src/db.js`） | |
| 5.1.9 OS 指令注入 | 符合 | Worker 沒有 shell，也不執行外部指令 | |
| 5.1.10 檔案引入 | 符合 | 圖片檔名白名單與別名表（`src/routes/images.js:8`、`:17`），不組檔案路徑 | |
| 5.2.1 惡意上傳 | 符合 | 上傳要店長 token、要 Content-Length、限 1MB、限 `image/*`；檔案不保存，只換成現有示範圖片（`src/routes/images.js:43`～`:75`；測試「上傳圖片」） | |
| 6.1.1 沒有已知漏洞的元件 | 符合 | 本 repo `npm audit` 0 個。2026-12-07 升級後 `npm audit --omit=dev`：舊前台 high／critical 0（axios 1.22、vuex-persistedstate 4.1、node-fetch 2.7，剩 vue 2 的 6 個 low，可利用性見「相依套件」）；舊後台升級 Quasar 2.36（Vue 3.5、vue-router 5、vuex 4.1，打包改用 `@quasar/app-vite` 3.10）後 0 個漏洞（原 quasar 1 的 GHSA-3r53-75j5-3g7j 已清，見 MEDIUM-1）。升級後 e2e 兩支通過 | |
| 6.2.1 正式環境不開除錯 | 符合 | 錯誤只回「伺服器錯誤」（`src/http.js:29`）；`/__scheduled` 只在本機 `wrangler dev --test-scheduled` 存在；`workers_dev`、`preview_urls` 關閉 | |
| 6.3.1 不用 Origin 做存取控制 | 符合 | CORS 白名單只控制瀏覽器能不能讀回應（`src/http.js:51`）；權限只看 token | |
| 6.4.1 子網域接管 | 符合 | 用 Workers Custom Domain（`wrangler.jsonc` routes），DNS 記錄由 Cloudflare 建立並綁在 Worker；前台、後台不再指向 `miniattic.herokuapp.com`（已重新發布）；部署後 `*.workers.dev` 網址回 404 | |
| 6.5.1 不記錄帳密 | 符合 | 只記例外名稱與訊息，不記 request body 或標頭（`src/http.js:29`） | |
| 6.6.1 登出清除瀏覽器儲存 | 符合 | 登出時前台、後台都把 localStorage（vuex-persistedstate）裡的 token、使用者清空（同 2.2.1）；購物車不是機密資料 | |
| 6.7.1 伺服器密鑰安全存放 | 符合 | `JWT_KEY` 用 `wrangler secret`；本機 `.dev.vars` 在 `.gitignore`；gitleaks 掃三個 repo 的 git 歷史與本 repo 原始碼：no leaks found | |
| 7.1.1～7.3.2 Webhook | 不適用 | 沒有 webhook | |

## OWASP 審查

### API Security Top 10（api-security-review）

API 清單：`GET /webdata`、`/products`、`/categorys`、`/payments`、`/pages`、`/pages/:condition`、`/image/:item`、`/heartbeat`（公開）；`POST /login`、`DELETE /login`、`POST /users`（固定回 403）；`POST /orders`、`GET /orders`、`GET /orders/:item`（顧客）；其餘 `POST`／`PATCH`／`DELETE` 與 `POST /img/:item`（店長）。舊後台呼叫的 `POST /back/orders` 舊版就不存在，畫面上的按鈕也是註解掉的，維持 404。

| 風險 | 判定 | 說明 |
| --- | --- | --- |
| API1 BOLA | 通過 | 訂單依 token 帳號過濾（CASA 3.1.4） |
| API2 Broken Authentication | 通過 | 見 CASA 1.1、2.3；示範帳號公開是設計（LOW-1） |
| API3 BOPA | 通過 | 每個寫入 API 只收白名單欄位並檢查型別長度（`src/validate.js`）；訂單價格、品名、運費以資料庫為準，前端送的價格會被忽略（測試「價格以伺服器為準」）；顧客的訂單回應不含帳號 |
| API4 資源耗用 | 通過 | 讀取每 IP 每分鐘 600 次、寫入 60 次、登入 10 次；JSON body 32KB；上傳 1MB；商品 60、分類 20、付款 20、訂單 300 筆上限；每天清除 |
| API5 BFLA | 通過 | 寫入全部 `requireAdmin`（CASA 3.1.1） |
| API6 商業流程濫用 | LOW | 訂單上限是全站共用，有人可以在一天內把 300 筆塞滿，之後當天其他訪客會看到「示範資料已達上限」；隔天清除。見 LOW-4 |
| API7 SSRF | 通過 | 沒有對外連線 |
| API8 設定錯誤 | 通過 | CORS 精準白名單（舊版只要網址含 `github` 就放行，已修正）；錯誤不洩漏細節；安全標頭 |
| API9 盤點 | 通過 | 路由集中在 `src/routes/*.js`；舊版沒實作的 `GET/PATCH/DELETE /users` 回 404／405 |
| API10 不安全的外部資料 | 通過 | 不消費外部 API；不解析 XML |

### Web（web-security-review，OWASP Top 10 2021）

- A01 存取控制、A07 驗證：同 CASA 第 1～3 章。
- A03 注入：SQL 參數綁定；XSS 以 e2e 實測（CASA 5.1.7）。
- A05 設定：HTTPS only、安全標頭、`workers_dev` 關閉。
- A06 元件：見 MEDIUM-1（已修）。
- A08 完整性：沒有反序列化使用者資料；D1 裡的 JSON 只由伺服器寫入。
- A09 記錄：開啟 Workers Observability，不記錄敏感資料。

### Secrets（secrets-scan）

gitleaks 8：`miniAttic-api-server`、`miniAttic-front-app`、`miniAttic-back-app` 三個 repo 的完整 git 歷史，加上本 repo 的 `src`、`test`、`e2e`、`public`、`migrations`、設定檔與文件，皆為 no leaks found。舊 api-server 的 `.env` 從未進 git。

### 相依套件（sca-audit）

- 本 repo：只有 devDependencies（`wrangler`、`@playwright/test`），`npm audit` 0 個漏洞；Worker 執行時沒有第三方套件。
- 舊前台（`npm audit --omit=dev`）：axios 0.19（high）、follow-redirects（high）、node-fetch（high）、shvl（critical）、vue 2（low）。
- 舊後台（升級 `@quasar/app` 2.4.4 後的副本）：axios 0.18（high）、follow-redirects（high）、quasar 1（critical）、shvl（critical）、vue／vuex（low）。
- 舊後台 2026-12-07 升級 Quasar 2.36（Vue 3）後，`npm audit --omit=dev`：0 個漏洞。
- 可利用性（逐一檢查後判定，不擋上線）：axios 的 SSRF、proxy、follow-redirects 問題只發生在 Node.js 轉接器，瀏覽器用 XHR；axios 的原型汙染 gadget 需要另一個原型汙染來源；XSRF token 外洩需要 XSRF cookie（本站沒有）。shvl 只被 vuex-persistedstate 用固定路徑讀寫同網域的 localStorage，攻擊者控制不了路徑。quasar `extend()` 原型汙染：兩個前端都沒有呼叫 `extend` 處理 API 資料；其餘 quasar 漏洞只影響 SSR 或 iOS SafariViewController，後台是 SPA。node-fetch 來自 bootstrap-vue 的安裝期贊助訊息套件，不會打包進網站。vue 的 ReDoS 只在執行期編譯樣板時觸發，正式打包已預先編譯。

## 發現與處理

| 編號 | 等級 | 內容 | 處理 |
| --- | --- | --- | --- |
| MEDIUM-1 | MEDIUM（已修） | 舊後台的 Quasar 1 有已知漏洞（CASA 6.1.1），目前沒有可利用路徑：後台是 SPA，沒有 SSR、沒有 Cordova，後台程式沒有直接呼叫 `extend()`、`openURL()` | axios、vuex-persistedstate 已升級（NX-297）；2026-12-07 升級 Quasar 2（NX-322），舊後台 `npm audit --omit=dev` 0 個漏洞，e2e 兩支通過 |
| LOW-1 | LOW | 公開的示範帳號（CASA 1.2.1） | 設計如此；店長權限只涵蓋示範資料、每天清除、有頻率與數量上限。開票記錄 |
| LOW-2 | LOW | 示範店長沒有 MFA（CASA 3.3.1） | 同上；Cloudflare 帳號本身不受影響 |
| LOW-3 | INFO | PBKDF2 100,000 次低於 OWASP 建議的 600,000 次（Workers 上限 100,000） | 資料庫只有兩組公開的示範密碼，沒有真實密碼；開票記錄 |
| LOW-4 | LOW | 所有訪客共用一個示範顧客帳號，看得到彼此的示範訂單與備註；訂單上限可被一天內塞滿 | 示範站不收個資、每天清除；開票記錄，之後可改成每個訪客一個臨時帳號 |
