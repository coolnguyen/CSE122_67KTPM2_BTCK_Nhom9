// ==========================================================================
// js/common.js - MenuMind Core Runtime, State Store & Real-Time Sync Engine
// ==========================================================================

const ROOT = document.body.dataset.root || '.';
const PAGE = document.body.dataset.page || 'home';
const pageTitle = document.body.dataset.title || 'MenuMind';

const fallbackData = {"menuItems": [{"id": "m01", "name": "Cá hồi áp chảo sốt chanh", "category": "Món chính", "price": 189000, "time": 18, "spicy": 0, "vegetarian": false, "available": true, "rating": 4.9, "orders": 128, "emoji": "🐟", "image": "assets/images/menu/m01.jpg", "description": "Cá hồi áp chảo da giòn, sốt chanh bơ, rau xanh và khoai nghiền.", "tags": ["giàu đạm", "bán chạy"]}, {"id": "m02", "name": "Sườn bò nướng sốt tiêu", "category": "Món chính", "price": 219000, "time": 20, "spicy": 1, "vegetarian": false, "available": true, "rating": 4.8, "orders": 102, "emoji": "🥩", "image": "assets/images/menu/m02.jpg", "description": "Sườn bò nướng mềm, sốt tiêu đen, cà chua và rau củ theo mùa.", "tags": ["đậm vị", "bán chạy"]}, {"id": "m03", "name": "Salad vườn sốt chanh", "category": "Khai vị", "price": 89000, "time": 9, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.7, "orders": 88, "emoji": "🥗", "image": "assets/images/menu/m03.jpg", "description": "Xà lách non, cà chua bi, bánh mì giòn và sốt chanh mật ong.", "tags": ["tươi mát", "ít calo"]}, {"id": "m04", "name": "Salad ngũ sắc hạt điều", "category": "Món chay", "price": 99000, "time": 10, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.8, "orders": 76, "emoji": "🥗", "image": "assets/images/menu/m04.jpg", "description": "Rau xanh, bơ, đậu gà, củ quả giòn và sốt mè rang nhà làm.", "tags": ["thuần chay", "nhiều chất xơ"]}, {"id": "m05", "name": "Mì xào tôm kiểu Thái", "category": "Món chính", "price": 139000, "time": 14, "spicy": 1, "vegetarian": false, "available": true, "rating": 4.7, "orders": 94, "emoji": "🍜", "image": "assets/images/menu/m05.jpg", "description": "Mì xào dai mềm, tôm tươi, giá hẹ và sốt me chua ngọt.", "tags": ["hải sản", "hơi cay"]}, {"id": "m06", "name": "Cà ri gà kem dừa", "category": "Món chính", "price": 149000, "time": 17, "spicy": 2, "vegetarian": false, "available": true, "rating": 4.6, "orders": 61, "emoji": "🍛", "image": "assets/images/menu/m06.jpg", "description": "Gà mềm nấu cà ri, nước cốt dừa, khoai củ và gia vị ấm.", "tags": ["thơm béo", "cay vừa"]}, {"id": "m07", "name": "Brownie kem vani", "category": "Tráng miệng", "price": 69000, "time": 7, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.9, "orders": 143, "emoji": "🍨", "image": "assets/images/menu/m07.jpg", "description": "Brownie chocolate ấm dùng cùng kem vani và sốt caramel.", "tags": ["ngọt dịu", "dùng nóng"]}, {"id": "m08", "name": "Trà đào cam sả", "category": "Đồ uống", "price": 49000, "time": 4, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.6, "orders": 112, "emoji": "🍹", "image": "assets/images/menu/m08.jpg", "description": "Trà đen, đào miếng, cam vàng và sả tươi, phục vụ lạnh.", "tags": ["không cồn", "thanh mát"]}, {"id": "m09", "name": "Bánh xếp rau củ chiên giòn", "category": "Khai vị", "price": 79000, "time": 9, "spicy": 1, "vegetarian": true, "available": true, "rating": 4.6, "orders": 67, "emoji": "🥟", "image": "assets/images/menu/m09.jpg", "description": "Bánh xếp nhân rau củ, vỏ giòn nhẹ, dùng cùng sốt me cay.", "tags": ["món chay", "giòn ngon"]}, {"id": "m10", "name": "Mì xào nấm rau củ", "category": "Món chay", "price": 109000, "time": 12, "spicy": 1, "vegetarian": true, "available": true, "rating": 4.7, "orders": 81, "emoji": "🍝", "image": "assets/images/menu/m10.jpg", "description": "Mì trứng xào nấm, cải thìa và rau củ với nước tương ít mặn.", "tags": ["món chay", "nhanh"]}, {"id": "m11", "name": "Cơm chiên Dương Châu", "category": "Món chính", "price": 119000, "time": 12, "spicy": 0, "vegetarian": false, "available": true, "rating": 4.8, "orders": 136, "emoji": "🍚", "image": "assets/images/menu/m11.jpg", "description": "Cơm chiên tơi hạt cùng tôm, trứng, rau củ và hành lá.", "tags": ["phổ biến", "không cay"]}, {"id": "m12", "name": "Sushi cá hồi cuộn bơ", "category": "Món chính", "price": 169000, "time": 16, "spicy": 0, "vegetarian": false, "available": true, "rating": 4.9, "orders": 97, "emoji": "🍣", "image": "assets/images/menu/m12.jpg", "description": "Cá hồi tươi, bơ, cơm giấm và rong biển, dùng cùng gừng hồng.", "tags": ["hải sản", "tươi sống"]}, {"id": "m13", "name": "Pizza gà nướng nấm", "category": "Món chính", "price": 179000, "time": 19, "spicy": 0, "vegetarian": false, "available": true, "rating": 4.7, "orders": 79, "emoji": "🍕", "image": "assets/images/menu/m13.jpg", "description": "Đế bánh mỏng giòn, gà nướng, nấm, hành tím và phô mai mozzarella.", "tags": ["chia sẻ", "phô mai"]}, {"id": "m14", "name": "Spaghetti hải sản", "category": "Món chính", "price": 159000, "time": 17, "spicy": 1, "vegetarian": false, "available": true, "rating": 4.8, "orders": 91, "emoji": "🍝", "image": "assets/images/menu/m14.jpg", "description": "Mì Ý sốt cà chua, tôm, mực, cà chua bi và thảo mộc.", "tags": ["hải sản", "kiểu Ý"]}, {"id": "m15", "name": "Cơm gạo lứt ức gà", "category": "Món chính", "price": 129000, "time": 14, "spicy": 0, "vegetarian": false, "available": true, "rating": 4.6, "orders": 64, "emoji": "🥙", "image": "assets/images/menu/m15.jpg", "description": "Gạo lứt, ức gà nướng, cà chua, rau xanh và sốt sữa chua.", "tags": ["eat clean", "giàu đạm"]}, {"id": "m16", "name": "Bánh mì bơ trứng lòng đào", "category": "Bữa sáng", "price": 79000, "time": 8, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.7, "orders": 73, "emoji": "🍳", "image": "assets/images/menu/m16.jpg", "description": "Bánh mì nướng, bơ nghiền, trứng lòng đào và xà lách non.", "tags": ["bữa sáng", "nhanh"]}, {"id": "m17", "name": "Pancake dâu việt quất", "category": "Tráng miệng", "price": 79000, "time": 10, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.8, "orders": 105, "emoji": "🥞", "image": "assets/images/menu/m17.jpg", "description": "Pancake mềm, dâu tươi, việt quất, chuối và mật ong.", "tags": ["trái cây", "ngọt dịu"]}, {"id": "m18", "name": "Cà phê latte", "category": "Đồ uống", "price": 45000, "time": 5, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.8, "orders": 151, "emoji": "☕", "image": "assets/images/menu/m18.jpg", "description": "Espresso rang vừa hòa cùng sữa tươi đánh nóng mịn.", "tags": ["cà phê", "phục vụ nóng"]}, {"id": "m19", "name": "Mocktail chanh dây", "category": "Đồ uống", "price": 59000, "time": 5, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.5, "orders": 58, "emoji": "🍸", "image": "assets/images/menu/m19.jpg", "description": "Chanh dây, cam, soda và syrup thảo mộc, hoàn toàn không cồn.", "tags": ["không cồn", "chua ngọt"]}, {"id": "m20", "name": "Bánh kem phúc bồn tử", "category": "Tráng miệng", "price": 75000, "time": 6, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.8, "orders": 86, "emoji": "🍰", "image": "assets/images/menu/m20.jpg", "description": "Cốt bánh vani mềm, kem sữa nhẹ và phúc bồn tử tươi.", "tags": ["trái cây", "bán chạy"]}, {"id": "m21", "name": "Salad đậu hũ sốt mè", "category": "Món chay", "price": 109000, "time": 11, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.7, "orders": 69, "emoji": "🥗", "image": "assets/images/menu/m21.jpg", "description": "Đậu hũ áp chảo, bắp, bơ, bắp cải tím và sốt mè rang.", "tags": ["thuần chay", "giàu đạm"]}, {"id": "m22", "name": "Ravioli nấm sốt kem", "category": "Món chay", "price": 139000, "time": 15, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.6, "orders": 43, "emoji": "🍝", "image": "assets/images/menu/m22.jpg", "description": "Pasta nhân nấm, sốt kem thảo mộc và phô mai parmesan.", "tags": ["kiểu Ý", "thơm béo"]}, {"id": "m23", "name": "Soda dâu chanh", "category": "Đồ uống", "price": 49000, "time": 4, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.7, "orders": 93, "emoji": "🥤", "image": "assets/images/menu/m23.jpg", "description": "Dâu tươi, chanh xanh, bạc hà và soda mát lạnh.", "tags": ["không cồn", "trái cây"]}, {"id": "m24", "name": "Salad phô mai rau củ", "category": "Khai vị", "price": 119000, "time": 11, "spicy": 0, "vegetarian": true, "available": true, "rating": 4.7, "orders": 74, "emoji": "🥗", "image": "assets/images/menu/m24.jpg", "description": "Xà lách romaine, dưa leo, phô mai, cà chua và sốt thảo mộc.", "tags": ["món chay", "tươi mát"]}], "orders": [{"id": "MM-2410", "table": "B04", "createdAt": "18:42", "status": "new", "priority": false, "wait": 6, "subtotal": 367000, "serviceFee": 18350, "total": 385350, "items": [{"menuId": "m03", "qty": 1, "unitPrice": 89000, "done": false}, {"menuId": "m05", "qty": 2, "unitPrice": 139000, "done": false}], "note": "Một phần mì không hành"}, {"id": "MM-2409", "table": "A02", "createdAt": "18:35", "status": "cooking", "priority": true, "wait": 13, "subtotal": 516000, "serviceFee": 25800, "total": 541800, "items": [{"menuId": "m01", "qty": 2, "unitPrice": 189000, "done": true}, {"menuId": "m07", "qty": 2, "unitPrice": 69000, "done": false}], "note": "Cá hồi chín vừa"}, {"id": "MM-2408", "table": "C01", "createdAt": "18:31", "status": "cooking", "priority": false, "wait": 17, "subtotal": 318000, "serviceFee": 15900, "total": 333900, "items": [{"menuId": "m02", "qty": 1, "unitPrice": 219000, "done": false}, {"menuId": "m04", "qty": 1, "unitPrice": 99000, "done": true}], "note": "Dị ứng đậu phộng"}, {"id": "MM-2407", "table": "A06", "createdAt": "18:24", "status": "ready", "priority": true, "wait": 23, "subtotal": 417000, "serviceFee": 20850, "total": 437850, "items": [{"menuId": "m05", "qty": 3, "unitPrice": 139000, "done": true}], "note": "Mang món cùng lúc"}, {"id": "MM-2406", "table": "B02", "createdAt": "18:18", "status": "served", "priority": false, "wait": 26, "subtotal": 367000, "serviceFee": 18350, "total": 385350, "items": [{"menuId": "m06", "qty": 2, "unitPrice": 149000, "done": true}, {"menuId": "m07", "qty": 1, "unitPrice": 69000, "done": true}], "note": ""}, {"id": "MM-2405", "table": "S01", "createdAt": "18:08", "status": "cancelled", "priority": false, "wait": 8, "subtotal": 219000, "serviceFee": 10950, "total": 229950, "items": [{"menuId": "m02", "qty": 1, "unitPrice": 219000, "done": false}], "note": "Khách đổi lịch"}], "tables": [{"id": "A01", "zone": "Cửa sổ", "seats": 2, "status": "available"}, {"id": "A02", "zone": "Cửa sổ", "seats": 4, "status": "occupied"}, {"id": "A03", "zone": "Cửa sổ", "seats": 4, "status": "reserved"}, {"id": "A04", "zone": "Cửa sổ", "seats": 2, "status": "available"}, {"id": "A05", "zone": "Cửa sổ", "seats": 6, "status": "cleaning"}, {"id": "A06", "zone": "Cửa sổ", "seats": 4, "status": "occupied"}, {"id": "B01", "zone": "Vườn", "seats": 4, "status": "available"}, {"id": "B02", "zone": "Vườn", "seats": 6, "status": "occupied"}, {"id": "B03", "zone": "Vườn", "seats": 2, "status": "available"}, {"id": "B04", "zone": "Vườn", "seats": 4, "status": "occupied"}, {"id": "C01", "zone": "Riêng", "seats": 8, "status": "occupied"}, {"id": "S01", "zone": "Quầy", "seats": 1, "status": "available"}], "feedback": [{"id": "f01", "table": "A02", "rating": 5, "text": "Cá hồi áp chảo rất tươi và ngon, nhân viên phục vụ tận tình chu đáo.", "theme": "Hương vị món", "status": "new", "createdAt": "2026-10-27T11:20:00Z"}, {"id": "f02", "table": "C01", "rating": 3, "text": "Món ăn ngon vừa miệng nhưng khung giờ tối chờ món chính hơi lâu (khoảng 25 phút).", "theme": "Thời gian chờ", "status": "new", "createdAt": "2026-10-27T11:45:00Z"}, {"id": "f03", "table": "B02", "rating": 5, "text": "Không gian sân vườn thoáng đãng, các món chay phong phú và thanh đạm.", "theme": "Không gian", "status": "replied", "reply": "MenuMind xin chân thành cảm ơn quý khách! Rất vui vì quý khách đã có trải nghiệm thư thái tại sân vườn nhà hàng.", "repliedAt": "2026-10-26T20:15:00Z", "createdAt": "2026-10-26T19:50:00Z"}, {"id": "f04", "table": "A06", "rating": 4, "text": "Mì xào hải sản đậm đà, tôm tươi nhưng hơi cay so với khẩu vị trẻ nhỏ.", "theme": "Khẩu vị", "status": "new", "createdAt": "2026-10-27T12:10:00Z"}, {"id": "f05", "table": "B04", "rating": 2, "text": "Bàn ngoài vườn phải nhắc nhân viên 2 lần mới có thêm nước lọc và khăn lạnh.", "theme": "Thái độ phục vụ", "status": "new", "createdAt": "2026-10-27T12:30:00Z"}, {"id": "f06", "table": "A01", "rating": 5, "text": "Salad vườn rất giòn và sốt chanh mật ong đặc biệt, chắc chắn sẽ quay lại!", "theme": "Hương vị món", "status": "replied", "reply": "MenuMind cảm ơn quý khách rất nhiều! Hẹn gặp lại quý khách trong những bữa ăn sắp tới nhé!", "repliedAt": "2026-10-26T21:00:00Z", "createdAt": "2026-10-26T20:30:00Z"}, {"id": "f07", "table": "B03", "rating": 3, "text": "Giờ cao điểm phục vụ lên món hơi chậm, mong quán cải thiện tốc độ ra món.", "theme": "Thời gian chờ", "status": "new", "createdAt": "2026-10-27T13:05:00Z"}], "staff": [{"id": "u01", "name": "Minh Anh", "email": "minhanh@menumind.vn", "role": "kitchen", "status": "active", "shift": "Chiều (14:00 - 22:00)"}, {"id": "u02", "name": "Quốc Bảo", "email": "quocbao@menumind.vn", "role": "kitchen", "status": "active", "shift": "Tối (17:00 - 23:00)"}, {"id": "u03", "name": "Thu Hà", "email": "thuha@menumind.vn", "role": "manager", "status": "active", "shift": "Cả ngày"}, {"id": "u04", "name": "Hoàng Nam", "email": "hoangnam@menumind.vn", "role": "admin", "status": "active", "shift": "Cả ngày"}, {"id": "u05", "name": "Linh Chi", "email": "linhchi@menumind.vn", "role": "service", "status": "active", "shift": "Sáng (06:00 - 14:00)"}], "payments": [{"id": "p01", "table_code": "A02", "reference": "HD-A02-091", "method": "cash", "amount": 541800, "status": "pending", "created_at": "2026-10-27T12:45:00Z"}, {"id": "p02", "table_code": "B02", "reference": "HD-B02-092", "method": "bank_transfer", "amount": 385350, "status": "pending", "created_at": "2026-10-27T13:10:00Z"}, {"id": "p03", "table_code": "A04", "reference": "HD-A04-089", "method": "card", "amount": 640000, "status": "paid", "created_at": "2026-10-27T11:30:00Z", "paid_at": "2026-10-27T12:00:00Z"}, {"id": "p04", "table_code": "A05", "reference": "HD-A05-088", "method": "cash", "amount": 459900, "status": "paid", "created_at": "2026-10-27T10:15:00Z", "paid_at": "2026-10-27T10:45:00Z"}]};
let appData = JSON.parse(JSON.stringify(fallbackData));
let currentRenderFn = null;
let realtimeTickerId = null;

