// 預設資料：每天清除時、資料庫是空的時候寫入
// 示範帳號是公開的（寫在 README，給看作品集的人登入用），只能動示範資料
export const DEMO_ACCOUNTS = [
  { account: 'demo@miniattic.test', name: '示範顧客', password: 'demo1234', access: 'user' },
  { account: 'admin@miniattic.test', name: '示範店長', password: 'admin1234', access: 'admin' }
]

// item '0' 是前台「全部」分類（Shop.vue 用 nowTag === '0' 顯示全部商品）
export const CATEGORYS = [
  { item: '0', name: '全部 ALL', show: 1 },
  { item: '1', name: '布朗尼', show: 1 },
  { item: '2', name: '蛋糕', show: 1 },
  { item: '3', name: '餅乾', show: 1 }
]

export const PRODUCTS = [
  { item: '1001', class: '1', img: 'brownie-classic.webp', name: '經典濃巧克力布朗尼', subheading: '6 入', intro: '70% 苦甜巧克力，外層微脆、中心濕潤。', price: 320, description: '用 70% 苦甜巧克力和發酵奶油慢慢烤，表面烤出一層薄脆的糖殼，切開中心還是濕潤的。冷藏後口感更紮實，退冰 10 分鐘最好吃。' },
  { item: '1002', class: '1', img: 'brownie-fudge.webp', name: '焦糖淋醬布朗尼', subheading: '4 入', intro: '淋上自煮焦糖巧克力醬，甜而不膩。', price: 380, description: '在經典布朗尼上淋自己熬的焦糖巧克力醬，帶一點海鹽。適合配黑咖啡或無糖紅茶。' },
  { item: '1003', class: '1', img: 'brownie-walnut.webp', name: '核桃黑布朗尼', subheading: '6 入', intro: '烘過的核桃加黑可可，香氣更深。', price: 340, description: '核桃先低溫烘過再拌進麵糊，加入黑可可粉，顏色深、香氣足，咬得到堅果顆粒。' },
  { item: '1004', class: '2', img: 'cake-strawberry.webp', name: '草莓鮮奶油蛋糕', subheading: '單片', intro: '海綿蛋糕夾新鮮草莓與輕盈鮮奶油。', price: 160, description: '每天早上打發的動物性鮮奶油，夾進當季草莓與柔軟的海綿蛋糕，最上面再放一顆整顆草莓。' },
  { item: '1005', class: '2', img: 'cake-raspberry-cheese.webp', name: '覆盆子生乳酪', subheading: '單片', intro: '免烤乳酪蛋糕，淋上覆盆子果醬。', price: 180, description: '奶油乳酪加優格做成的免烤乳酪蛋糕，口感綿密偏清爽，上面是自己熬的覆盆子果醬。' },
  { item: '1006', class: '2', img: 'cake-berry-cheese.webp', name: '莓果重乳酪', subheading: '單片', intro: '濃郁重乳酪，配上滿滿新鮮莓果。', price: 190, description: '低溫水浴烤的重乳酪，乳酪味濃但不乾，上面放紅醋栗、藍莓和覆盆子。' },
  { item: '1007', class: '2', img: 'tart-lemon.webp', name: '檸檬蛋白霜塔', subheading: '單顆', intro: '酸香檸檬凝乳，頂上是烤過的蛋白霜。', price: 150, description: '酥脆塔殼裝滿現擠檸檬做的凝乳，上面擠一圈義式蛋白霜再用噴槍烤出焦色。' },
  { item: '1008', class: '3', img: 'cookie-chocolate-chip.webp', name: '巧克力豆餅乾', subheading: '10 片', intro: '邊緣酥脆、中心微軟的美式餅乾。', price: 260, description: '用黑糖和奶油烤出焦香，邊緣酥脆、中間保留一點軟，每片都放滿巧克力豆。' },
  { item: '1009', class: '3', img: 'cookie-peanut.webp', name: '花生醬巧克力餅乾', subheading: '10 片', intro: '無糖花生醬加巧克力豆，香而不甜。', price: 280, description: '以無糖花生醬取代部分奶油，咬下去先是花生香，再來是巧克力。' },
  { item: '1010', class: '3', img: 'cookie-double-choc.webp', name: '雙倍巧克力軟餅乾', subheading: '8 片', intro: '可可麵團包巧克力塊，像布朗尼的餅乾。', price: 300, description: '可可麵團裡包整塊苦甜巧克力，厚厚一片，口感介於餅乾與布朗尼之間。' }
].map(p => ({ ...p, show: 1 }))

