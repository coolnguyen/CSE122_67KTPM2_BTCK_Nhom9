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
// Hỗ trợ cả chữ ký (btn, asyncFn, optsOrLabel) và (lockKey, btn, asyncFn, loadingText)
const busyActionLocks = new Set();
const busyElementLocks = typeof WeakSet !== 'undefined' ? new WeakSet() : null;

async function withBusyAction(arg1, arg2, arg3, arg4 = '') {
  let lockKey = '';
  let btn = null;
  let asyncFn = null;
  let loadingText = '';

  if (typeof arg2 === 'function') {
    // Chữ ký 2/3 tham số: withBusyAction(btn, asyncFn, optsOrLabel)
    btn = arg1 && typeof arg1 === 'object' ? arg1 : null;
    lockKey = typeof arg1 === 'string' ? arg1 : '';
    asyncFn = arg2;
    loadingText = typeof arg3 === 'string'
      ? arg3
      : String(arg3?.busyLabel || arg3?.loadingText || '');
  } else {
    // Chữ ký 4 tham số: withBusyAction(lockKey, btn, asyncFn, loadingText)
    lockKey = String(arg1 || '');
    btn = arg2 && typeof arg2 === 'object' ? arg2 : null;
    asyncFn = arg3;
    loadingText = typeof arg4 === 'string'
      ? arg4
      : String(arg4?.busyLabel || arg4?.loadingText || '');
  }

  if (typeof asyncFn !== 'function') return { skipped: true };
  if (lockKey && busyActionLocks.has(lockKey)) return { skipped: true };
  if (btn && busyElementLocks && busyElementLocks.has(btn)) return { skipped: true };

  if (lockKey) busyActionLocks.add(lockKey);
  if (btn && busyElementLocks) busyElementLocks.add(btn);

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
    if (lockKey) busyActionLocks.delete(lockKey);
    if (btn && busyElementLocks) busyElementLocks.delete(btn);
    if (btn && btn.isConnected !== false) {
      btn.disabled = Boolean(wasDisabled);
      btn.removeAttribute?.('aria-busy');
      btn.classList?.remove('btn-busy');
      if (loadingText && originalText !== undefined) btn.textContent = originalText;
    }
  }
}
window.withBusyAction = withBusyAction;

// Phát thông báo chuẩn Screen Reader qua vùng aria-live chuyên dụng
function announceSR(message) {
  if (!message || !document?.body || typeof document.createElement !== 'function') return;
  let region = document.querySelector('#sr-announcer');
  if (!region) {
    region = document.createElement('div');
    region.id = 'sr-announcer';
    region.className = 'sr-only';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'true');
    document.body.append(region);
  }
  region.textContent = '';
  setTimeout(() => {
    if (region) region.textContent = String(message);
  }, 30);
}
window.announceSR = announceSR;

// Định dạng ô CSV chuẩn RFC 4180 & chống CSV Formula Injection (=, +, -, @, \t, \r)
function formatCsvCell(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  let str = String(value ?? '');
  if (/^-?\d+(\.\d+)?$/.test(str.trim())) {
    return str.trim();
  }
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename, headers, rows) {
  const lines = [];
  if (Array.isArray(headers) && headers.length) {
    lines.push(headers.map(formatCsvCell).join(','));
  }
  (rows || []).forEach(row => {
    lines.push((Array.isArray(row) ? row : [row]).map(formatCsvCell).join(','));
  });
  const csvContent = '\uFEFF' + lines.join('\r\n');
  if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return csvContent;
  }
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'menumind-export.csv';
  document.body?.appendChild?.(link);
  link.click?.();
  link.remove?.();
  setTimeout(() => URL.revokeObjectURL?.(url), 500);
  return csvContent;
}
window.formatCsvCell = formatCsvCell;
window.downloadCsvFile = downloadCsvFile;

// Chuông WebAudio cho Bếp & Thu ngân (tái sử dụng 1 AudioContext duy nhất, an toàn khi headless)
const SOUND_MUTED_KEY = 'menumind:soundMuted';
let sharedAudioCtx = null;

function isSoundMuted() {
  try {
    return localStorage.getItem(SOUND_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

function toggleSoundMuted(forceValue = undefined) {
  const next = forceValue !== undefined ? Boolean(forceValue) : !isSoundMuted();
  try {
    localStorage.setItem(SOUND_MUTED_KEY, next ? '1' : '0');
  } catch {}
  return next;
}

function playNotificationChime(kind = 'order') {
  if (isSoundMuted()) return false;
  const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AudioCtx) return false;
  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume?.().catch?.(() => {});
    }
    const ctx = sharedAudioCtx;
    const notes = kind === 'alert'
      ? [{ f: 880, d: 0.14, t: 0 }, { f: 880, d: 0.16, t: 0.18 }]
      : kind === 'payment'
        ? [{ f: 659.25, d: 0.12, t: 0 }, { f: 987.77, d: 0.18, t: 0.13 }]
        : [{ f: 523.25, d: 0.12, t: 0 }, { f: 783.99, d: 0.2, t: 0.13 }];
    const base = ctx.currentTime;
    notes.forEach(n => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f, base + n.t);
      gain.gain.setValueAtTime(0.001, base + n.t);
      gain.gain.exponentialRampToValueAtTime(0.14, base + n.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, base + n.t + n.d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(base + n.t);
      osc.stop(base + n.t + n.d + 0.02);
    });
    return true;
  } catch {
    return false;
  }
}
window.isSoundMuted = isSoundMuted;
window.toggleSoundMuted = toggleSoundMuted;
window.playNotificationChime = playNotificationChime;

// Chuông gọi phục vụ tại bàn (Service Bell — tự động hết hạn sau 4 giờ tránh thông báo ma)
const SERVICE_CALL_TTL_MS = 4 * 3600 * 1000;

function getServiceCalls() {
  const list = getStore('serviceCalls', []);
  if (!Array.isArray(list)) return [];
  const now = Date.now();
  let mutated = false;
  list.forEach(c => {
    if (c && c.status === 'open') {
      const ts = new Date(c.createdAt || 0).getTime();
      if (!Number.isFinite(ts) || (now - ts) > SERVICE_CALL_TTL_MS) {
        c.status = 'expired';
        mutated = true;
      }
    }
  });
  if (mutated) setStore('serviceCalls', list, true);
  return list;
}