const DATA_ENTITY_KEYS = ['menuItems', 'orders', 'tables', 'feedback', 'staff', 'payments'];
const USD_RATE = 25000;

const paths = {
  home: `${ROOT}/index.html`,
  login: `${ROOT}/pages/login.html`,
  menu: `${ROOT}/pages/diner-menu.html`,
  cart: `${ROOT}/pages/diner-table-order.html`,
  status: `${ROOT}/pages/diner-order-status.html`,
  kitchen: `${ROOT}/pages/kitchen-board.html`,
  manager: `${ROOT}/pages/manager-menu-management.html`,
  admin: `${ROOT}/pages/admin-user-management.html`
};

// Kênh đồng bộ thời gian thực liên tab (BroadcastChannel)
const realtimeChannel = typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel('menumind:realtime')
  : null;

function getStore(key, fallback) {
  try {
    const raw = localStorage.getItem(`menumind:${key}`);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function setStore(key, value, silent = false, meta = {}) {
  const prevRaw = (() => {
    try { return localStorage.getItem(`menumind:${key}`); } catch { return null; }
  })();
  try {
    localStorage.setItem(`menumind:${key}`, JSON.stringify(value));
    if (appData && DATA_ENTITY_KEYS.includes(key)) {
      appData[key] = value;
    }
    if (!silent) {
      const payload = {
        type: 'store:update',
        key,
        tableCode: meta?.tableCode || null,
        timestamp: Date.now(),
        sourcePage: PAGE
      };
      realtimeChannel?.postMessage(payload);
      window.dispatchEvent(new CustomEvent('menumind:update', { detail: payload }));
      if (typeof syncSidebarBadges === 'function') syncSidebarBadges();
    }
    return true;
  } catch (err) {
    console.error(`Lỗi lưu dữ liệu [${key}]:`, err);
    if (appData && DATA_ENTITY_KEYS.includes(key) && prevRaw !== null) {
      try { appData[key] = JSON.parse(prevRaw); } catch {}
    }
    if (!silent && typeof toast === 'function') {
      toast('Bộ nhớ trình duyệt đã đầy hoặc bị khóa — không thể lưu thay đổi!', 'error');
    }
    return false;
  }
}

function debounce(fn, delay = 220) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}
window.debounce = debounce;

function sanitizeTableCode(raw) {
  const clean = String(raw || '').trim().toUpperCase();
  return /^[A-Z0-9_-]{1,10}$/.test(clean) ? clean : '';
}
window.sanitizeTableCode = sanitizeTableCode;

// Lưu bản nháp biểu mẫu theo phiên để không mất dữ liệu khi tải lại hoặc chuyển trang
const draftStore = {
  get(key, fallback = '') {
    try {
      const raw = sessionStorage.getItem(`menumind:draft:${key}`);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      sessionStorage.setItem(`menumind:draft:${key}`, JSON.stringify(value));
    } catch {
      // Bỏ qua nếu sessionStorage bị hạn chế
    }
  },
  clear(key) {
    try {
      sessionStorage.removeItem(`menumind:draft:${key}`);
    } catch {
      // Bỏ qua
    }
  }
};
window.draftStore = draftStore;

// Khóa chống bấm đúp cho các thao tác bất đồng bộ quan trọng
const busyActionLocks = new Set();
async function withBusyAction(lockKey, btn, asyncFn, loadingText = '') {
  const key = String(lockKey || '');
  if (key && busyActionLocks.has(key)) return { skipped: true };
  if (key) busyActionLocks.add(key);

  const originalText = btn?.textContent;
  const wasDisabled = btn?.disabled;
  if (btn) {
    btn.disabled = true;
    btn.setAttribute?.('aria-busy', 'true');
    btn.classList?.add('btn-busy');
    if (loadingText) btn.textContent = loadingText;
  }
  try {
    const result = await asyncFn();
    return { skipped: false, result };
  } finally {
    if (key) busyActionLocks.delete(key);
    if (btn && btn.isConnected !== false) {
      btn.disabled = Boolean(wasDisabled);
      btn.removeAttribute?.('aria-busy');
      btn.classList?.remove('btn-busy');
      if (loadingText && originalText !== undefined) btn.textContent = originalText;
    }
  }
}
window.withBusyAction = withBusyAction;

// Chuẩn hóa văn bản tiếng Việt phục vụ tìm kiếm thông minh có dấu & không dấu
function normalizeViText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9@._-]+/g, ' ')
    .trim();
}

