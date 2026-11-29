// D1 小工具：表名與欄位都是程式內寫死的白名單，值一律用參數綁定
import { HttpError } from './http.js'

export const all = async (db, sql, ...params) => (await db.prepare(sql).bind(...params).all()).results

export const first = (db, sql, ...params) => db.prepare(sql).bind(...params).first()

export const count = async (db, table) => (await db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n

export const updateByItem = async (db, table, item, fields) => {
  const keys = Object.keys(fields)
  if (keys.length === 0) throw new HttpError(400, '沒有要更新的資料')
  const result = await db.prepare(`UPDATE ${table} SET ${keys.map(k => `${k} = ?`).join(', ')} WHERE item = ?`)
    .bind(...keys.map(k => fields[k]), item).run()
  if (result.meta.changes === 0) throw new HttpError(404, '沒有這個東西')
}

export const deleteByItem = async (db, table, item) => {
  const row = await first(db, `DELETE FROM ${table} WHERE item = ? RETURNING *`, item)
  if (!row) throw new HttpError(404, '沒有這個東西')
  return row
}

export const insertRow = async (db, table, row, duplicateMessage = '編號重複') => {
  const keys = Object.keys(row)
  try {
    await db.prepare(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`)
      .bind(...keys.map(k => row[k])).run()
  } catch (error) {
    if (String(error && error.message).includes('UNIQUE')) throw new HttpError(400, duplicateMessage)
    throw error
  }
}

// 示範站的寫入上限，避免公開網址被灌爆
export const ensureBelow = async (db, table, max) => {
  if (await count(db, table) >= max) throw new HttpError(400, '示範資料已達上限，每天凌晨 3 點會清回預設資料')
}

export const toBool = (n) => n === 1 || n === true