function sendServiceCall(tableCode, reason, note = '') {
  const code = sanitizeTableCode(tableCode) || getActiveTable();
  const cleanReason = String(reason || 'Hỗ trợ tại bàn').trim().slice(0, 80);
  const calls = getServiceCalls();
  // Tránh spam trùng cùng yêu cầu đang mở trong 5 phút
  const recentDup = calls.find(c =>
    c.status === 'open' &&
    c.table === code &&
    c.reason === cleanReason &&
    (Date.now() - new Date(c.createdAt).getTime()) < 300000
  );
  if (recentDup) return recentDup;
  const entry = {
    id: `sc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    table: code,
    reason: cleanReason,
    note: String(note || '').trim().slice(0, 140),
    status: 'open',
    createdAt: new Date().toISOString()
  };
  calls.unshift(entry);
  setStore('serviceCalls', calls.slice(0, 40), false, { tableCode: code });
  return entry;
}

function resolveServiceCall(callId) {
  const calls = getServiceCalls();
  const item = calls.find(c => c.id === callId);
  if (!item) return false;
  item.status = 'resolved';
  item.resolvedAt = new Date().toISOString();
  setStore('serviceCalls', calls, false, { tableCode: item.table });
  return true;
}

function resolveTableServiceCalls(tableCode) {
  const code = sanitizeTableCode(tableCode);
  if (!code) return 0;
  const calls = getServiceCalls();
  let count = 0;
  const nowIso = new Date().toISOString();
  calls.forEach(c => {
    if (c && c.status === 'open' && String(c.table || '').toUpperCase() === code) {
      c.status = 'resolved';
      c.resolvedAt = nowIso;
      count += 1;
    }
  });
  if (count > 0) setStore('serviceCalls', calls, false, { tableCode: code });
  return count;
}
window.getServiceCalls = getServiceCalls;
window.sendServiceCall = sendServiceCall;
window.resolveServiceCall = resolveServiceCall;
window.resolveTableServiceCalls = resolveTableServiceCalls;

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

const uid = prefix => `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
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

function getBillingRates(settingsOverride = null) {
  const cfg = settingsOverride || getStore('settings', null) || {};
  const rawService = cfg.serviceFeeRate !== undefined && cfg.serviceFeeRate !== '' ? Number(cfg.serviceFeeRate) : 5;
  const rawVat = cfg.vatRate !== undefined && cfg.vatRate !== '' ? Number(cfg.vatRate) : 0;
  const serviceFeeRate = Number.isFinite(rawService) ? Math.min(20, Math.max(0, rawService)) : 5;
  const vatRate = Number.isFinite(rawVat) ? Math.min(15, Math.max(0, rawVat)) : 0;
  return { serviceFeeRate, vatRate };
}

function calculateSessionTotals(ordersOrSubtotal, settingsOverride = null, discountVnd = 0) {
  const { serviceFeeRate, vatRate } = getBillingRates(settingsOverride);
  let subtotal = 0;
  if (typeof ordersOrSubtotal === 'number') {
    subtotal = Math.max(0, Math.round(ordersOrSubtotal));
  } else if (Array.isArray(ordersOrSubtotal)) {
    const menuItems = getStore('menuItems', appData.menuItems || []);
    ordersOrSubtotal.forEach(o => {
      if (!o || o.status === 'cancelled') return;
      if (Array.isArray(o.items) && o.items.length > 0) {
        o.items.forEach(x => {
          if (x.voided) return;
          const m = menuItems.find(i => i.id === x.menuId);
          subtotal += Number(x.unitPrice || m?.price || 0) * Math.max(1, Number(x.qty) || 1);
        });
      } else if (Number(o.subtotal) > 0) {
        subtotal += Number(o.subtotal);
      } else if (Number(o.total) > 0) {
        const denom = 1 + (serviceFeeRate + vatRate) / 100;
        subtotal += Math.round(Number(o.total) / Math.max(1, denom));
      }
    });
  }
  const discount = Math.min(subtotal, Math.max(0, Math.round(Number(discountVnd) || 0)));
  const discountedSubtotal = Math.max(0, subtotal - discount);
  const serviceFee = Math.round(discountedSubtotal * (serviceFeeRate / 100));
  const vatAmount = Math.round((discountedSubtotal + serviceFee) * (vatRate / 100));
  const grandTotal = discountedSubtotal + serviceFee + vatAmount;
  return {
    subtotal,
    discount,
    discountedSubtotal,
    serviceFeeRate,
    serviceFee,
    vatRate,
    vatAmount,
    grandTotal
  };
}

function calculateOrderTotal(order) {
  if (!order) return 0;
  const { serviceFeeRate, vatRate } = getBillingRates();
  // Nếu giữ mức mặc định (5% phí, 0% VAT) và đơn đã lưu total hợp lệ, trả về total cố định của đơn
  if (serviceFeeRate === 5 && vatRate === 0 && Number(order.total) > 0 && !(order.items || []).some(i => i.voided)) {
    return Number(order.total);
  }
  return calculateSessionTotals([order]).grandTotal;
}

window.getBillingRates = getBillingRates;
window.calculateSessionTotals = calculateSessionTotals;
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
const openDialogStack = [];
window.openDialogStack = openDialogStack;

function removeFromDialogStack(dialogEl) {
  const idx = openDialogStack.lastIndexOf(dialogEl);
  if (idx >= 0) openDialogStack.splice(idx, 1);
}

function restoreDialogFocus(dialogEl) {
  if (!dialogEl) return;
  removeFromDialogStack(dialogEl);
  if (!dialogReturnFocus) return;
  const prev = dialogReturnFocus.get(dialogEl);
  dialogReturnFocus.delete(dialogEl);
  const topRemaining = openDialogStack.length > 0 ? openDialogStack[openDialogStack.length - 1] : null;
  if (topRemaining && topRemaining.open && topRemaining.isConnected !== false) {
    const insideTop = prev && (typeof topRemaining.contains === 'function' ? topRemaining.contains(prev) : true);
    const target = insideTop
      ? prev
      : (topRemaining.querySelector?.('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])') || topRemaining);
    if (target && target !== document.body && target.isConnected !== false && typeof target.focus === 'function') {
      try { target.focus(); } catch {}
    }
    return;
  }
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
  const alreadyOpen = Boolean(dialogEl.open);
  if (dialogReturnFocus && !alreadyOpen) {
    const inherited = options.inheritReturnFocusFrom ? dialogReturnFocus.get(options.inheritReturnFocusFrom) : null;
    const trigger = options.returnFocusTo || inherited || document?.activeElement;
    const insideSelf = typeof dialogEl.contains === 'function' && trigger ? dialogEl.contains(trigger) : false;
    if (trigger && trigger !== document.body && !insideSelf) {
      dialogReturnFocus.set(dialogEl, trigger);
    }
  }
  attachDialogEnhancements(dialogEl);
  removeFromDialogStack(dialogEl);
  openDialogStack.push(dialogEl);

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
  removeFromDialogStack(dialogEl);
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

// Hỗ trợ in riêng biệt cho Mã QR, Phiếu Hóa Đơn hoặc Biên bản Z-Report không xung đột CSS @media print
function printDialogWithMode(modeClass) {
  document.body.classList.remove('print-qr', 'print-receipt', 'print-zreport');
  if (modeClass) document.body.classList.add(modeClass);
  const cleanup = () => {
    document.body.classList.remove('print-qr', 'print-receipt', 'print-zreport');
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

function hasStaffSession(allowedRoles = null) {
  const staff = getAuthSession()?.staff;
  if (!staff || !staff.role) return false;
  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    return allowedRoles.includes(staff.role);
  }
  return true;
}
window.hasStaffSession = hasStaffSession;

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
        <button type="button" class="button quiet" data-close="diner-table-picker-dialog">${isBrowsing ? 'Tiếp tục xem tham khảo' : 'Đóng'}</button>
      </div>
    </div>
  `;

  const applySelection = async code => {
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
    const isJoiningOccupied = target.status === 'occupied' && (isBrowsing || clean !== currentTable) && !hasStaffSession();
    if (isJoiningOccupied) {
      const ok = await confirmAction({
        title: `Xác nhận ngồi cùng Bàn ${clean}`,
        message: `Bàn ${clean} (${target.zone}) hiện đang có khách phục vụ. Chỉ chọn tiếp tục nếu bạn thực sự đang ngồi cùng bàn này để tránh gọi nhầm món vào hóa đơn người khác.`,
        confirmLabel: `Đúng, tôi ngồi Bàn ${clean}`,
        cancelLabel: 'Chọn bàn khác',
        tone: 'primary'
      });
      if (!ok) return;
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
  openDialogSafe(dialogEl, { returnFocusTo: options.returnFocusTo, inheritReturnFocusFrom: options.inheritReturnFocusFrom });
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

  // Gom nhóm món ăn trùng nhau trong hóa đơn (bỏ qua các món bếp đã đánh dấu hủy món)
  const aggregatedMap = new Map();
  targetOrders.forEach(order => {
    (order.items || []).forEach(line => {
      if (line.voided) return;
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
  const discountVnd = Number(payment?.discount || 0);
  const totals = calculateSessionTotals(computedSubtotal, settings, discountVnd);

  const isPaidReceipt = Boolean(payment && payment.status === 'paid');
  const hasPaidSnapshot = Boolean(
    isPaidReceipt &&
    Number.isFinite(Number(payment.subtotal)) &&
    Number(payment.subtotal) > 0
  );

  let finalTotal;
  let displaySubtotal;
  let displayDiscount = totals.discount;
  let displayServiceFeeRate = totals.serviceFeeRate;
  let displayServiceFee;
  let displayVatRate = totals.vatRate;
  let displayVat;

  if (hasPaidSnapshot) {
    displaySubtotal = Number(payment.subtotal);
    displayDiscount = Math.max(0, Number(payment.discount || 0));
    displayServiceFeeRate = Number.isFinite(Number(payment.service_fee_rate))
      ? Number(payment.service_fee_rate)
      : totals.serviceFeeRate;
    displayServiceFee = Number.isFinite(Number(payment.service_fee))
      ? Number(payment.service_fee)
      : Math.round(Math.max(0, displaySubtotal - displayDiscount) * (displayServiceFeeRate / 100));
    displayVatRate = Number.isFinite(Number(payment.vat_rate))
      ? Number(payment.vat_rate)
      : totals.vatRate;
    displayVat = Number.isFinite(Number(payment.vat_amount))
      ? Number(payment.vat_amount)
      : Math.round((Math.max(0, displaySubtotal - displayDiscount) + displayServiceFee) * (displayVatRate / 100));
    finalTotal = Number.isFinite(Number(payment.amount)) ? Number(payment.amount) : totals.grandTotal;
  } else if (isPaidReceipt && Number.isFinite(Number(payment.amount)) && Number(payment.amount) > 0) {
    finalTotal = Number(payment.amount);
    displayDiscount = Math.max(0, Number(payment.discount || 0));
    displayServiceFeeRate = Number.isFinite(Number(payment.service_fee_rate))
      ? Number(payment.service_fee_rate)
      : totals.serviceFeeRate;
    displayVatRate = Number.isFinite(Number(payment.vat_rate))
      ? Number(payment.vat_rate)
      : totals.vatRate;
    const rateFactor = (1 + displayServiceFeeRate / 100) * (1 + displayVatRate / 100);
    if (!isArchivedStandalonePaid && computedSubtotal > 0) {
      displaySubtotal = computedSubtotal;
      const net = Math.max(0, displaySubtotal - displayDiscount);
      displayServiceFee = Number.isFinite(Number(payment.service_fee))
        ? Number(payment.service_fee)
        : Math.max(0, Math.round(net * (displayServiceFeeRate / 100)));
      displayVat = Number.isFinite(Number(payment.vat_amount))
        ? Number(payment.vat_amount)
        : Math.max(0, finalTotal - net - displayServiceFee);
    } else {
      displaySubtotal = Math.round(finalTotal / Math.max(1, rateFactor));
      displayServiceFee = Math.max(0, finalTotal - displaySubtotal);
      displayVat = 0;
    }
  } else {
    finalTotal = isArchivedStandalonePaid
      ? Number(payment?.amount || 0)
      : (totals.grandTotal > 0 ? totals.grandTotal : Number(payment?.amount || 0));
    const rateFactor = (1 + totals.serviceFeeRate / 100) * (1 + totals.vatRate / 100);
    displaySubtotal = (!isArchivedStandalonePaid && computedSubtotal > 0)
      ? totals.subtotal
      : Math.round(finalTotal / Math.max(1, rateFactor));
    displayServiceFee = (!isArchivedStandalonePaid && computedSubtotal > 0)
      ? totals.serviceFee
      : Math.max(0, finalTotal - displaySubtotal);
    displayVat = (!isArchivedStandalonePaid && computedSubtotal > 0) ? totals.vatAmount : 0;
  }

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
        ${displayDiscount > 0 ? `<div><dt>Giảm giá / Ưu đãi</dt><dd>−${money(displayDiscount)}</dd></div>` : ''}
        <div><dt>Phí phục vụ (${displayServiceFeeRate}%)</dt><dd>${money(displayServiceFee)}</dd></div>
        ${displayVat > 0 ? `<div><dt>Thuế VAT (${displayVatRate}%)</dt><dd>${money(displayVat)}</dd></div>` : ''}
        ${payment?.method ? `<div><dt>Phương thức</dt><dd>${escapeHtml(methodLabels[payment.method] || payment.method)}</dd></div>` : ''}
        <div class="grand"><dt>Tổng thanh toán</dt><dd>${money(finalTotal)}</dd></div>
        ${Number(payment?.cash_tendered) > 0 ? `<div><dt>Khách đưa</dt><dd>${money(payment.cash_tendered)}</dd></div>` : ''}
        ${Number(payment?.cash_change) > 0 ? `<div><dt>Tiền thừa trả khách</dt><dd>${money(payment.cash_change)}</dd></div>` : ''}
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
let deferredRealtimeBannerEl = null;

function patchLiveWaitNodes() {
  const nodes = document.querySelectorAll?.('[data-live-wait-order]');
  const avgNodes = document.querySelectorAll?.('[data-live-avg-wait]');
  if ((!nodes || !nodes.length) && (!avgNodes || !avgNodes.length)) return false;
  const orders = getStore('orders', appData.orders || []);
  const threshold = getAlertThreshold();
  const alertsOn = isLateAlertEnabled();
  if (nodes && nodes.length) {
    nodes.forEach(el => {
      const id = el.dataset.liveWaitOrder;
      const o = orders.find(x => x.id === id);
      if (!o) return;
      const done = ['served', 'cancelled'].includes(o.status);
      const wait = getOrderWait(o);
      const isLate = alertsOn && wait >= threshold && !done;
      const label = formatOrderWaitLabel(o);
      el.textContent = isLate && el.dataset.liveWaitSuffix !== 'none' ? `${label} · Trễ` : label;
      el.classList?.toggle('late', isLate);
    });
  }
  if (avgNodes && avgNodes.length) {
    const activeOrders = orders.filter(o => ['new', 'cooking', 'ready'].includes(o.status));
    const avg = activeOrders.length
      ? Math.round(activeOrders.reduce((s, o) => s + getOrderWait(o), 0) / activeOrders.length)
      : 0;
    avgNodes.forEach(el => {
      el.textContent = `${avg} phút`;
    });
  }
  return true;
}

function showDeferredRealtimeBanner() {
  if (!document?.body || typeof document.createElement !== 'function') return;
  if (deferredRealtimeBannerEl && deferredRealtimeBannerEl.isConnected !== false) return;
  const banner = document.createElement('div');
  banner.id = 'realtime-deferred-banner';
  banner.className = 'realtime-deferred-banner';
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.innerHTML = `
    <span>↻ Dữ liệu vừa thay đổi ở tab khác — tạm dừng làm mới để giữ nội dung bạn đang nhập.</span>
    <button type="button" class="button small primary" data-action="apply-deferred-render">Cập nhật ngay</button>
    <button type="button" class="icon-button" data-action="dismiss-deferred-banner" aria-label="Đóng thông báo">×</button>
  `;
  deferredRealtimeBannerEl = banner;
  const main = document.querySelector('#main-content') || document.body;
  if (typeof main.insertBefore === 'function' && main.firstChild) {
    main.insertBefore(banner, main.firstChild);
  } else {
    document.body.append(banner);
  }
}

function clearDeferredRealtimeBanner() {
  if (deferredRealtimeBannerEl) {
    deferredRealtimeBannerEl.remove?.();
    deferredRealtimeBannerEl = null;
  }
  document.querySelector('#realtime-deferred-banner')?.remove?.();
}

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

    // Nhịp 15 giây: ưu tiên vá text [data-live-wait-order] không phá DOM để không làm gián đoạn bàn phím/screen reader
    if (changedKey === 'tick' && patchLiveWaitNodes()) {
      return;
    }

    if (typeof currentRenderFn === 'function') {
      if (!isUserInteractingWithForm()) {
        clearDeferredRealtimeBanner();
        currentRenderFn();
      } else if (changedKey && changedKey !== 'tick' && changedKey !== 'visibility') {
        showDeferredRealtimeBanner();
      }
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
      playNotificationChime('order');
      toast('🔔 Có đơn gọi món mới vừa gửi vào bếp!', 'info');
      announceSR('Có đơn gọi món mới vừa gửi vào bếp');
    } else if (data.key === 'payments' && PAGE === 'manager-payments' && data.sourcePage === 'status') {
      playNotificationChime('payment');
      toast('💳 Có bàn vừa gửi yêu cầu thanh toán mới!', 'info');
      announceSR('Có bàn vừa gửi yêu cầu thanh toán mới');
    } else if (data.key === 'serviceCalls' && ['manager-tables', 'manager-payments'].includes(PAGE)) {
      playNotificationChime('alert');
      toast(`🛎️ Bàn ${data.tableCode || ''} vừa bấm chuông gọi phục vụ!`, 'info');
      announceSR(`Bàn ${data.tableCode || ''} vừa gọi phục vụ`);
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
    serviceFeeRate: 5,
    vatRate: 0,
    alerts: true,
    alertTime: 15,
    dark: false,
    language: 'vi',
    bankName: '',
    bankAccount: '',
    bankHolder: ''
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

  // Dọn các bộ lọc và bản nháp tạm trên sessionStorage (giữ nguyên phiên đăng nhập nhân viên)
  try {
    const sessKeys = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('menumind:') && k !== 'menumind:session') {
        sessKeys.push(k);
      }
    }
    sessKeys.forEach(k => sessionStorage.removeItem(k));
  } catch {}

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

// ==========================================================================
// BẢNG LỆNH NHANH (COMMAND PALETTE ⌘K / CTRL+K) & PHÍM TẮT HỆ THỐNG (/, ?)
// ==========================================================================
window.__pageShortcuts = [];
function registerPageShortcuts(items = []) {
  window.__pageShortcuts = Array.isArray(items) ? items : [];
}
window.registerPageShortcuts = registerPageShortcuts;

function resolvePageUrl(file) {
  if (file === 'index.html') return `${ROOT}/index.html`;
  return `${ROOT}/pages/${file}`;
}

function getCommandPaletteItems(query = '') {
  const session = getAuthSession();
  const role = session?.staff?.role || null;
  const items = [];

  const navCatalog = [
    { id: 'nav-home', group: 'Điều hướng', title: 'Trang chủ & Chọn bàn QR', subtitle: 'Tổng quan bàn và mở thực đơn', href: resolvePageUrl('index.html'), keywords: 'home trang chu chon ban qr', roles: null },
    { id: 'nav-menu', group: 'Điều hướng', title: 'Thực đơn thực khách', subtitle: 'Xem món ăn & Gợi ý AI khẩu vị', href: resolvePageUrl('diner-menu.html'), keywords: 'thuc don menu mon an goi mon', roles: null },
    { id: 'nav-cart', group: 'Điều hướng', title: 'Giỏ món tại bàn', subtitle: 'Kiểm tra giỏ và gửi đơn vào bếp', href: resolvePageUrl('diner-table-order.html'), keywords: 'gio mon dat hang checkout cart', roles: null },
    { id: 'nav-status', group: 'Điều hướng', title: 'Theo dõi đơn & Thanh toán', subtitle: 'Tiến độ món và yêu cầu thanh toán', href: resolvePageUrl('diner-order-status.html'), keywords: 'theo doi don thanh toan status hoa don', roles: null },
    { id: 'nav-kitchen', group: 'Vận hành', title: 'Bảng điều phối bếp (KDS)', subtitle: 'Nhận nấu, tích món và báo xong', href: resolvePageUrl('kitchen-board.html'), keywords: 'bep kds bang don kitchen', roles: ['kitchen', 'manager', 'admin'] },
    { id: 'nav-alerts', group: 'Vận hành', title: 'Cảnh báo đơn trễ & AI Tải bếp', subtitle: 'Xử lý đơn quá ngưỡng chờ', href: resolvePageUrl('kitchen-wait-time-alerts.html'), keywords: 'canh bao tre don lau ai tai bep', roles: ['kitchen', 'manager', 'admin'] },
    { id: 'nav-tables', group: 'Vận hành', title: 'Quản lý Sơ đồ bàn & QR', subtitle: 'Cấp mã QR, dọn bàn, kiểm tra hóa đơn bàn', href: resolvePageUrl('manager-table-management.html'), keywords: 'ban an so do qr don ban', roles: ['service', 'manager', 'admin'] },
    { id: 'nav-payments', group: 'Vận hành', title: 'Thu ngân & Thanh toán', subtitle: 'Xác nhận thu tiền, chốt ca Z-Report', href: resolvePageUrl('manager-payment-requests.html'), keywords: 'thu ngan thanh toan hoa don chot ca', roles: ['service', 'manager', 'admin'] },
    { id: 'nav-mgr-menu', group: 'Quản lý', title: 'Quản lý Thực đơn & Bảng giá', subtitle: 'Thêm/sửa món, ẩn món hết, đổi giá hàng loạt', href: resolvePageUrl('manager-menu-management.html'), keywords: 'quan ly thuc don gia mon tam an', roles: ['manager', 'admin'] },
    { id: 'nav-feedback', group: 'Quản lý', title: 'Trung tâm Phản hồi & AI Chủ đề', subtitle: 'Trả lời đánh giá thực khách', href: resolvePageUrl('manager-feedback-center.html'), keywords: 'phan hoi danh gia feedback ai', roles: ['manager', 'admin'] },
    { id: 'nav-sales', group: 'Quản trị', title: 'Báo cáo Doanh số & Thống kê', subtitle: 'Doanh thu hôm nay, biểu đồ, xuất CSV', href: resolvePageUrl('admin-sales-insights.html'), keywords: 'doanh so doanh thu bao cao csv', roles: ['manager', 'admin'] },
    { id: 'nav-users', group: 'Quản trị', title: 'Quản lý Nhân sự & Phân quyền', subtitle: 'Thêm, sửa, khóa tài khoản nhân viên', href: resolvePageUrl('admin-user-management.html'), keywords: 'nhan su tai khoan staff phan quyen', roles: ['admin'] },
    { id: 'nav-settings', group: 'Quản trị', title: 'Cài đặt Hệ thống & Sao lưu', subtitle: 'Phí phục vụ, VAT, sao lưu JSON', href: resolvePageUrl('admin-settings.html'), keywords: 'cai dat settings sao luu backup vat', roles: ['admin'] },
    { id: 'nav-login', group: 'Hệ thống', title: role ? 'Đổi vai trò / Đăng xuất' : 'Đăng nhập nhân viên', subtitle: 'Cổng đăng nhập nhân sự MenuMind', href: resolvePageUrl('login.html'), keywords: 'dang nhap login doi vai tro dang xuat', roles: null }
  ];

  navCatalog.forEach(item => {
    if (!item.roles || (role && item.roles.includes(role))) {
      items.push(item);
    }
  });

  // Thao tác nhanh toàn cục
  const isDark = document.documentElement?.getAttribute?.('data-theme') === 'dark';
  items.push(
    { id: 'act-theme', group: 'Thao tác nhanh', title: isDark ? 'Chuyển sang Giao diện Sáng' : 'Chuyển sang Giao diện Tối', subtitle: 'Đổi chế độ hiển thị ngay lập tức', keywords: 'theme sang toi dark light mode', run: () => typeof toggleTheme === 'function' && toggleTheme() },
    { id: 'act-table', group: 'Thao tác nhanh', title: 'Chọn / Đổi bàn phục vụ', subtitle: `Bàn hiện tại: ${getActiveTable()}`, keywords: 'chon ban doi ban table picker qr', run: ctx => showTablePickerDialog({ returnFocusTo: ctx?.returnFocusTo }) }
  );
  if (role) {
    items.push({
      id: 'act-sound',
      group: 'Thao tác nhanh',
      title: isSoundMuted() ? 'Bật âm báo bếp & thu ngân' : 'Tắt tiếng âm báo bếp & thu ngân',
      subtitle: isSoundMuted() ? 'Đang tắt tiếng' : 'Đang bật chuông WebAudio',
      keywords: 'am thanh chuong mute sound bep',
      run: () => {
        const muted = toggleSoundMuted();
        toast(muted ? 'Đã tắt âm báo bếp' : 'Đã bật âm báo bếp', 'info');
        if (!muted) playNotificationChime('order');
      }
    });
  }
  items.push({
    id: 'act-shortcuts',
    group: 'Thao tác nhanh',
    title: 'Xem bảng phím tắt (?)',
    subtitle: 'Danh sách phím tắt điều hướng nhanh',
    keywords: 'phim tat shortcuts help tro giup',
    run: ctx => openShortcutsModal({ returnFocusTo: ctx?.returnFocusTo })
  });

  // Lọc toàn bộ đơn đang hoạt động, bàn ăn và món ăn TRƯỚC khi giới hạn kết quả
  if (role && ['kitchen', 'manager', 'admin', 'service'].includes(role)) {
    const orders = getStore('orders', appData.orders || []).filter(o => ['new', 'cooking', 'ready'].includes(o.status));
    orders.forEach(o => {
      const targetHref = ['kitchen', 'manager', 'admin'].includes(role)
        ? resolvePageUrl(`kitchen-order-detail.html?id=${encodeURIComponent(o.id)}`)
        : resolvePageUrl(`manager-table-management.html?table=${encodeURIComponent(o.table)}`);
      items.push({
        id: `ord-${o.id}`,
        group: 'Đơn đang hoạt động',
        title: `${o.id} · Bàn ${o.table} (${statusLabel(o.status)})`,
        subtitle: `${(o.items || []).reduce((s, x) => s + Number(x.qty || 1), 0)} phần · ${formatOrderWaitLabel(o)}`,
        href: targetHref,
        keywords: `${o.id} ban ${o.table} ${statusLabel(o.status)} ${o.note || ''}`
      });
    });

    // Chỉ vai trò phục vụ / quản lý / quản trị có quyền truy cập trang Sơ đồ bàn
    if (['service', 'manager', 'admin'].includes(role)) {
      const tables = getStore('tables', appData.tables || []);
      tables.forEach(t => {
        items.push({
          id: `tbl-${t.id}`,
          group: 'Bàn ăn',
          title: `Bàn ${t.id} (${t.zone}) · ${statusLabel(t.status)}`,
          subtitle: `${t.seats} chỗ ngồi · Mở sơ đồ bàn`,
          href: resolvePageUrl(`manager-table-management.html?table=${encodeURIComponent(t.id)}`),
          keywords: `ban ${t.id} ${t.zone} ${statusLabel(t.status)}`
        });
      });
    }
  }

  // Tìm trực tiếp toàn bộ món ăn đang mở bán (lọc trước khi cắt trang kết quả)
  const menuItems = getStore('menuItems', appData.menuItems || []);
  menuItems.filter(m => m.available).forEach(m => {
    items.push({
      id: `dish-${m.id}`,
      group: 'Thực đơn món ăn',
      title: `${m.emoji || '🍽️'} ${m.name}`,
      subtitle: `${m.category} · ${money(m.price)} · ~${m.time} phút`,
      href: resolvePageUrl(`diner-dish-detail.html?id=${encodeURIComponent(m.id)}`),
      keywords: `${m.name} ${m.category} ${(m.tags || []).join(' ')}`
    });
  });

  const q = String(query || '').trim();
  if (!q) return items.slice(0, 14);
  return items
    .filter(item => matchesSearchText(`${item.title} ${item.subtitle} ${item.group} ${item.keywords || ''}`, q))
    .slice(0, 16);
}
window.getCommandPaletteItems = getCommandPaletteItems;

function openCommandPalette() {
  if (!document?.body || typeof document.createElement !== 'function') return;
  const existing = document.querySelector('#menumind-command-palette');
  if (existing && existing.open) {
    closeDialogSafe(existing);
    return;
  }
  existing?.remove();

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'menumind-command-palette';
  dialogEl.className = 'cmd-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-label', 'Bảng lệnh tìm kiếm nhanh');
  dialogEl.innerHTML = `
    <div class="cmd-head">
      <span class="cmd-search-icon" aria-hidden="true">⌕</span>
      <input
        id="cmd-palette-input"
        type="search"
        role="combobox"
        aria-expanded="true"
        aria-autocomplete="list"
        aria-controls="cmd-palette-listbox"
        placeholder="Tìm trang, bàn ăn, đơn hàng, món ăn hoặc thao tác..."
        autocomplete="off">
      <kbd class="cmd-hint-kbd">Esc</kbd>
    </div>
    <div id="cmd-palette-listbox" class="cmd-list" role="listbox" aria-label="Kết quả lệnh nhanh"></div>
    <footer class="cmd-foot">
      <span><kbd>↑</kbd><kbd>↓</kbd> Di chuyển · <kbd>Enter</kbd> Chọn · <kbd>?</kbd> Phím tắt</span>
    </footer>
  `;

  let currentItems = [];
  let activeIndex = 0;

  const listEl = dialogEl.querySelector('#cmd-palette-listbox');
  const inputEl = dialogEl.querySelector('#cmd-palette-input');

  const updateActiveOption = (scrollIntoView = true) => {
    if (!listEl || !currentItems.length) return;
    const opts = listEl.querySelectorAll('.cmd-option');
    opts.forEach((btn, idx) => {
      const isAct = idx === activeIndex;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
    const activeId = `cmd-opt-${activeIndex}`;
    inputEl?.setAttribute('aria-activedescendant', activeId);
    if (scrollIntoView) {
      listEl.querySelector(`#${activeId}`)?.scrollIntoView?.({ block: 'nearest' });
    }
  };

  const executeItem = item => {
    if (!item) return;
    const chainedReturnFocus = dialogReturnFocus ? dialogReturnFocus.get(dialogEl) : null;
    closeDialogSafe(dialogEl);
    if (typeof item.run === 'function') {
      item.run({ returnFocusTo: chainedReturnFocus });
    } else if (item.href) {
      location.href = item.href;
    }
  };

  const renderList = (announce = false) => {
    currentItems = getCommandPaletteItems(inputEl?.value || '');
    if (activeIndex >= currentItems.length) activeIndex = 0;
    if (!listEl) return;
    if (!currentItems.length) {
      listEl.innerHTML = `<p class="cmd-empty">Không tìm thấy kết quả khớp "${escapeHtml(inputEl?.value || '')}"</p>`;
      inputEl?.removeAttribute('aria-activedescendant');
      if (announce) announceSR('Không tìm thấy kết quả phù hợp');
      return;
    }
    let lastGroup = '';
    listEl.innerHTML = currentItems.map((item, idx) => {
      const groupHtml = item.group !== lastGroup
        ? `<div class="cmd-group-label" role="presentation">${escapeHtml(item.group)}</div>`
        : '';
      lastGroup = item.group;
      const optId = `cmd-opt-${idx}`;
      return `
        ${groupHtml}
        <button type="button" tabindex="-1" id="${optId}" role="option" class="cmd-option ${idx === activeIndex ? 'is-active' : ''}" aria-selected="${idx === activeIndex ? 'true' : 'false'}" data-cmd-idx="${idx}">
          <span>
            <strong>${escapeHtml(item.title)}</strong>
            <small>${escapeHtml(item.subtitle || '')}</small>
          </span>
          <span class="cmd-enter-arrow" aria-hidden="true">↵</span>
        </button>
      `;
    }).join('');
    updateActiveOption(true);
    if (announce) announceSR(`Tìm thấy ${currentItems.length} kết quả`);
  };

  inputEl?.addEventListener?.('input', () => {
    activeIndex = 0;
    renderList(true);
  });

  listEl?.addEventListener?.('pointermove', ev => {
    const opt = ev.target?.closest?.('[data-cmd-idx]');
    if (!opt) return;
    const idx = Number(opt.dataset.cmdIdx);
    if (Number.isInteger(idx) && idx !== activeIndex && idx >= 0 && idx < currentItems.length) {
      activeIndex = idx;
      updateActiveOption(false);
    }
  });

  dialogEl.addEventListener?.('keydown', ev => {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (currentItems.length) {
        activeIndex = (activeIndex + 1) % currentItems.length;
        updateActiveOption(true);
      }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (currentItems.length) {
        activeIndex = (activeIndex - 1 + currentItems.length) % currentItems.length;
        updateActiveOption(true);
      }
    } else if (ev.key === 'Home' && (ev.target !== inputEl || !inputEl.value)) {
      ev.preventDefault();
      if (currentItems.length) {
        activeIndex = 0;
        updateActiveOption(true);
      }
    } else if (ev.key === 'End' && (ev.target !== inputEl || !inputEl.value)) {
      ev.preventDefault();
      if (currentItems.length) {
        activeIndex = currentItems.length - 1;
        updateActiveOption(true);
      }
    } else if (ev.key === 'Enter' && ev.target === inputEl) {
      ev.preventDefault();
      executeItem(currentItems[activeIndex]);
    }
  });

  dialogEl.addEventListener?.('click', ev => {
    const opt = ev.target?.closest?.('[data-cmd-idx]');
    if (opt) {
      executeItem(currentItems[Number(opt.dataset.cmdIdx)]);
    }
  });

  document.body.append(dialogEl);
  openDialogSafe(dialogEl);
  renderList(false);
  inputEl?.focus?.();
}
window.openCommandPalette = openCommandPalette;