function matchesSearchText(haystack, query) {
  const q = normalizeViText(query);
  if (!q) return true;
  const h = normalizeViText(haystack);
  const terms = q.split(/\s+/).filter(Boolean);
  return terms.every(term => h.includes(term));
}

window.normalizeViText = normalizeViText;
window.matchesSearchText = matchesSearchText;

function getActiveCurrency() {
  const cfg = getStore('settings', null);
  return cfg?.currency === 'USD' ? 'USD' : 'VND';
}

// Định dạng tiền tệ theo cài đặt hệ thống (VND / USD)
const money = value => {
  const num = Number(value) || 0;
  if (getActiveCurrency() === 'USD') {
    const usd = num / USD_RATE;
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(usd);
  }
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
};

// Định dạng rút gọn cho biểu đồ / KPI theo tiền tệ hiện hành
function formatCompactMoney(vndValue) {
  const num = Number(vndValue) || 0;
  if (getActiveCurrency() === 'USD') {
    const usd = num / USD_RATE;
    if (usd >= 1000) {
      return { main: `$${(usd / 1000).toFixed(2)}`, unit: 'k', inline: `$${(usd / 1000).toFixed(1)}k` };
    }
    return { main: `$${Math.round(usd).toLocaleString('en-US')}`, unit: '', inline: `$${Math.round(usd)}` };
  }
  return {
    main: (num / 1000000).toFixed(1).replace('.', ','),
    unit: ' tr',
    inline: `${(num / 1000000).toFixed(1)}tr`
  };
}

function formatAovMetric(vndValue) {
  const num = Number(vndValue) || 0;
  if (getActiveCurrency() === 'USD') {
    const usd = num / USD_RATE;
    return { main: `$${usd.toFixed(1)}`, unit: '' };
  }
  return { main: String(Math.round(num / 1000)), unit: 'k' };
}

window.getActiveCurrency = getActiveCurrency;
window.formatCompactMoney = formatCompactMoney;
window.formatAovMetric = formatAovMetric;

const uid = prefix => `${prefix}-${Date.now().toString(36).toUpperCase()}`;
const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[ch]));
window.escapeHTML = escapeHtml;
window.escapeHtml = escapeHtml;

// Quản lý mốc thời gian khởi tạo phiên (dùng sessionStorage / reset sau 12h để tránh bùng nổ phút chờ khi quay lại sau nhiều ngày)
function getBootTimestamp() {
  const MAX_AGE_MS = 12 * 3600 * 1000;
  const now = Date.now();
  let boot = Number(sessionStorage.getItem('menumind:bootTime') || localStorage.getItem('menumind:bootTime') || 0);
  if (!boot || Number.isNaN(boot) || (now - boot) > MAX_AGE_MS || boot > now) {
    boot = now;
    try { sessionStorage.setItem('menumind:bootTime', String(boot)); } catch {}
    try { localStorage.setItem('menumind:bootTime', String(boot)); } catch {}
  } else {
    try { sessionStorage.setItem('menumind:bootTime', String(boot)); } catch {}
  }
  return boot;
}

function parseOrderDate(createdAt) {
  if (!createdAt) return null;
  const d = new Date(createdAt);
  if (!Number.isNaN(d.getTime()) && (String(createdAt).includes('-') || String(createdAt).includes('T'))) {
    return { date: d, isFullDate: true };
  }
  const match = String(createdAt).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (match) {
    const now = new Date();
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parseInt(match[1], 10), parseInt(match[2], 10), parseInt(match[3] || '0', 10));
    return { date: candidate, isFullDate: false };
  }
  return null;
}

function getOrderWait(order, nowMs = Date.now()) {
  if (!order) return 0;
  const done = ['served', 'cancelled'].includes(order.status);
  if (done && Number(order.wait) > 0) return Number(order.wait);

  const parsed = parseOrderDate(order.createdAt);
  if (parsed && parsed.isFullDate) {
    const elapsed = Math.max(0, Math.floor((nowMs - parsed.date.getTime()) / 60000));
    return done ? (Number(order.wait) || elapsed) : elapsed;
  }

  // Với đơn mẫu định dạng HH:mm: cộng thêm số phút thực tế đã trôi qua trong ca làm việc hiện tại
  const baseWait = Number(order.wait) || 0;
  if (done) return baseWait;
  const extraMinutes = Math.max(0, Math.min(180, Math.floor((nowMs - getBootTimestamp()) / 60000)));
  return baseWait + extraMinutes;
}

function formatOrderWaitLabel(order) {
  const wait = getOrderWait(order);
  if (wait >= 720) {
    const parsed = parseOrderDate(order?.createdAt);
    const dayStr = parsed?.isFullDate ? parsed.date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) : 'ngày trước';
    return `>12 giờ (tồn từ ${dayStr})`;
  }
  return `${wait} phút chờ`;
}
window.formatOrderWaitLabel = formatOrderWaitLabel;

function getAlertThreshold() {
  const settings = getStore('settings', null);
  return Number(settings?.alertTime) || 15;
}

function isLateAlertEnabled() {
  const settings = getStore('settings', null);
  return settings ? Boolean(settings.alerts) : true;
}

window.isLateAlertEnabled = isLateAlertEnabled;

function calculateOrderTotal(order) {
  if (!order) return 0;
  if (Number(order.total) > 0) return Number(order.total);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const sub = (order.items || []).reduce((s, x) => {
    const m = menuItems.find(i => i.id === x.menuId);
    return s + (Number(x.unitPrice || m?.price || 0) * Number(x.qty || 1));
  }, 0);
  return sub + Math.round(sub * 0.05);
}

window.calculateOrderTotal = calculateOrderTotal;

// Trả về danh sách đơn hàng thuộc đúng phiên QR hiện tại của bàn (không cộng nhầm đơn lượt khách cũ đã đóng/thanh toán)
function getSessionOrders(tableCode = getActiveTable()) {
  const code = String(tableCode || '').trim().toUpperCase();
  if (!code) return [];
  const orders = getStore('orders', appData.orders || []);
  const payments = getStore('payments', appData.payments || []);
  const sessions = typeof getLocalSessions === 'function' ? getLocalSessions() : {};
  const currentSession = sessions[code];

  // Tập hợp ID các đơn đã được chốt thanh toán ở các phiên KHÁC phiên hiện tại
  const paidOtherSessionOrderIds = new Set();
  payments.forEach(p => {
    if (String(p.table_code || '').toUpperCase() !== code) return;
    if (p.status !== 'paid') return;
    const sameSession = currentSession && p.dining_session_id && p.dining_session_id === currentSession.id;
    if (!sameSession && Array.isArray(p.orderIds)) {
      p.orderIds.forEach(id => paidOtherSessionOrderIds.add(id));
    }
  });

  return orders.filter(o => {
    if (String(o.table || '').toUpperCase() !== code) return false;
    if (paidOtherSessionOrderIds.has(o.id)) return false;

    if (currentSession) {
      if (o.diningSessionId) {
        return o.diningSessionId === currentSession.id;
      }
      if (o.archivedSession) return false;
      // Đơn mẫu ban đầu chưa gắn session chỉ hiển thị nếu bàn đang dùng hoặc vừa đóng phiên đó
      return currentSession.status === 'active' || Boolean(payments.find(p => p.dining_session_id === currentSession.id && p.status === 'paid'));
    }

    if (o.archivedSession) return false;
    // Bàn trống chưa mở phiên mới: ẩn các đơn hủy lịch sử mẫu không thuộc phiên nào
    if (!o.diningSessionId && o.status === 'cancelled') return false;
    return true;
  });
}

window.getSessionOrders = getSessionOrders;

function dishImage(item) {
  if (item?.image && typeof item.image === 'object' && item.image.publicUrl) {
    return String(item.image.publicUrl);
  }
  const configured = String(item?.image || '').trim();
  if (/^(data:image\/|(https?:)?\/\/)/i.test(configured) || configured.startsWith('/')) return configured;
  const localPath = configured || `assets/images/menu/${String(item?.id || 'm01').replace(/[^a-z0-9_-]/gi, '')}.jpg`;
  return `${ROOT}/${localPath.replace(/^\.\//, '')}`;
}

function dishPicture(item, className = '') {
  return `<img class="${className}" src="${escapeHtml(dishImage(item))}" alt="${escapeHtml(item.name)}" width="720" height="480" loading="lazy" decoding="async"><span class="dish-fallback" hidden aria-hidden="true">${escapeHtml(item.emoji || '🍽️')}</span>`;
}

