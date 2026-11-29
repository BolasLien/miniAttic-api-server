// 首頁內容（輪播、最新消息、品牌故事…）
import { ok, readJson } from '../http.js'
import { requireAdmin } from '../auth.js'
import { all, updateByItem } from '../db.js'
import * as v from '../validate.js'
import { pageOut } from './catalog.js'

const getPages = async ({ env }) => ok({
  message: '資料查詢成功',
  datas: (await all(env.DB, 'SELECT * FROM pages ORDER BY rowid')).map(pageOut)
})

// 舊版用 $regex 比對 item；這裡改成單純的「包含」比對，不讓使用者輸入變成查詢語法
const getPagesCondition = async ({ env, params }) => {
  const condition = v.id(params.condition, '查詢條件')
  const datas = (await all(env.DB, 'SELECT * FROM pages ORDER BY rowid'))
    .filter(p => p.item.includes(condition))
    .map(pageOut)
  return ok({ message: '資料查詢成功', datas })
}

const updatePage = async ({ request, env, params }) => {
  await requireAdmin(request, env)
  const body = await readJson(request)
  await updateByItem(env.DB, 'pages', v.id(params.item, '頁面編號'), v.defined({
    show: v.bool(body.show),
    description1: v.text(body.description1, '內容一', 200),
    description2: v.text(body.description2, '內容二', 200),
    description3: v.text(body.description3, '內容三', 200),
    link: v.link(body.link)
  }))
  return ok({ message: '資料更新成功' })
}

export default [
  ['GET', '/pages', getPages],
  ['GET', '/pages/:condition', getPagesCondition],
  ['PATCH', '/pages/:item', updatePage]
]