function openShortcutsModal(options = {}) {
  if (!document?.body || typeof document.createElement !== 'function') return;
  document.querySelector('#menumind-shortcuts-dialog')?.remove();

  const globalShortcuts = [
    { keys: 'Ctrl / ⌘ + K', desc: 'Mở bảng lệnh & tìm kiếm nhanh toàn hệ thống' },
    { keys: '/', desc: 'Đưa con trỏ nhanh vào ô tìm kiếm của trang hiện tại' },
    { keys: '?', desc: 'Mở bảng hướng dẫn phím tắt' },
    { keys: 'Ctrl / ⌘ + S', desc: 'Lưu nhanh biểu mẫu trên trang hiện tại (nếu hỗ trợ)' },
    { keys: 'Esc', desc: 'Đóng hộp thoại hoặc menu đang mở' }
  ];
  const pageShortcuts = Array.isArray(window.__pageShortcuts) ? window.__pageShortcuts : [];

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'menumind-shortcuts-dialog';
  dialogEl.className = 'shortcuts-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'shortcuts-dialog-title');
  dialogEl.innerHTML = `
    <div class="dialog-head">
      <h2 id="shortcuts-dialog-title">Phím tắt thao tác nhanh</h2>
      <button type="button" class="icon-button" data-close="menumind-shortcuts-dialog" aria-label="Đóng">×</button>
    </div>
    <div class="dialog-body">
      <p class="kicker" style="margin:0;">Toàn hệ thống</p>
      <ul class="shortcuts-list">
        ${globalShortcuts.map(s => `<li><kbd>${escapeHtml(s.keys)}</kbd><span>${escapeHtml(s.desc)}</span></li>`).join('')}
      </ul>
      ${pageShortcuts.length ? `
        <p class="kicker" style="margin:10px 0 0;">Trang hiện tại</p>
        <ul class="shortcuts-list">
          ${pageShortcuts.map(s => `<li><kbd>${escapeHtml(s.keys)}</kbd><span>${escapeHtml(s.desc)}</span></li>`).join('')}
        </ul>
      ` : ''}
      <div class="dialog-actions">
        <button type="button" class="button primary" data-close="menumind-shortcuts-dialog">Đã hiểu</button>
      </div>
    </div>
  `;
  document.body.append(dialogEl);
  openDialogSafe(dialogEl, options);
}
window.openShortcutsModal = openShortcutsModal;