function toast(message, toneOrOptions = 'success') {
  const opts = typeof toneOrOptions === 'string'
    ? { tone: toneOrOptions }
    : (toneOrOptions || {});
  const tone = opts.tone || 'success';
  const duration = Number(opts.duration) || (tone === 'error' || opts.actionLabel ? 6000 : 3400);
  const dismissible = opts.dismissible !== false;

  if (!document?.body || typeof document.createElement !== 'function') return;

  let region = document.querySelector('.toast-region');
  const supportsPopover = typeof HTMLElement !== 'undefined' && Object.prototype.hasOwnProperty.call(HTMLElement.prototype, 'popover');
  if (!region) {
    region = document.createElement('div');
    region.className = 'toast-region';
    region.setAttribute('role', 'region');
    region.setAttribute('aria-label', 'Thông báo hệ thống');
    if (supportsPopover) {
      region.setAttribute('popover', 'manual');
    }
    document.body.append(region);
  }

  // Đảm bảo thông báo nổi lên Top Layer (trên cả <dialog> đang mở)
  if (supportsPopover && typeof region.showPopover === 'function') {
    try {
      if (region.matches?.(':popover-open')) {
        region.hidePopover?.();
      }
      region.showPopover();
    } catch {
      // Fallback sang hiển thị thông thường
    }
  } else {
    const openDialogs = typeof document.querySelectorAll === 'function' ? [...document.querySelectorAll('dialog[open]')] : [];
    const topDialog = openDialogs[openDialogs.length - 1];
    const desiredParent = topDialog || document.body;
    if (region.parentNode !== desiredParent && typeof desiredParent.append === 'function') {
      desiredParent.append(region);
    }
  }

  // Giới hạn tối đa 4 thông báo chồng nhau để không che màn hình nhỏ
  const existing = region._children || (region.children ? [...region.children] : []);
  if (existing.length >= 4 && existing[0]?.remove) {
    existing[0].remove();
  }

  const item = document.createElement('div');
  item.className = `toast ${escapeHtml(tone)}`;
  item.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  item.setAttribute('aria-live', tone === 'error' ? 'assertive' : 'polite');

  const msgSpan = document.createElement('span');
  msgSpan.className = 'toast-message';
  msgSpan.textContent = String(message || '');
  item.append(msgSpan);

  let timerId = null;
  let removed = false;
  const dismiss = () => {
    if (removed) return;
    removed = true;
    if (timerId) clearTimeout(timerId);
    item.remove?.();
    const remaining = region.children ? region.children.length : (region._children?.length || 0);
    if (remaining === 0 && supportsPopover && typeof region.hidePopover === 'function') {
      try { region.hidePopover(); } catch {}
    }
  };

  if (opts.actionLabel && typeof opts.onAction === 'function') {
    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'toast-action';
    actionBtn.textContent = opts.actionLabel;
    actionBtn.addEventListener?.('click', () => {
      dismiss();
      try { opts.onAction(); } catch (err) { console.error(err); }
    });
    item.append(actionBtn);
  }

  if (dismissible) {
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Đóng thông báo');
    closeBtn.textContent = '×';
    closeBtn.addEventListener?.('click', dismiss);
    item.append(closeBtn);
  }

  const startTimer = () => {
    if (duration <= 0) return;
    if (timerId) clearTimeout(timerId);
    timerId = setTimeout(dismiss, duration);
  };
  const pauseTimer = () => {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  item.addEventListener?.('mouseenter', pauseTimer);
  item.addEventListener?.('mouseleave', startTimer);
  item.addEventListener?.('focusin', pauseTimer);
  item.addEventListener?.('focusout', startTimer);

  region.append(item);
  startTimer();
  return { dismiss };
}

// ==========================================================================
// HỆ THỐNG HỘP THOẠI (<dialog>) CHUẨN ACCESSIBILITY & LIGHT-DISMISS
// ==========================================================================
const dialogReturnFocus = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
const dialogLightDismissBound = typeof WeakSet !== 'undefined' ? new WeakSet() : null;

function restoreDialogFocus(dialogEl) {
  if (!dialogEl || !dialogReturnFocus) return;
  const prev = dialogReturnFocus.get(dialogEl);
  dialogReturnFocus.delete(dialogEl);
  if (prev && prev !== document.body && prev.isConnected !== false && typeof prev.focus === 'function') {
    try { prev.focus(); } catch {}
  }
}

function attachDialogEnhancements(dialogEl) {
  if (!dialogEl || !dialogLightDismissBound || dialogLightDismissBound.has(dialogEl)) return;
  dialogLightDismissBound.add(dialogEl);

  const allowLightDismiss = !dialogEl.hasAttribute?.('data-static-backdrop');
  if (allowLightDismiss && typeof dialogEl.setAttribute === 'function' && !dialogEl.getAttribute?.('closedby')) {
    dialogEl.setAttribute('closedby', 'any');
  }

  // Fallback light-dismiss cho Safari & trình duyệt chưa hỗ trợ thuộc tính closedby
  const hasNativeClosedBy = typeof HTMLDialogElement !== 'undefined' && ('closedBy' in HTMLDialogElement.prototype);
  if (allowLightDismiss && !hasNativeClosedBy) {
    dialogEl.addEventListener?.('click', ev => {
      if (ev.target !== dialogEl) return;
      if (typeof dialogEl.getBoundingClientRect !== 'function') return;
      const rect = dialogEl.getBoundingClientRect();
      const insideContent =
        rect.top <= ev.clientY &&
        ev.clientY <= rect.top + rect.height &&
        rect.left <= ev.clientX &&
        ev.clientX <= rect.left + rect.width;
      if (!insideContent) {
        closeDialogSafe(dialogEl);
      }
    });
  }

  dialogEl.addEventListener?.('close', () => {
    restoreDialogFocus(dialogEl);
    if (dialogEl.dataset?.ephemeral === 'true') {
      dialogEl.remove?.();
    }
  });
}

// Tiện ích mở/đóng <dialog> an toàn trên mọi trình duyệt và môi trường kiểm thử tự động
function openDialogSafe(dialogEl, options = {}) {
  if (!dialogEl) return;
  if (dialogReturnFocus) {
    const trigger = options.returnFocusTo || document?.activeElement;
    if (trigger && trigger !== document.body) {
      dialogReturnFocus.set(dialogEl, trigger);
    }
  }
  attachDialogEnhancements(dialogEl);

  if (typeof dialogEl.showModal === 'function') {
    try {
      if (!dialogEl.open) dialogEl.showModal();
      return;
    } catch {
      // Fallback sang thuộc tính open nếu phần tử chưa gắn vào layout render
    }
  }
  dialogEl.open = true;
  if (typeof dialogEl.setAttribute === 'function') dialogEl.setAttribute('open', '');
}

function closeDialogSafe(dialogEl) {
  if (!dialogEl) return;
  if (typeof dialogEl.close === 'function') {
    try {
      if (dialogEl.open) {
        dialogEl.close();
        return;
      }
    } catch {
      // Fallback bên dưới
    }
  }
  const wasOpen = Boolean(dialogEl.open);
  dialogEl.open = false;
  if (typeof dialogEl.removeAttribute === 'function') dialogEl.removeAttribute('open');
  if (wasOpen) {
    restoreDialogFocus(dialogEl);
    if (dialogEl.dataset?.ephemeral === 'true') {
      dialogEl.remove?.();
    }
  }
}

window.openDialogSafe = openDialogSafe;
window.closeDialogSafe = closeDialogSafe;

// Hộp thoại xác nhận đồng bộ giao diện MenuMind (thay thế window.confirm thô cứng)
let activeConfirmCancel = null;
function confirmAction(options = {}) {
  const opts = typeof options === 'string' ? { message: options } : (options || {});
  const title = opts.title || 'Xác nhận thao tác';
  const message = opts.message || 'Bạn có chắc chắn muốn thực hiện thao tác này?';
  const confirmLabel = opts.confirmLabel || 'Xác nhận';
  const cancelLabel = opts.cancelLabel || 'Hủy';
  const tone = opts.tone || 'primary';

  if (typeof window.__menumindConfirmHook === 'function') {
    return Promise.resolve(window.__menumindConfirmHook(opts)).then(Boolean);
  }

  // Fallback an toàn nếu DOM chưa sẵn sàng tạo dialog tương tác
  if (!document?.body || typeof document.createElement !== 'function') {
    return Promise.resolve(typeof window.confirm === 'function' ? window.confirm(message) : true);
  }

  // Giải phóng hộp thoại xác nhận cũ (nếu có) để tránh Promise treo vô hạn
  if (typeof activeConfirmCancel === 'function') {
    const prevCancel = activeConfirmCancel;
    activeConfirmCancel = null;
    prevCancel();
  }
  document.querySelector('#menumind-confirm-dialog')?.remove();

  return new Promise(resolve => {
    let settled = false;
    const dialogEl = document.createElement('dialog');
    dialogEl.id = 'menumind-confirm-dialog';
    dialogEl.className = 'confirm-dialog';
    dialogEl.dataset.ephemeral = 'true';
    dialogEl.setAttribute('role', tone === 'danger' ? 'alertdialog' : 'dialog');
    dialogEl.setAttribute('aria-labelledby', 'confirm-dialog-title');
    dialogEl.setAttribute('aria-describedby', 'confirm-dialog-message');
    dialogEl.innerHTML = `
      <div class="dialog-head">
        <h2 id="confirm-dialog-title">${escapeHtml(title)}</h2>
        <button type="button" class="icon-button" data-confirm-cancel aria-label="Đóng">×</button>
      </div>
      <div class="dialog-body">
        <p id="confirm-dialog-message" class="confirm-dialog-message">${escapeHtml(message)}</p>
        <div class="dialog-actions">
          <button type="button" class="button quiet" data-confirm-cancel>${escapeHtml(cancelLabel)}</button>
          <button type="button" class="button ${tone === 'danger' ? 'danger' : 'primary'}" data-confirm-ok>${escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    `;

    const finish = result => {
      if (settled) return;
      settled = true;
      if (activeConfirmCancel === cancelPending) activeConfirmCancel = null;
      closeDialogSafe(dialogEl);
      dialogEl.remove?.();
      resolve(result);
    };
    const cancelPending = () => finish(false);
    activeConfirmCancel = cancelPending;

    dialogEl.addEventListener?.('click', ev => {
      const target = ev.target?.closest?.('button');
      if (!target) return;
      if (target.hasAttribute('data-confirm-ok')) finish(true);
      else if (target.hasAttribute('data-confirm-cancel')) finish(false);
    });

    dialogEl.addEventListener?.('cancel', ev => {
      ev.preventDefault?.();
      finish(false);
    });

    dialogEl.addEventListener?.('close', () => finish(false));

    document.body.append(dialogEl);
    openDialogSafe(dialogEl);
    // Với thao tác nguy hiểm (xóa / hủy / đặt lại), ưu tiên focus nút Hủy để tránh Enter nhầm
    const focusSel = opts.initialFocus || (tone === 'danger' ? '[data-confirm-cancel]' : '[data-confirm-ok]');
    dialogEl.querySelector?.(focusSel)?.focus?.();
  });
}

window.confirmAction = confirmAction;

// Hỗ trợ in riêng biệt cho Mã QR hoặc Phiếu Hóa Đơn không xung đột CSS @media print
function printDialogWithMode(modeClass) {
  document.body.classList.remove('print-qr', 'print-receipt');
  if (modeClass) document.body.classList.add(modeClass);
  const cleanup = () => {
    document.body.classList.remove('print-qr', 'print-receipt');
    window.removeEventListener?.('afterprint', cleanup);
  };
  window.addEventListener?.('afterprint', cleanup);
  if (typeof window.print === 'function') {
    window.print();
  }
  setTimeout(cleanup, 1200);
}

window.printDialogWithMode = printDialogWithMode;

function getAuthSession() {
  try { return JSON.parse(sessionStorage.getItem('menumind:session') || 'null'); } catch { return null; }
}

function getQrSession() {
  try { return JSON.parse(sessionStorage.getItem('menumind:qr-session') || 'null'); } catch { return null; }
}

function isBrowseOnlyMode() {
  const params = new URLSearchParams(location.search);
  if (sanitizeTableCode(params.get('table'))) return false;
  if (sessionStorage.getItem('menumind:table-confirmed') === '1') return false;
  const qr = getQrSession();
  if (qr?.confirmed) return false;
  return true;
}
window.isBrowseOnlyMode = isBrowseOnlyMode;

function getActiveTable() {
  const params = new URLSearchParams(location.search);
  const fromUrl = sanitizeTableCode(params.get('table'));
  if (fromUrl) return fromUrl;
  const qr = getQrSession();
  const fromQr = sanitizeTableCode(qr?.table);
  if (fromQr) return fromQr;
  return sanitizeTableCode(sessionStorage.getItem('menumind:table')) || 'A01';
}

function setActiveTable(tableCode, token = '', markConfirmed = true) {
  const code = sanitizeTableCode(tableCode) || 'A01';
  sessionStorage.setItem('menumind:table', code);
  if (markConfirmed) {
    sessionStorage.setItem('menumind:table-confirmed', '1');
  }
  const session = typeof ensureTableSession === 'function'
    ? ensureTableSession(code, false)
    : { table_code: code, token: token || `qr-${code.toLowerCase()}` };
  const finalToken = token || session.token;
  sessionStorage.setItem('menumind:qr-session', JSON.stringify({
    table: code,
    token: finalToken,
    confirmed: Boolean(markConfirmed)
  }));
  if (typeof updateRolePill === 'function') updateRolePill();
  if (typeof updateCartCount === 'function') updateCartCount();
  return { table: code, token: finalToken };
}

// Hộp thoại chọn bàn thân thiện cho thực khách (không bao giờ đẩy khách sang trang Đăng nhập nhân viên)
function showTablePickerDialog(options = {}) {
  if (!document?.body || typeof document.createElement !== 'function') return;
  document.querySelector('#diner-table-picker-dialog')?.remove();

  const tables = getStore('tables', appData.tables || []);
  const currentTable = getActiveTable();
  const isBrowsing = isBrowseOnlyMode();
  const titleText = options.title || (isBrowsing ? 'Chọn bàn để bắt đầu gọi món' : `Bàn hiện tại: ${currentTable}`);
  const descText = options.message || 'Chọn bàn trống bạn đang ngồi (hoặc nhập mã bàn trên thẻ QR) để gửi món đúng bàn.';

  const availableTables = tables.filter(t => t.status === 'available');
  const occupiedTables = tables.filter(t => t.status === 'occupied');

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'diner-table-picker-dialog';
  dialogEl.className = 'table-picker-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'table-picker-title');
  dialogEl.innerHTML = `
    <div class="dialog-head">
      <h2 id="table-picker-title">${escapeHtml(titleText)}</h2>
      <button type="button" class="icon-button" data-close="diner-table-picker-dialog" aria-label="Đóng">×</button>
    </div>
    <div class="dialog-body">
      <p style="margin:0;color:var(--muted);font-size:.86rem;">${escapeHtml(descText)}</p>
      <form id="diner-table-code-form" class="table-code-entry">
        <label for="diner-table-code-input">Nhập mã bàn trên mã QR (ví dụ: A01, B01)</label>
        <div class="table-code-row">
          <input id="diner-table-code-input" name="code" type="text" maxlength="10" placeholder="Ví dụ: A01" value="${isBrowsing ? '' : escapeHtml(currentTable)}" autocomplete="off">
          <button type="submit" class="button primary small">Xác nhận bàn</button>
        </div>
        <span class="field-error" id="err-table-picker" role="alert"></span>
      </form>
      ${availableTables.length ? `
        <div class="picker-section">
          <p class="kicker" style="margin-bottom:8px;">Bàn trống sẵn sàng (${availableTables.length})</p>
          <div class="picker-table-chips">
            ${availableTables.map(t => `
              <button type="button" class="picker-chip ${!isBrowsing && t.id === currentTable ? 'active' : ''}" data-pick-table="${escapeHtml(t.id)}">
                <strong>Bàn ${escapeHtml(t.id)}</strong>
                <small>${escapeHtml(t.zone)} · ${t.seats} chỗ</small>
              </button>
            `).join('')}
          </div>
        </div>
      ` : ''}
      ${occupiedTables.length ? `
        <details class="picker-occupied-details">
          <summary>Ngồi ghép vào bàn đang phục vụ (${occupiedTables.length})</summary>
          <div class="picker-table-chips" style="margin-top:10px;">
            ${occupiedTables.map(t => `
              <button type="button" class="picker-chip occupied ${!isBrowsing && t.id === currentTable ? 'active' : ''}" data-pick-table="${escapeHtml(t.id)}" data-pick-occupied="1">
                <strong>Bàn ${escapeHtml(t.id)}</strong>
                <small>${escapeHtml(t.zone)} · Đang dùng</small>
              </button>
            `).join('')}
          </div>
        </details>
      ` : ''}
      <div class="dialog-actions">
        <button type="button" class="button quiet" data-close="diner-table-picker-dialog">Tiếp tục xem tham khảo</button>
      </div>
    </div>
  `;

  const applySelection = code => {
    const clean = sanitizeTableCode(code);
    const errEl = dialogEl.querySelector('#err-table-picker');
    const target = tables.find(t => t.id === clean);
    if (!clean || !target) {
      if (errEl) {
        errEl.textContent = `Không tìm thấy mã bàn "${code}". Vui lòng kiểm tra lại thẻ QR trên bàn.`;
        errEl.classList.add('active');
      }
      return;
    }
    if (target.status === 'cleaning') {
      if (errEl) {
        errEl.textContent = `Bàn ${clean} đang được dọn dẹp. Vui lòng chọn bàn sẵn sàng khác.`;
        errEl.classList.add('active');
      }
      return;
    }
    if (target.status === 'reserved') {
      if (errEl) {
        errEl.textContent = `Bàn ${clean} đã có khách đặt trước. Vui lòng hỏi nhân viên lễ tân hoặc chọn bàn trống.`;
        errEl.classList.add('active');
      }
      return;
    }
    if (target.status === 'available') {
      target.status = 'occupied';
      setStore('tables', tables, false, { tableCode: clean });
    }
    const qr = setActiveTable(clean, '', true);
    window.__qrSessionWarning = null;
    closeDialogSafe(dialogEl);
    toast(`Đã kết nối Bàn ${clean} (${target.zone})`);
    if (typeof options.onSelect === 'function') {
      options.onSelect(qr);
    } else if (typeof currentRenderFn === 'function') {
      currentRenderFn();
    }
  };

  dialogEl.addEventListener?.('click', ev => {
    const pickBtn = ev.target?.closest?.('[data-pick-table]');
    if (pickBtn) {
      applySelection(pickBtn.dataset.pickTable);
    }
  });

  dialogEl.addEventListener?.('submit', ev => {
    if (ev.target?.id === 'diner-table-code-form') {
      ev.preventDefault();
      const val = dialogEl.querySelector('#diner-table-code-input')?.value || '';
      applySelection(val);
    }
  });

  document.body.append(dialogEl);
  openDialogSafe(dialogEl);
  dialogEl.querySelector?.('#diner-table-code-input')?.focus?.();
}
window.showTablePickerDialog = showTablePickerDialog;

function roleHome(role) {
  return ({
    kitchen: 'kitchen-board.html',
    manager: 'manager-menu-management.html',
    admin: 'admin-user-management.html',
    service: 'manager-table-management.html'
  })[role] || 'login.html';
}

const protectedRoles = {
  'kitchen-board': ['kitchen', 'manager', 'admin'],
  'kitchen-detail': ['kitchen', 'manager', 'admin'],
  'kitchen-alerts': ['kitchen', 'manager', 'admin'],
  'manager-menu': ['manager', 'admin'],
  'manager-payments': ['manager', 'service', 'admin'],
  'manager-feedback': ['manager', 'admin'],
  'manager-sales': ['admin', 'manager'],
  'admin-sales': ['admin', 'manager'],
  'admin-sales-insights': ['admin', 'manager'],
  'manager-tables': ['manager', 'service', 'admin'],
  'admin-tables': ['manager', 'service', 'admin'],
  'admin-users': ['admin'],
  'admin-settings': ['admin']
};

const PAGE_FILE_TO_KEY = {
  'kitchen-board.html': 'kitchen-board',
  'kitchen-order-detail.html': 'kitchen-detail',
  'kitchen-wait-time-alerts.html': 'kitchen-alerts',
  'manager-menu-management.html': 'manager-menu',
  'manager-payment-requests.html': 'manager-payments',
  'manager-feedback-center.html': 'manager-feedback',
  'manager-table-management.html': 'manager-tables',
  'admin-sales-insights.html': 'admin-sales',
  'admin-user-management.html': 'admin-users',
  'admin-settings.html': 'admin-settings',
  'diner-menu.html': 'menu',
  'diner-dish-detail.html': 'dish-detail',
  'diner-table-order.html': 'cart',
  'diner-order-status.html': 'status'
};

// Kiểm tra đường dẫn chuyển hướng an toàn sau đăng nhập (chống Open Redirect & kiểm tra phân quyền)
function sanitizeNextPage(rawNext, staffRole) {
  const fallback = roleHome(staffRole);
  if (!rawNext || typeof rawNext !== 'string') return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed || /^(https?:|\/\/|javascript:|data:|vbscript:)/i.test(trimmed)) return fallback;
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.startsWith('/')) return fallback;

  const cleanFile = trimmed.split('?')[0].split('#')[0];
  if (cleanFile === 'login.html' || !Object.prototype.hasOwnProperty.call(PAGE_FILE_TO_KEY, cleanFile)) {
    return fallback;
  }

  const pageKey = PAGE_FILE_TO_KEY[cleanFile];
  const allowedRoles = protectedRoles[pageKey];
  if (Array.isArray(allowedRoles) && !allowedRoles.includes(staffRole)) {
    return fallback;
  }
  return cleanFile;
}