// item '1' 面交付款運費 0：前台購物車預設選它（Cart.vue）
export const PAYMENTS = [
  { item: '1', name: '面交付款', description: '到店面交，當面付款', price: 0, show: 1 },
  { item: '2', name: '超商取貨付款', description: '7-11、全家取貨時付款', price: 60, show: 1 },
  { item: '3', name: '超商代碼繳費・宅配', description: '拿繳費代碼到超商繳費，黑貓宅配', price: 120, show: 1 },
  { item: '4', name: '宅配貨到付款', description: '黑貓宅配，收貨時付現', price: 120, show: 1 }
]

// 首頁區塊：item 名稱是舊前台 Home.vue 與舊後台 pages/home/* 用來篩選的關鍵字
export const PAGES = [
  { item: 'carousel-item-1', img: 'hero-dessert-table-2000.webp', description1: '把一整桌小幸福帶回家', link: '/shop' },
  { item: 'carousel-item-2', img: 'hero-fruit-tarts-2000.webp', description1: '一杯咖啡配一份剛好的甜', link: '/shop' },
  { item: 'intro-title', description1: '最新消息', description2: 'NEWS' },
  { item: 'intro-item-1', img: 'brownie-classic.webp', description1: '招牌布朗尼天天現烤', link: '/products/1001' },
  { item: 'intro-item-2', img: 'cake-berry-cheese.webp', description1: '冬季限定莓果重乳酪', link: '/products/1006' },
  { item: 'intro-item-3', img: 'cookie-chocolate-chip.webp', description1: '餅乾系列全新上架', link: '/shop' },
  { item: 'miniproducts-title', description1: '精選甜點', description2: 'PRODUCTS' },
  { item: 'miniabout-title', description1: '品牌故事', description2: 'STORY' },
  { item: 'miniabout-item-1', img: 'about-tea-table.webp', description1: '小閣樓從老公寓頂樓的一台烤箱開始。我們只做自己每天都想吃的東西：用料簡單、甜度剛好、當天烤當天包。', link: '/about' },
  { item: 'calltoaction-item', img: 'hero-fruit-tarts-960.webp', description1: '第一次訂？從招牌布朗尼開始', description2: '每週三到週日現烤，當天出爐、當天包裝', description3: '去逛逛', link: '/products/1001' },
  { item: 'minirecommend-title', description1: '好評推薦', description2: 'REVIEWS' },
  { item: 'minifooter-item', description1: '這是作品集示範商店，不會真的出貨或收款；所有資料每天凌晨 3 點清回預設。' }
].map(p => ({ img: '', description1: '', description2: '', description3: '', link: '', show: 1, ...p }))

// 示範訂單：編號是下單時間（毫秒），前台用它顯示日期
export const demoOrders = (now = Date.now()) => {
  const day = 24 * 60 * 60 * 1000
  const product = (item, amount) => {
    const p = PRODUCTS.find(e => e.item === item)
    return { item, amount, name: p.name, price: p.price, img: p.img }
  }
  const payment = (item) => {
    const { name, description, price } = PAYMENTS.find(e => e.item === item)
    return { item, name, description, price }
  }
  return [
    { item: String(now - 6 * day), account: 'demo@miniattic.test', products: [product('1001', 2), product('1008', 1)], payment: payment('3'), remark: '', status: 3 },
    { item: String(now - 2 * day), account: 'demo@miniattic.test', products: [product('1004', 2)], payment: payment('2'), remark: '週末前收到更好', status: 1 },
    { item: String(now - 1 * day), account: 'guest@miniattic.test', products: [product('1006', 1), product('1010', 1)], payment: payment('4'), remark: '', status: 2 },
    { item: String(now - 3 * 60 * 60 * 1000), account: 'demo@miniattic.test', products: [product('1007', 3)], payment: payment('1'), remark: '', status: 0 }
  ]
}