function isTypingTarget(target) {
  if (!target || target === document.body) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName?.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select';
}
window.isTypingTarget = isTypingTarget;

// Thông báo trạng thái kết nối mạng (ngoại tuyến / đã kết nối lại)
let networkBannerTimer = null;
function showNetworkStatusBanner(isOnline) {
  if (!document?.body || typeof document.createElement !== 'function') return;
  if (networkBannerTimer) {
    clearTimeout(networkBannerTimer);
    networkBannerTimer = null;
  }
  document.querySelector('#network-status-banner')?.remove();
  const banner = document.createElement('div');
  banner.id = 'network-status-banner';
  banner.className = `network-status-banner ${isOnline ? 'is-online' : 'is-offline'}`;
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.innerHTML = isOnline
    ? `<span>✓ Đã kết nối lại mạng — Dữ liệu vận hành đã sẵn sàng đồng bộ.</span><button type="button" class="icon-button" data-action="dismiss-network-banner" aria-label="Đóng thông báo mạng">×</button>`
    : `<span>⚠ Mất kết nối mạng — Bạn vẫn có thể tiếp tục thao tác; dữ liệu được lưu an toàn cục bộ và tự đồng bộ khi có mạng.</span><button type="button" class="icon-button" data-action="dismiss-network-banner" aria-label="Đóng thông báo mạng">×</button>`;
  const header = document.querySelector('.site-header');
  if (header && header.parentNode) {
    header.parentNode.insertBefore(banner, header.nextSibling);
  } else {
    document.body.prepend(banner);
  }
  if (isOnline) {
    networkBannerTimer = setTimeout(() => {
      document.querySelector('#network-status-banner')?.remove();
    }, 4000);
  }
}