window.sanitizeNextPage = sanitizeNextPage;

function guardPage() {
  const requiredRole = protectedRoles[PAGE];
  if (!requiredRole) return true;
  let session = getAuthSession();
  if (!session?.staff) {
    location.href = `${ROOT}/pages/login.html?next=${encodeURIComponent(location.pathname.split('/').pop())}`;
    return false;
  }
  // Kiểm tra xem tài khoản có bị vô hiệu hóa theo thời gian thực không
  const staffList = getStore('staff', appData.staff || []);
  const liveStaff = staffList.find(s => String(s.email).toLowerCase() === String(session.staff.email).toLowerCase());
  if (liveStaff && liveStaff.status === 'inactive') {
    sessionStorage.removeItem('menumind:session');
    location.href = `${ROOT}/pages/login.html?reason=inactive`;
    return false;
  }
  if (liveStaff && liveStaff.role !== session.staff.role) {
    session.staff = { ...session.staff, ...liveStaff };
    sessionStorage.setItem('menumind:session', JSON.stringify(session));
  }
  const allowed = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
  if (!allowed.includes(session.staff.role)) {
    location.href = `${ROOT}/pages/${roleHome(session.staff.role)}`;
    return false;
  }
  return true;
}

// ==========================================================================
// KIỂM TRA KHÓA ĐẶT MÓN THEO TỪNG BÀN (KHÔNG XUNG ĐỘT GIỮA CÁC BÀN)
// ==========================================================================

