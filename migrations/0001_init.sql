-- 小閣樓示範資料表；欄位名稱沿用舊版 MongoDB schema，讓 API 回傳格式不變
CREATE TABLE users (
  account TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  access TEXT NOT NULL CHECK (access IN ('user', 'admin'))
);

CREATE TABLE categorys (
  item TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  show INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE products (
  item TEXT PRIMARY KEY,
  class TEXT NOT NULL,
  img TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  subheading TEXT NOT NULL DEFAULT '',
  intro TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  show INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE payments (
  item TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  show INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE pages (
  item TEXT PRIMARY KEY,
  img TEXT NOT NULL DEFAULT '',
  description1 TEXT NOT NULL DEFAULT '',
  description2 TEXT NOT NULL DEFAULT '',
  description3 TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  show INTEGER NOT NULL DEFAULT 1
);

-- products、payment 存下單當下的快照（JSON），之後商品改價或刪除也不影響舊訂單
CREATE TABLE orders (
  item TEXT PRIMARY KEY,
  account TEXT NOT NULL,
  products TEXT NOT NULL,
  payment TEXT NOT NULL,
  remark TEXT NOT NULL DEFAULT '',
  status INTEGER NOT NULL DEFAULT 0 CHECK (status BETWEEN 0 AND 3)
);
CREATE INDEX orders_account ON orders (account);