window.addEventListener('offline', () => showNetworkStatusBanner(false));
window.addEventListener('online', () => {
  showNetworkStatusBanner(true);
  triggerRealtimeRender('online');
});
if (typeof navigator !== 'undefined' && navigator.onLine === false) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => showNetworkStatusBanner(false), { once: true });
  } else {
    showNetworkStatusBanner(false);
  }
}

// Global modal & interaction listeners
document.addEventListener('click', async e => {
  const b = e.target.closest('button, a');
  if (!b) return;
  if (b.dataset.action === 'apply-deferred-render') {
    clearDeferredRealtimeBanner();
    if (typeof currentRenderFn === 'function') currentRenderFn();
    toast('Đã cập nhật dữ liệu mới nhất');
    return;
  }
  if (b.dataset.action === 'dismiss-deferred-banner') {
    clearDeferredRealtimeBanner();
    return;
  }
  if (b.dataset.action === 'dismiss-network-banner') {
    document.querySelector('#network-status-banner')?.remove();
    return;
  }
  if (b.dataset.action === 'open-command-palette') {
    e.preventDefault();
    openCommandPalette();
    return;
  }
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
  if (b.hasAttribute('data-print-zreport')) {
    printDialogWithMode('print-zreport');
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
  const key = String(e.key || '');
  const hasMod = Boolean(e.ctrlKey || e.metaKey);

  // Ctrl/Cmd + K mở bảng lệnh nhanh ở mọi nơi
  if (hasMod && key.toLowerCase() === 'k') {
    e.preventDefault();
    openCommandPalette();
    return;
  }

  // Ctrl/Cmd + S kích hoạt nút lưu chính trên trang (ưu tiên [data-shortcut-save] trước các nút phụ)
  if (hasMod && key.toLowerCase() === 's') {
    const saveBtn =
      document.querySelector('[data-shortcut-save]') ||
      document.querySelector('#btn-save-settings') ||
      document.querySelector('[data-update-order]');
    if (saveBtn && !saveBtn.disabled) {
      e.preventDefault();
      saveBtn.click?.();
    }
    return;
  }

  if (key === 'Escape') {
    let topmost = null;
    while (openDialogStack.length) {
      const candidate = openDialogStack[openDialogStack.length - 1];
      if (candidate && candidate.open && candidate.isConnected !== false) {
        topmost = candidate;
        break;
      }
      openDialogStack.pop();
    }
    if (!topmost) {
      const openDialogs = [...document.querySelectorAll('dialog[open]')];
      topmost = openDialogs[openDialogs.length - 1] || null;
    }
    if (topmost) {
      e.preventDefault();
      closeDialogSafe(topmost);
    }
    return;
  }

  // Không chạy phím tắt đơn khi đang nhập liệu hoặc đang mở hộp thoại
  if (hasMod || e.altKey || isTypingTarget(e.target) || document.querySelector('dialog[open]')) {
    return;
  }

  if (key === '/') {
    const primarySearch = document.querySelector('[data-primary-search], input[type="search"]');
    if (primarySearch && !primarySearch.hidden && !primarySearch.disabled) {
      e.preventDefault();
      primarySearch.focus?.();
      primarySearch.select?.();
    } else {
      e.preventDefault();
      openCommandPalette();
    }
    return;
  }

  if (key === '?') {
    e.preventDefault();
    openShortcutsModal();
  }
});

document.addEventListener('error', e => {
  if (!(e.target instanceof HTMLImageElement) || !e.target.matches('.dish-photo, .detail-photo, .mini-food-photo, .tiny-food-photo')) return;
  e.target.hidden = true;
  if (e.target.nextElementSibling?.classList.contains('dish-fallback')) {
    e.target.nextElementSibling.hidden = false;
  }
}, true);