function getTablePayment(tableCode = getActiveTable()) {
  const code = String(tableCode || '').trim().toUpperCase();
  const payments = getStore('payments', appData.payments || []);
  const sessions = typeof getLocalSessions === 'function' ? getLocalSessions() : {};
  const activeSession = sessions[code];

  // Tìm yêu cầu thanh toán đang pending của bàn này
  const pending = payments.find(p => p.table_code === code && p.status === 'pending');
  if (pending) return pending;

  // Hoặc thanh toán đã paid thuộc đúng phiên hiện tại (chưa mở phiên mới)
  if (activeSession) {
    const paidInSession = payments.find(
      p => p.table_code === code && p.dining_session_id === activeSession.id && p.status === 'paid'
    );
    if (paidInSession) return paidInSession;
  }
  return null;
}

function paymentLocksOrdering(paymentOverride = undefined, tableCode = getActiveTable()) {
  const payment = paymentOverride !== undefined ? paymentOverride : getTablePayment(tableCode);
  if (!payment) return false;
  if (payment.table_code && String(payment.table_code).toUpperCase() !== String(tableCode).toUpperCase()) {
    return false;
  }
  return ['pending', 'paid'].includes(payment.status);
}

function orderingLockMessage(paymentOverride = undefined, tableCode = getActiveTable()) {
  const payment = paymentOverride !== undefined ? paymentOverride : getTablePayment(tableCode);
  return payment?.status === 'paid'
    ? `Phiên Bàn ${tableCode} đã hoàn tất thanh toán. Không thể gửi thêm món đến bếp.`
    : `Bàn ${tableCode} đang chờ thanh toán. Không thể gửi thêm món đến bếp.`;
}

async function ensureQrOrderingOpen() {
  const tableCode = getActiveTable();
  const tables = getStore('tables', appData.tables || []);
  const tableObj = tables.find(t => t.id === tableCode);

  if (tables.length > 0 && !tableObj) {
    const error = new Error(`Mã bàn ${tableCode} không tồn tại trong sơ đồ nhà hàng.`);
    error.code = 'ORDER_LOCKED';
    throw error;
  }

  if (tableObj && tableObj.status === 'cleaning') {
    const error = new Error(`Bàn ${tableCode} đang được nhân viên dọn dẹp. Vui lòng chọn bàn khác hoặc chờ cấp phiên mới.`);
    error.code = 'ORDER_LOCKED';
    throw error;
  }

  if (window.__qrSessionWarning) {
    const error = new Error(window.__qrSessionWarning.message || 'Phiên QR đã hết hạn. Vui lòng quét lại mã QR mới tại bàn.');
    error.code = 'ORDER_LOCKED';
    throw error;
  }

  let qr = getQrSession();
  if (!qr || qr.table !== tableCode) {
    qr = setActiveTable(tableCode);
  }

  const payment = getTablePayment(tableCode);
  if (paymentLocksOrdering(payment, tableCode)) {
    const error = new Error(orderingLockMessage(payment, tableCode));
    error.code = 'ORDER_LOCKED';
    throw error;
  }
}

function showQrDialog(table, token, expiresAt) {
  document.querySelector('#qr-session-dialog')?.remove();
  const url = new URL(`${ROOT}/pages/diner-menu.html`, location.href);
  url.searchParams.set('table', table);
  url.searchParams.set('id', token);
  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'qr-session-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'qr-session-title');
  dialogEl.innerHTML = `
    <div class="dialog-head">
      <h2 id="qr-session-title">QR gọi món · Bàn ${escapeHtml(table)}</h2>
      <button class="icon-button" type="button" data-close="qr-session-dialog" aria-label="Đóng">×</button>
    </div>
    <div class="dialog-body">
      <div id="qr-code" class="qr-code" aria-label="Mã QR gọi món bàn ${escapeHtml(table)}"></div>
      <label>Đường dẫn phiên bàn
        <input id="qr-order-url" value="${escapeHtml(url.href)}" readonly>
      </label>
      <p class="fine-print">Hết hạn lúc ${new Date(expiresAt).toLocaleString('vi-VN')}. Cấp mã mới sẽ vô hiệu mã cũ.</p>
      <div class="dialog-actions">
        <a class="button quiet" href="${escapeHtml(url.href)}">Mở thực đơn bàn ${escapeHtml(table)}</a>
        <button type="button" class="button quiet" data-copy-qr>Chép liên kết</button>
        <button type="button" class="button primary" data-print-qr>In QR</button>
      </div>
    </div>
  `;
  document.body.append(dialogEl);
  openDialogSafe(dialogEl);
  const qrContainer = dialogEl.querySelector?.('#qr-code') || document.querySelector('#qr-code');
  if (window.QRCode && qrContainer) {
    new QRCode(qrContainer, {
      text: url.href,
      width: 220,
      height: 220,
      correctLevel: QRCode.CorrectLevel.H
    });
  } else if (qrContainer) {
    const cells = [];
    const seedStr = String(table + ':' + token);
    for (let r = 0; r < 21; r++) {
      for (let c = 0; c < 21; c++) {
        const isFinder = (r < 7 && c < 7) || (r < 7 && c >= 14) || (r >= 14 && c < 7);
        let filled = false;
        if (isFinder) {
          const lr = r >= 14 ? r - 14 : r;
          const lc = c >= 14 ? c - 14 : c;
          filled = lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
        } else {
          const code = seedStr.charCodeAt((r * 21 + c) % seedStr.length);
          filled = ((code + r * 7 + c * 13) % 3) === 0;
        }
        if (filled) cells.push(`<rect x="${c * 10 + 5}" y="${r * 10 + 5}" width="10" height="10" fill="#102a2b"/>`);
      }
    }
    qrContainer.innerHTML = `<svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="QR Bàn ${escapeHtml(table)}"><rect width="220" height="220" fill="#ffffff"/>${cells.join('')}</svg>`;
  }
}

// Hộp thoại Xem & In Phiếu Tạm Tính / Hóa Đơn Thanh Toán theo đúng Phiên Bàn
function showReceiptDialog(tableCode = getActiveTable(), paymentId = '') {
  document.querySelector('#receipt-dialog')?.remove();
  const code = sanitizeTableCode(tableCode) || 'A01';
  const settings = getStore('settings', null) || {};
  const restaurantName = settings.name || 'MenuMind Bistro';
  const restaurantPhone = settings.phone || '024 7300 1220';
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const allOrders = getStore('orders', appData.orders || []);
  const payments = getStore('payments', appData.payments || []);

  const payment = paymentId
    ? payments.find(p => p.id === paymentId)
    : getTablePayment(code);

  const isArchivedStandalonePaid = Boolean(
    paymentId &&
    payment &&
    payment.status === 'paid' &&
    (!Array.isArray(payment.orderIds) || payment.orderIds.length === 0) &&
    !payment.dining_session_id
  );

  let targetOrders = [];
  if (payment && Array.isArray(payment.orderIds) && payment.orderIds.length > 0) {
    const idSet = new Set(payment.orderIds);
    targetOrders = allOrders.filter(o => idSet.has(o.id) && o.status !== 'cancelled');
  } else if (payment && payment.dining_session_id) {
    targetOrders = allOrders.filter(o => o.diningSessionId === payment.dining_session_id && o.status !== 'cancelled');
  }
  // Chỉ fallback sang đơn phiên hiện tại nếu KHÔNG phải hóa đơn lịch sử đã chốt của lượt khách trước
  if (!targetOrders.length && !isArchivedStandalonePaid) {
    targetOrders = getSessionOrders(code).filter(o => o.status !== 'cancelled');
  }

  // Gom nhóm món ăn trùng nhau trong hóa đơn
  const aggregatedMap = new Map();
  targetOrders.forEach(order => {
    (order.items || []).forEach(line => {
      const m = menuItems.find(item => item.id === line.menuId);
      const name = line.name || m?.name || line.menuId;
      const unitPrice = Number(line.unitPrice || m?.price || 0);
      const qty = Math.max(1, Number(line.qty) || 1);
      const key = `${line.menuId}|${unitPrice}`;
      if (aggregatedMap.has(key)) {
        aggregatedMap.get(key).qty += qty;
      } else {
        aggregatedMap.set(key, { name, unitPrice, qty });
      }
    });
  });

  const lineItems = Array.from(aggregatedMap.values());
  const computedSubtotal = lineItems.reduce((sum, x) => sum + x.unitPrice * x.qty, 0);
  const computedServiceFee = Math.round(computedSubtotal * 0.05);
  const computedTotal = computedSubtotal + computedServiceFee;

  const finalTotal = isArchivedStandalonePaid
    ? Number(payment?.amount || 0)
    : (computedTotal > 0 ? computedTotal : Number(payment?.amount || 0));
  const displaySubtotal = (!isArchivedStandalonePaid && computedSubtotal > 0) ? computedSubtotal : Math.round(finalTotal / 1.05);
  const displayServiceFee = (!isArchivedStandalonePaid && computedSubtotal > 0) ? computedServiceFee : Math.max(0, finalTotal - displaySubtotal);

  const methodLabels = { cash: 'Tiền mặt', card: 'Thẻ tín dụng / POS', bank_transfer: 'Chuyển khoản QR' };
  const refLabel = payment?.reference || `TAMTINH-${code}`;
  const statusBadge = payment ? badge(payment.status) : badge('occupied');
  const issuedTime = payment?.paid_at
    ? new Date(payment.paid_at).toLocaleString('vi-VN')
    : new Date().toLocaleString('vi-VN');

  const rowsHtml = lineItems.length
    ? lineItems.map(item => `
        <tr>
          <td>
            <span>${escapeHtml(item.name)}</span>
            <small class="receipt-mobile-unit">${item.qty} × ${money(item.unitPrice)}</small>
          </td>
          <td class="col-qty">${item.qty}</td>
          <td class="col-unit">${money(item.unitPrice)}</td>
          <td class="col-total"><strong>${money(item.unitPrice * item.qty)}</strong></td>
        </tr>
      `).join('')
    : `<tr><td colspan="4" style="text-align:center;color:var(--muted);">Hóa đơn lưu trữ theo tổng thanh toán phiên (${money(finalTotal)})</td></tr>`;

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'receipt-dialog';
  dialogEl.className = 'receipt-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'receipt-dialog-title');
  dialogEl.innerHTML = `
    <div class="dialog-head">
      <div>
        <p class="kicker" style="margin-bottom:2px;">Phiếu thanh toán phiên bàn</p>
        <h2 id="receipt-dialog-title">${escapeHtml(restaurantName)} · Bàn ${escapeHtml(code)}</h2>
      </div>
      <button type="button" class="icon-button" data-close="receipt-dialog" aria-label="Đóng hóa đơn">×</button>
    </div>
    <div class="dialog-body receipt-sheet">
      <div class="receipt-meta">
        <div>
          <span>Mã phiếu: <strong>${escapeHtml(refLabel)}</strong></span>
          <small>Hotline: ${escapeHtml(restaurantPhone)} · Thời gian: ${escapeHtml(issuedTime)}</small>
          ${payment?.confirmed_by ? `<small>Thu ngân xác nhận: ${escapeHtml(payment.confirmed_by)}</small>` : ''}
        </div>
        <div>${statusBadge}</div>
      </div>
      <div class="receipt-table-wrap">
        <table class="receipt-table">
          <thead>
            <tr>
              <th scope="col">Món dùng</th>
              <th scope="col" class="col-qty">SL</th>
              <th scope="col" class="col-unit">Đơn giá</th>
              <th scope="col" class="col-total">Thành tiền</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <dl class="receipt-totals">
        <div><dt>Tạm tính (${targetOrders.length || 1} lần gọi)</dt><dd>${money(displaySubtotal)}</dd></div>
        <div><dt>Phí phục vụ (5%)</dt><dd>${money(displayServiceFee)}</dd></div>
        ${payment?.method ? `<div><dt>Phương thức</dt><dd>${escapeHtml(methodLabels[payment.method] || payment.method)}</dd></div>` : ''}
        <div class="grand"><dt>Tổng thanh toán</dt><dd>${money(finalTotal)}</dd></div>
      </dl>
      <p class="fine-print">Cảm ơn quý khách đã thưởng thức ẩm thực tại ${escapeHtml(restaurantName)}!</p>
      <div class="dialog-actions receipt-actions">
        <button type="button" class="button quiet" data-close="receipt-dialog">Đóng</button>
        <button type="button" class="button primary" data-print-receipt>🖨️ In phiếu hóa đơn</button>
      </div>
    </div>
  `;
  document.body.append(dialogEl);
  openDialogSafe(dialogEl);
}

window.showReceiptDialog = showReceiptDialog;

async function guardQrOrder() {
  if (!new Set(['menu', 'dish-detail', 'cart', 'status']).has(PAGE)) return true;
  window.__qrSessionWarning = null;
  const params = new URLSearchParams(location.search);
  const rawUrlTable = params.get('table');
  const urlTable = sanitizeTableCode(rawUrlTable);
  const urlToken = params.get('id')?.trim() || '';

  let qr = getQrSession();
  if (rawUrlTable !== null) {
    if (!urlTable) {
      window.__qrSessionWarning = {
        table: String(rawUrlTable).slice(0, 20),
        reason: 'invalid-table',
        message: 'Mã bàn trên đường dẫn QR không hợp lệ. Vui lòng quét lại mã QR tại bàn hoặc chọn bàn trống.'
      };
    } else {
      const valid = typeof validateQrSession === 'function'
        ? await validateQrSession(urlTable, urlToken)
        : true;
      if (!valid) {
        const tables = getStore('tables', appData.tables || []);
        const tObj = tables.find(t => t.id === urlTable);
        let msg = `Phiên QR của Bàn ${urlTable} đã hết hạn hoặc bị đóng. Vui lòng quét mã QR mới tại bàn.`;
        if (!tObj) msg = `Bàn ${urlTable} không tồn tại trong sơ đồ nhà hàng. Vui lòng chọn bàn hợp lệ.`;
        else if (tObj.status === 'cleaning') msg = `Bàn ${urlTable} đang được nhân viên dọn dẹp. Vui lòng chọn bàn khác hoặc chờ cấp QR mới.`;
        window.__qrSessionWarning = { table: urlTable, reason: 'expired-or-invalid', message: msg };
        sessionStorage.setItem('menumind:table', urlTable);
      } else {
        qr = setActiveTable(urlTable, urlToken, true);
      }
    }
  } else if (qr?.table) {
    sessionStorage.setItem('menumind:table', sanitizeTableCode(qr.table) || 'A01');
  } else {
    const existingTable = sanitizeTableCode(sessionStorage.getItem('menumind:table'));
    if (existingTable) {
      qr = setActiveTable(existingTable, '', sessionStorage.getItem('menumind:table-confirmed') === '1');
    } else {
      // Chế độ xem thực đơn tham khảo ban đầu — chưa gán cứng vào một bàn
      sessionStorage.setItem('menumind:table', 'A01');
    }
  }

  const activeCode = getActiveTable();
  const tablePayment = getTablePayment(activeCode);
  if (tablePayment) {
    localStorage.setItem('menumind:payment', JSON.stringify(tablePayment));
  } else {
    localStorage.removeItem('menumind:payment');
  }

  return true;
}

function pageHead(kicker, title, desc, actions = '') {
  return `<header class="page-head"><div><p class="kicker">${kicker}</p><h1>${title}</h1><p>${desc}</p></div>${actions ? `<div class="head-actions">${actions}</div>` : ''}</header>`;
}

function emptyState(title, detail, action = '') {
  return `<div class="empty-state"><span aria-hidden="true">⌕</span><h2>${title}</h2><p>${detail}</p>${action}</div>`;
}

function statusLabel(s) {
  return ({
    new: 'Mới nhận',
    cooking: 'Đang nấu',
    ready: 'Chờ phục vụ',
    served: 'Đã phục vụ',
    cancelled: 'Đã hủy',
    available: 'Sẵn sàng',
    occupied: 'Đang dùng',
    reserved: 'Đã đặt',
    cleaning: 'Đang dọn',
    active: 'Hoạt động',
    inactive: 'Vô hiệu',
    replied: 'Đã phản hồi',
    pending: 'Chờ thanh toán',
    paid: 'Đã thanh toán',
    failed: 'Thất bại',
    kitchen: 'Nhân viên bếp',
    manager: 'Quản lý',
    admin: 'Quản trị viên',
    service: 'Phục vụ'
  }[s] || s);
}

function badge(s) {
  const safeClass = String(s || '').replace(/[^a-z0-9_-]/gi, '');
  return `<span class="status ${escapeHtml(safeClass)}">${escapeHtml(statusLabel(s))}</span>`;
}

function isAlreadySeeded() {
  return localStorage.getItem('menumind:seeded') === '1';
}

function refreshAppDataFromStorage() {
  const seed = getStore('seed', fallbackData);
  const seeded = isAlreadySeeded();
  DATA_ENTITY_KEYS.forEach(key => {
    const stored = getStore(key, null);
    if (Array.isArray(stored)) {
      if (stored.length > 0 || seeded) {
        appData[key] = stored;
        return;
      }
    }
    if (seed && Array.isArray(seed[key])) {
      const cloned = JSON.parse(JSON.stringify(seed[key]));
      appData[key] = cloned;
      setStore(key, cloned, true);
    }
  });
}

// Liên kết dữ liệu đơn hàng & phiếu thanh toán mẫu ban đầu vào đúng phiên bàn đang mở
function bindSeedSessionsOnce() {
  if (typeof ensureTableSession !== 'function') return;
  const tables = getStore('tables', appData.tables || []);
  const orders = getStore('orders', appData.orders || []);
  const payments = getStore('payments', appData.payments || []);
  let ordersChanged = false;
  let paymentsChanged = false;

  tables.forEach(t => {
    if (t.status === 'occupied') {
      const sess = ensureTableSession(t.id, false);
      const tableOrderIds = [];
      orders.forEach(o => {
        if (o.table === t.id && !o.diningSessionId && !o.archivedSession && o.status !== 'cancelled') {
          o.diningSessionId = sess.id;
          ordersChanged = true;
        }
        if (o.table === t.id && o.diningSessionId === sess.id && o.status !== 'cancelled') {
          tableOrderIds.push(o.id);
        }
      });
      payments.forEach(p => {
        if (p.table_code === t.id && p.status === 'pending' && !p.dining_session_id) {
          p.dining_session_id = sess.id;
          if (!Array.isArray(p.orderIds) || !p.orderIds.length) {
            p.orderIds = tableOrderIds;
          }
          paymentsChanged = true;
        }
      });
    } else {
      // Các đơn hủy lịch sử ở bàn trống trong dữ liệu mẫu được đánh dấu lưu trữ để không lẫn vào lượt khách mới
      orders.forEach(o => {
        if (o.table === t.id && !o.diningSessionId && o.status === 'cancelled' && !o.archivedSession) {
          o.archivedSession = true;
          ordersChanged = true;
        }
      });
    }
  });

  if (ordersChanged) setStore('orders', orders, true);
  if (paymentsChanged) setStore('payments', payments, true);
}

function applySystemSettingsToDOM() {
  const settings = getStore('settings', null);
  if (!settings) return;
  document.documentElement.classList.toggle('high-contrast', Boolean(settings.dark));
  const brandNameEls = document.querySelectorAll('.site-header .brand span:last-child');
  brandNameEls.forEach(el => {
    if (settings.name) el.textContent = settings.name;
  });
}

function cacheData(data) {
  const seed = getStore('seed', fallbackData);
  const seeded = isAlreadySeeded();
  DATA_ENTITY_KEYS.forEach(key => {
    if (!data[key] || !Array.isArray(data[key]) || data[key].length === 0) {
      const existing = getStore(key, null);
      if (Array.isArray(existing) && (existing.length > 0 || seeded)) {
        data[key] = existing;
      } else if (seed && Array.isArray(seed[key])) {
        data[key] = JSON.parse(JSON.stringify(seed[key]));
      }
    }
  });
  appData = data;
  Object.entries(data).forEach(([key, value]) => {
    if (Array.isArray(value) && value.length === 0) {
      const existing = getStore(key, null);
      if (Array.isArray(existing) && existing.length > 0) return;
    }
    setStore(key, value, true);
  });
}

// Kiểm tra người dùng có đang gõ phím, có biểu mẫu chưa lưu (dirty), sửa nội dung AI hoặc mở hộp thoại không
function isUserInteractingWithForm() {
  if (document.querySelector('dialog[open]')) return true;
  if (document.querySelector('details[open]')) return true;
  if (document.querySelector('[data-dirty="true"]')) return true;
  const active = document.activeElement;
  if (!active || active === document.body) return false;
  if (active.isContentEditable) return true;
  const tag = active.tagName?.toLowerCase();
  if (tag === 'textarea' || tag === 'select') return true;
  if (tag === 'input' && !['checkbox', 'radio', 'button', 'submit'].includes(active.type)) {
    return true;
  }
  return false;
}

let pendingRenderQueued = false;
function triggerRealtimeRender(changedKey = '') {
  if (pendingRenderQueued) return;
  pendingRenderQueued = true;
  const flush = () => {
    pendingRenderQueued = false;
    refreshAppDataFromStorage();
    applySystemSettingsToDOM();
    if (typeof updateCartCount === 'function') updateCartCount();
    if (typeof updateRolePill === 'function') updateRolePill();
    if (typeof syncSidebarBadges === 'function') syncSidebarBadges();

    if (typeof currentRenderFn === 'function' && !isUserInteractingWithForm()) {
      currentRenderFn();
    }
  };
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(flush);
  } else {
    Promise.resolve().then(flush);
  }
}

// Lắng nghe đồng bộ thời gian thực từ BroadcastChannel và sự kiện storage
if (realtimeChannel) {
  realtimeChannel.onmessage = event => {
    const data = event.data;
    if (!data || data.type !== 'store:update') return;
    triggerRealtimeRender(data.key);

    const activeTable = getActiveTable();
    const matchesTable = !data.tableCode || String(data.tableCode).toUpperCase() === activeTable;

    if (data.key === 'orders' && ['kitchen-board', 'kitchen-alerts'].includes(PAGE) && data.sourcePage === 'cart') {
      toast('🔔 Có đơn gọi món mới vừa gửi vào bếp!', 'info');
    } else if (data.key === 'payments' && PAGE === 'manager-payments' && data.sourcePage === 'status') {
      toast('💳 Có bàn vừa gửi yêu cầu thanh toán mới!', 'info');
    } else if (data.key === 'orders' && PAGE === 'status' && data.sourcePage?.startsWith('kitchen') && matchesTable) {
      toast(`🍽️ Tiến độ món ăn Bàn ${activeTable} vừa được cập nhật!`, 'info');
    } else if (data.key === 'payments' && PAGE === 'status' && data.sourcePage === 'manager-payments' && matchesTable) {
      toast(`✓ Thu ngân đã xác nhận thanh toán cho Bàn ${activeTable}!`);
    }
  };
}

window.addEventListener('storage', event => {
  if (!event.key || !event.key.startsWith('menumind:')) return;
  const shortKey = event.key.replace('menumind:', '');
  triggerRealtimeRender(shortKey);
});

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && typeof currentRenderFn === 'function') {
      triggerRealtimeRender('visibility');
    }
  });
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
  if (typeof AbortController === 'undefined') {
    return fetch(url, options);
  }
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

async function bootPage(renderPage) {
  currentRenderFn = renderPage;
  getBootTimestamp();
  const alreadySeeded = isAlreadySeeded();

  // Đảm bảo skip-link focus hoạt động nhất quán trên mọi màn hình
  const mainEl = document.querySelector('#main-content');
  if (mainEl && typeof mainEl.setAttribute === 'function' && !mainEl.hasAttribute?.('tabindex')) {
    mainEl.setAttribute('tabindex', '-1');
  }

  // 1. Nạp dữ liệu mẫu lần đầu từ app-data.json nhưng bảo toàn mọi chỉnh sửa của người dùng ở các lần tải sau
  try {
    const res = await fetchWithTimeout(`${ROOT}/assets/data/app-data.json`, { cache: 'no-store' }, 4000);
    if (res.ok) {
      const localSeed = await res.json();
      setStore('seed', localSeed, true);

      DATA_ENTITY_KEYS.forEach(key => {
        const current = getStore(key, null);
        if (!Array.isArray(current) || (!alreadySeeded && current.length === 0)) {
          setStore(key, JSON.parse(JSON.stringify(localSeed[key] || [])), true);
        } else if (key === 'orders') {
          let patched = false;
          current.forEach(o => {
            if (!o.total && Array.isArray(o.items)) {
              const sub = o.items.reduce((s, x) => {
                const m = (localSeed.menuItems || []).find(i => i.id === x.menuId);
                x.unitPrice = x.unitPrice || m?.price || 0;
                return s + x.unitPrice * (Number(x.qty) || 1);
              }, 0);
              o.subtotal = sub;
              o.serviceFee = Math.round(sub * 0.05);
              o.total = sub + o.serviceFee;
              patched = true;
            }
          });
          if (patched) setStore('orders', current, true);
        }
      });
      localStorage.setItem('menumind:seeded', '1');
    }
  } catch (err) {
    if (!localStorage.getItem('menumind:seed')) {
      setStore('seed', fallbackData, true);
    }
    DATA_ENTITY_KEYS.forEach(key => {
      const current = getStore(key, null);
      if (!Array.isArray(current) || (!alreadySeeded && current.length === 0)) {
        setStore(key, JSON.parse(JSON.stringify(fallbackData[key] || [])), true);
      }
    });
    localStorage.setItem('menumind:seeded', '1');
  }

  refreshAppDataFromStorage();
  bindSeedSessionsOnce();

  // 2. Thử đồng bộ từ Supabase nếu có phiên đăng nhập thực
  if (typeof configureSupabase === 'function') {
    await configureSupabase();
    try {
      const remote = typeof readRemoteData === 'function' ? await readRemoteData() : null;
      if (remote && remote.menuItems && remote.menuItems.length) {
        cacheData(remote);
      }
    } catch (remoteError) {
      console.warn('Chế độ đồng bộ cục bộ thời gian thực đang bật.');
    }
  }

  if (!Array.isArray(appData.menuItems)) {
    appData = JSON.parse(JSON.stringify(getStore('seed', fallbackData)));
  }

  if (!(await guardQrOrder())) return;
  if (!guardPage()) return;

  applySystemSettingsToDOM();
  renderPage();
  if (typeof syncSidebarBadges === 'function') syncSidebarBadges();
  if (typeof updateRolePill === 'function') updateRolePill();

  // Bộ đếm nhịp thời gian thực (tạm dừng khi tab ẩn để tiết kiệm pin & không phá biểu mẫu)
  if (realtimeTickerId) clearInterval(realtimeTickerId);
  realtimeTickerId = setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (['home', 'status', 'kitchen-board', 'kitchen-detail', 'kitchen-alerts', 'admin-sales', 'manager-tables', 'manager-payments'].includes(PAGE)) {
      triggerRealtimeRender('tick');
    }
  }, 15000);
}

// Chỉ đặt lại cấu hình hiển thị (an toàn — không xóa đơn hàng, nhân sự hay thực đơn)
function resetSettingsOnly(defaults = null) {
  const fallbackSettings = defaults || {
    name: 'MenuMind Bistro',
    phone: '024 7300 1220',
    currency: 'VND',
    alerts: true,
    alertTime: 15,
    dark: false,
    language: 'vi'
  };
  setStore('settings', { ...fallbackSettings, updatedAt: new Date().toISOString() });
  applySystemSettingsToDOM();
  return fallbackSettings;
}
window.resetSettingsOnly = resetSettingsOnly;

// Khôi phục toàn bộ dữ liệu mẫu nhà hàng về trạng thái sạch ban đầu
async function resetAllRestaurantData() {
  const seed = getStore('seed', fallbackData) || fallbackData;
  const keysToClear = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('menumind:') && k !== 'menumind:theme') {
      keysToClear.push(k);
    }
  }
  keysToClear.forEach(k => localStorage.removeItem(k));
  const nowStr = String(Date.now());
  localStorage.setItem('menumind:bootTime', nowStr);
  try { sessionStorage.setItem('menumind:bootTime', nowStr); } catch {}

  setStore('seed', seed, true);
  DATA_ENTITY_KEYS.forEach(key => {
    if (seed[key]) setStore(key, JSON.parse(JSON.stringify(seed[key])), true);
  });
  localStorage.setItem('menumind:seeded', '1');
  refreshAppDataFromStorage();
  bindSeedSessionsOnce();

  if (typeof updateCartCount === 'function') updateCartCount();
  if (typeof syncSidebarBadges === 'function') syncSidebarBadges();
  realtimeChannel?.postMessage({ type: 'store:update', key: 'all', timestamp: Date.now(), sourcePage: PAGE });
}
window.resetAllRestaurantData = resetAllRestaurantData;

// Global modal & interaction listeners
document.addEventListener('click', async e => {
  const b = e.target.closest('button, a');
  if (!b) return;
  if (b.dataset.open) {
    openDialogSafe(document.querySelector(`#${b.dataset.open}`), { returnFocusTo: b });
  }
  if (b.dataset.close) {
    closeDialogSafe(document.querySelector(`#${b.dataset.close}`));
  }
  if (b.hasAttribute('data-print-qr')) {
    printDialogWithMode('print-qr');
  }
  if (b.hasAttribute('data-print-receipt')) {
    printDialogWithMode('print-receipt');
  }
  if (b.hasAttribute('data-copy-qr')) {
    const input = document.querySelector('#qr-order-url');
    if (input) {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(input.value || '');
        } else {
          input.select?.();
          document.execCommand?.('copy');
        }
        toast('Đã sao chép liên kết QR vào bộ nhớ tạm');
      } catch {
        input.select?.();
        document.execCommand?.('copy');
        toast('Đã chọn liên kết QR để sao chép');
      }
    }
  }
  if (b.hasAttribute('data-open-table-picker')) {
    e.preventDefault();
    showTablePickerDialog();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const openDialogs = [...document.querySelectorAll('dialog[open]')];
    const topmost = openDialogs[openDialogs.length - 1];
    if (topmost) {
      e.preventDefault();
      closeDialogSafe(topmost);
    }
  }
});

document.addEventListener('error', e => {
  if (!(e.target instanceof HTMLImageElement) || !e.target.matches('.dish-photo, .detail-photo, .mini-food-photo, .tiny-food-photo')) return;
  e.target.hidden = true;
  if (e.target.nextElementSibling?.classList.contains('dish-fallback')) {
    e.target.nextElementSibling.hidden = false;
  }
}, true);
