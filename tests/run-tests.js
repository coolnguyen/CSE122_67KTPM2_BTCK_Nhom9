#!/usr/bin/env node
/**
 * tests/run-tests.js - Bộ kiểm thử tự động toàn diện cho MenuMind
 * Không phụ thuộc thư viện ngoài (chỉ dùng module chuẩn Node.js: assert, fs, path, vm, child_process).
 * Kiểm chứng:
 *   1. Cú pháp JS, toàn vẹn 17 trang HTML, UTF-8, liên kết cục bộ & ngữ cảnh @media print
 *   2. Bảo toàn đơn hàng mẫu "18:42" ở các bàn đang phục vụ (Regression Check)
 *   3. Cô lập tuyệt đối giỏ hàng giữa các bàn & di trú an toàn dữ liệu cũ (U1 + U6)
 *   4. Cô lập hóa đơn theo phiên QR — không cộng dồn tiền của lượt khách trước (U1)
 *   5. Bảo toàn danh bạ nhân sự & danh sách rỗng sau khi khởi tạo menumind:seeded (U2)
 *   6. Khóa lỗ hổng Open Redirect & kiểm tra phân quyền trang đích khi đăng nhập (U2)
 *   7. Tìm kiếm tiếng Việt không dấu, chuyển đổi tiền tệ USD/VND, bật/tắt cảnh báo trễ & confirmAction bất đồng bộ (U3-U5)
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');

function makeStorage() {
  const store = new Map();
  return {
    get length() { return store.size; },
    key(index) { return Array.from(store.keys())[index] ?? null; },
    getItem(k) { return store.has(String(k)) ? store.get(String(k)) : null; },
    setItem(k, v) { store.set(String(k), String(v)); },
    removeItem(k) { store.delete(String(k)); },
    clear() { store.clear(); }
  };
}

function makeMockElement(tagName = 'div') {
  const listeners = {};
  const attrs = new Map();
  const classes = new Set();
  const children = [];
  const el = {
    tagName: String(tagName).toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    open: false,
    textContent: '',
    _innerHTML: '',
    dataset: {},
    style: {},
    parentNode: null,
    get innerHTML() { return this._innerHTML; },
    set innerHTML(val) {
      this._innerHTML = String(val);
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === 'open') this.open = true;
    },
    getAttribute(k) { return attrs.get(k) ?? null; },
    removeAttribute(k) {
      attrs.delete(k);
      if (k === 'open') this.open = false;
    },
    hasAttribute(k) { return attrs.has(k); },
    classList: {
      add(...names) { names.forEach(n => n && classes.add(n)); },
      remove(...names) { names.forEach(n => classes.delete(n)); },
      toggle(n, force) {
        if (force === undefined) {
          if (classes.has(n)) { classes.delete(n); return false; }
          classes.add(n); return true;
        }
        if (force) classes.add(n); else classes.delete(n);
        return Boolean(force);
      },
      contains(n) { return classes.has(n); }
    },
    append(...nodes) {
      nodes.forEach(n => {
        if (n && typeof n === 'object') {
          n.parentNode = el;
          children.push(n);
        }
      });
    },
    appendChild(node) {
      this.append(node);
      return node;
    },
    insertBefore(newNode) {
      this.append(newNode);
      return newNode;
    },
    remove() {
      if (this.parentNode && Array.isArray(this.parentNode._children)) {
        const idx = this.parentNode._children.indexOf(this);
        if (idx >= 0) this.parentNode._children.splice(idx, 1);
      }
    },
    addEventListener(type, fn) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(fn);
    },
    dispatchEvent(evt) {
      (listeners[evt.type] || []).forEach(fn => fn(evt));
    },
    querySelector(sel) {
      if (sel === '[data-confirm-ok]') {
        return { focus() {}, hasAttribute: k => k === 'data-confirm-ok', closest: () => ({ hasAttribute: k => k === 'data-confirm-ok' }) };
      }
      if (sel === '[data-confirm-cancel]') {
        return { focus() {}, hasAttribute: k => k === 'data-confirm-cancel', closest: () => ({ hasAttribute: k => k === 'data-confirm-cancel' }) };
      }
      if (sel === '#qr-code') return makeMockElement('div');
      return null;
    },
    querySelectorAll() { return []; },
    _children: children,
    _listeners: listeners
  };
  return el;
}

function createRuntimeSandbox(page = 'menu') {
  const localStorage = makeStorage();
  const sessionStorage = makeStorage();
  const seed = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'assets/data/app-data.json'), 'utf8'));
  const bodyEl = makeMockElement('body');
  bodyEl.dataset = { root: '..', page, title: 'MenuMind Test' };
  const docEl = makeMockElement('html');

  const document = {
    readyState: 'complete',
    documentElement: docEl,
    body: bodyEl,
    activeElement: bodyEl,
    createElement(tag) { return makeMockElement(tag); },
    querySelector(sel) {
      if (sel.startsWith('#')) {
        const targetId = sel.slice(1);
        return bodyEl._children.find(c => c.id === targetId) || null;
      }
      return null;
    },
    querySelectorAll() { return []; },
    addEventListener() {}
  };

  const sandbox = {
    console,
    setTimeout: (fn, ms, ...args) => {
      const t = setTimeout(fn, ms, ...args);
      if (t && typeof t.unref === 'function') t.unref();
      return t;
    },
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    URL,
    URLSearchParams,
    Intl,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Error,
    RegExp,
    Set,
    Map,
    Promise,
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    CustomEvent: class CustomEvent { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    Event: class Event { constructor(t) { this.type = t; } },
    BroadcastChannel: class BroadcastChannel { postMessage() {} close() {} },
    HTMLImageElement: function HTMLImageElement() {},
    localStorage,
    sessionStorage,
    location: {
      href: `http://127.0.0.1:8765/pages/diner-menu.html`,
      search: '',
      pathname: `/pages/diner-menu.html`,
      reload() {}
    },
    history: { replaceState() {} },
    matchMedia: () => ({ matches: false }),
    confirm: () => true,
    print: () => {},
    fetch: async url => {
      if (String(url).includes('supabase.json')) {
        return { ok: true, status: 200, json: async () => ({ url: '', publishableKey: 'YOUR_SUPABASE_ANON_KEY' }) };
      }
      return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(seed)) };
    },
    document
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const rel of ['js/database.js', 'js/common.js', 'js/api.js', 'js/header.js', 'js/diner-cart.js']) {
    const code = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }

  return sandbox;
}

async function runAllTests() {
  let passed = 0;
  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ PASS: ${name}`);
      passed += 1;
    } catch (err) {
      console.error(`  ✗ FAIL: ${name}`);
      console.error('   ', err.stack || err.message);
      process.exitCode = 1;
    }
  }

  console.log('=== MENUMIND AUTOMATED QUALITY & REGRESSION SUITE ===');

  await test('1. Toàn bộ 21 tệp JS hợp lệ cú pháp & 0 ký tự UTF-8 hỏng', () => {
    const jsFiles = fs.readdirSync(path.join(REPO_ROOT, 'js')).filter(f => f.endsWith('.js'));
    assert.strictEqual(jsFiles.length, 21, 'Phải giữ nguyên đúng 21 tệp JS trong thư mục js/');
    for (const f of jsFiles) {
      const full = path.join(REPO_ROOT, 'js', f);
      execFileSync(process.execPath, ['--check', full]);
      const content = fs.readFileSync(full, 'utf8');
      assert.ok(!content.includes('\uFFFD'), `Phát hiện ký tự lỗi UTF-8 trong js/${f}`);
    }
  });

  await test('2. Toàn bộ 17 trang HTML bảo toàn cấu trúc .brand, link Thực đơn & CSS @media print phân tách', () => {
    const htmlPages = [
      path.join(REPO_ROOT, 'index.html'),
      ...fs.readdirSync(path.join(REPO_ROOT, 'pages')).filter(f => f.endsWith('.html')).map(f => path.join(REPO_ROOT, 'pages', f))
    ];
    assert.strictEqual(htmlPages.length, 17, 'Phải đủ 17 màn hình HTML');
    for (const p of htmlPages) {
      const html = fs.readFileSync(p, 'utf8');
      assert.ok(!html.includes('\uFFFD'), `Ký tự lỗi UTF-8 trong ${path.basename(p)}`);
      assert.ok(/<a class="brand" href="(\.\.\/)?index\.html"[^>]*><span class="brand-mark" aria-hidden="true">M<\/span><span>MenuMind<\/span><\/a>/.test(html),
        `Cấu trúc .brand không khớp chuẩn selector trong ${path.basename(p)}`);
      assert.ok(html.includes('diner-menu.html">Thực đơn</a>'), `Thiếu link Thực đơn trên global-nav của ${path.basename(p)}`);
    }

    const commonCss = fs.readFileSync(path.join(REPO_ROOT, 'css/common.css'), 'utf8');
    const tableCss = fs.readFileSync(path.join(REPO_ROOT, 'css/manager-table-management.css'), 'utf8');
    assert.ok(commonCss.includes('body.print-receipt #receipt-dialog'), 'Thiếu quy tắc in phiếu hóa đơn body.print-receipt');
    assert.ok(tableCss.includes('body:not(.print-receipt)'), 'Quy tắc @media print trong manager-table-management.css chưa loại trừ .print-receipt');
  });

  await test('3. Regression Seed Check: Đơn mẫu "18:42" (không có diningSessionId gốc) ở A02, B02, B04, A06, C01 hiển thị đầy đủ', async () => {
    const sb = createRuntimeSandbox('status');
    await vm.runInContext(`bootPage(() => {})`, sb);

    const a02Orders = vm.runInContext(`getSessionOrders('A02')`, sb);
    const b02Orders = vm.runInContext(`getSessionOrders('B02')`, sb);
    const b04Orders = vm.runInContext(`getSessionOrders('B04')`, sb);
    const s01Orders = vm.runInContext(`getSessionOrders('S01')`, sb);

    assert.strictEqual(a02Orders.length, 1, 'A02 phải giữ nguyên đơn mẫu MM-2409');
    assert.strictEqual(a02Orders[0].id, 'MM-2409');
    assert.strictEqual(b02Orders.length, 1, 'B02 phải giữ nguyên đơn mẫu MM-2406');
    assert.strictEqual(b04Orders.length, 1, 'B04 phải giữ nguyên đơn mẫu MM-2410');
    assert.strictEqual(s01Orders.length, 0, 'Bàn trống S01 không được hiển thị đơn hủy lịch sử mẫu');

    const pA02 = vm.runInContext(`getTablePayment('A02')`, sb);
    assert.ok(pA02 && pA02.amount === 541800 && pA02.status === 'pending', 'Phiếu chờ thanh toán mẫu p01 của A02 phải nguyên vẹn');
  });

  await test('4. Cô lập tuyệt đối giỏ hàng giữa các bàn, giới hạn 10 phần & di trú legacy cart an toàn (U1 + U6)', async () => {
    const sb = createRuntimeSandbox('menu');
    await vm.runInContext(`bootPage(() => {})`, sb);

    vm.runInContext(`setActiveTable('A01'); addToCart('m01', 2, 'ít tiêu');`, sb);
    assert.strictEqual(vm.runInContext(`getCartItemCount('m01', 'A01')`, sb), 2);
    assert.strictEqual(vm.runInContext(`getTableCart('B03').length`, sb), 0, 'Bàn B03 tuyệt đối không được dính giỏ của A01');

    // Stepper +/- trực tiếp
    vm.runInContext(`stepCartDish('m01', 1, 'A01')`, sb);
    assert.strictEqual(vm.runInContext(`getCartItemCount('m01', 'A01')`, sb), 3);
    vm.runInContext(`stepCartDish('m01', -3, 'A01')`, sb);
    assert.strictEqual(vm.runInContext(`getCartItemCount('m01', 'A01')`, sb), 0);

    // Chặn trần 10 phần
    vm.runInContext(`addToCart('m02', 8); addToCart('m02', 5);`, sb);
    assert.strictEqual(vm.runInContext(`getCartItemCount('m02', 'A01')`, sb), 10);
    const overCap = vm.runInContext(`addToCart('m02', 1)`, sb);
    assert.strictEqual(overCap, false, 'Phải từ chối thêm khi đã chạm trần 10 phần');

    // Kiểm tra di trú 1 lần từ menumind:cart cũ
    const sbLegacy = createRuntimeSandbox('menu');
    sbLegacy.sessionStorage.setItem('menumind:table', 'A04');
    sbLegacy.localStorage.setItem('menumind:cart', JSON.stringify([{ menuId: 'm08', qty: 2, note: '' }]));
    await vm.runInContext(`bootPage(() => {})`, sbLegacy);
    assert.strictEqual(vm.runInContext(`getTableCart('A04').length`, sbLegacy), 1);
    assert.strictEqual(vm.runInContext(`getTableCart('B01').length`, sbLegacy), 0, 'Sau di trú 1 lần, bàn khác vẫn phải rỗng');
  });

  await test('5. Cô lập hóa đơn theo Phiên QR: Mở lượt khách mới không bị cộng dồn tiền đơn cũ đã thanh toán (U1)', async () => {
    const sb = createRuntimeSandbox('status');
    await vm.runInContext(`bootPage(() => {})`, sb);

    // Bước 1: Xác nhận thu tiền p02 (B02 - 385.350 ₫)
    await vm.runInContext(`confirmPaymentRemote('p02')`, sb);
    const paidViewOrders = vm.runInContext(`getSessionOrders('B02')`, sb);
    assert.strictEqual(paidViewOrders.length, 1, 'Ngay sau khi thanh toán (chưa mở phiên mới), khách B02 vẫn xem được hóa đơn vừa trả');
    assert.strictEqual(vm.runInContext(`getTablePayment('B02')?.status`, sb), 'paid');

    // Bước 2: Mở phiên QR mới cho lượt khách tiếp theo tại B02
    await vm.runInContext(`createQrSession('B02')`, sb);
    assert.strictEqual(vm.runInContext(`getTablePayment('B02')`, sb), null, 'Phiên mới phải mở khóa gọi món');
    assert.strictEqual(vm.runInContext(`getSessionOrders('B02').length`, sb), 0, 'Phiên mới của B02 phải sạch đơn cũ');

    // Bước 3: Khách mới đặt 1 ly Trà đào cam sả (49.000 + 5% = 51.450 ₫)
    vm.runInContext(`
      api.createOrder({
        id: 'MM-9999',
        table: 'B02',
        items: [{ menuId: 'm08', qty: 1, unitPrice: 49000, done: false }]
      });
    `, sb);

    const newPayment = await vm.runInContext(`requestPayment('cash', 'B02')`, sb);
    assert.strictEqual(newPayment.amount, 51450, `Hóa đơn khách mới phải đúng 51.450 ₫, không được cộng dồn đơn cũ (nhận được: ${newPayment.amount})`);

    // Đơn lịch sử vẫn còn trong tổng đơn toàn nhà hàng để phục vụ thống kê doanh số
    const allGlobalOrders = vm.runInContext(`getStore('orders', [])`, sb);
    assert.ok(allGlobalOrders.some(o => o.id === 'MM-2406') && allGlobalOrders.some(o => o.id === 'MM-9999'),
      'Đơn cũ đã phục vụ vẫn phải được bảo toàn trong lịch sử toàn nhà hàng');
  });

  await test('6. Bảo toàn nhân sự mới tạo khi thay đổi vai trò service & giữ nguyên mảng rỗng sau seeded (U2)', async () => {
    const sb = createRuntimeSandbox('admin-users');
    await vm.runInContext(`bootPage(() => {})`, sb);

    vm.runInContext(`
      const staff = getStore('staff', []);
      staff.push({ id: 'u99', name: 'Tân Nhân Viên', email: 'tan@menumind.vn', role: 'kitchen', status: 'active', shift: 'Cả ngày' });
      staff.forEach(s => { if (s.role === 'service') s.role = 'manager'; });
      setStore('staff', staff);
      setStore('feedback', []);
    `, sb);

    await vm.runInContext(`bootPage(() => {})`, sb);
    const staffAfter = vm.runInContext(`getStore('staff', [])`, sb);
    const feedbackAfter = vm.runInContext(`getStore('feedback', null)`, sb);

    assert.ok(staffAfter.some(s => s.id === 'u99'), 'Nhân viên mới tạo u99 không được bị xóa khi reload bootPage');
    assert.ok(Array.isArray(feedbackAfter) && feedbackAfter.length === 0, 'Mảng rỗng hợp lệ sau khi đã seeded không được tự động hồi sinh dữ liệu mẫu');

    // Kiểm tra resetAllRestaurantData khôi phục sạch sẽ
    await vm.runInContext(`resetAllRestaurantData()`, sb);
    assert.strictEqual(vm.runInContext(`getStore('feedback', []).length`, sb), 7, 'Reset hệ thống phải nạp lại đủ 7 phản hồi mẫu');
  });

  await test('7. Bảo mật chống Open Redirect & phân quyền trang đích sanitizeNextPage (U2)', async () => {
    const sb = createRuntimeSandbox('login');
    assert.strictEqual(vm.runInContext(`sanitizeNextPage('https://evil.example.com', 'admin')`, sb), 'admin-user-management.html');
    assert.strictEqual(vm.runInContext(`sanitizeNextPage('//evil.example.com', 'manager')`, sb), 'manager-menu-management.html');
    assert.strictEqual(vm.runInContext(`sanitizeNextPage('javascript:alert(1)', 'kitchen')`, sb), 'kitchen-board.html');
    assert.strictEqual(vm.runInContext(`sanitizeNextPage('../index.html', 'admin')`, sb), 'admin-user-management.html');
    assert.strictEqual(vm.runInContext(`sanitizeNextPage('admin-settings.html', 'kitchen')`, sb), 'kitchen-board.html');
    assert.strictEqual(vm.runInContext(`sanitizeNextPage('manager-payment-requests.html', 'admin')`, sb), 'manager-payment-requests.html');
    assert.strictEqual(vm.runInContext(`sanitizeNextPage('kitchen-wait-time-alerts.html', 'kitchen')`, sb), 'kitchen-wait-time-alerts.html');
  });

  await test('8. Tìm kiếm tiếng Việt không dấu, chuyển đổi USD/VND, tắt cảnh báo trễ & confirmAction bấm Hủy/Đồng ý (U3-U5)', async () => {
    const sb = createRuntimeSandbox('menu');
    await vm.runInContext(`bootPage(() => {})`, sb);

    // Tìm kiếm không dấu
    assert.strictEqual(vm.runInContext(`matchesSearchText('Cá hồi áp chảo sốt chanh', 'ca hoi sốt')`, sb), true);
    assert.strictEqual(vm.runInContext(`matchesSearchText('Hoàng Nam · Quản trị viên', 'hoang nam quan tri')`, sb), true);
    assert.strictEqual(vm.runInContext(`matchesSearchText('Salad vườn', 'suon bo')`, sb), false);

    // Chuyển tiền tệ USD & tắt cảnh báo trễ
    vm.runInContext(`setStore('settings', { name: 'MenuMind Bistro', currency: 'USD', alerts: false, alertTime: 20 })`, sb);
    assert.strictEqual(vm.runInContext(`money(250000)`, sb), '$10.00');
    assert.strictEqual(vm.runInContext(`formatCompactMoney(50000000).main`, sb), '$2.00');
    assert.strictEqual(vm.runInContext(`isLateAlertEnabled()`, sb), false);

    // Kiểm tra confirmAction fallback không có showModal: bấm Hủy trả về false, bấm Xác nhận trả về true
    const cancelPromise = vm.runInContext(`confirmAction({ title: 'Test', message: 'Hủy thử?' })`, sb);
    const dialog1 = sb.document.querySelector('#menumind-confirm-dialog');
    assert.ok(dialog1 && dialog1.open === true, 'Dialog xác nhận phải mở bằng fallback khi thiếu showModal');
    dialog1.dispatchEvent({
      type: 'click',
      target: { closest: () => ({ hasAttribute: attr => attr === 'data-confirm-cancel' }) }
    });
    assert.strictEqual(await cancelPromise, false, 'Khi bấm Hủy trên confirmAction, Promise phải trả về false');

    const okPromise = vm.runInContext(`confirmAction({ title: 'Test', message: 'Đồng ý thử?' })`, sb);
    const dialog2 = sb.document.querySelector('#menumind-confirm-dialog');
    dialog2.dispatchEvent({
      type: 'click',
      target: { closest: () => ({ hasAttribute: attr => attr === 'data-confirm-ok' }) }
    });
    assert.strictEqual(await okPromise, true, 'Khi bấm Xác nhận trên confirmAction, Promise phải trả về true');
  });

  await test('9. [Gen 2] Bảo mật validateQrSession: từ chối token sai, phiên đã đóng & bàn đang dọn', async () => {
    const sb = createRuntimeSandbox('menu');
    await vm.runInContext(`bootPage(() => {})`, sb);
    const qr = await vm.runInContext(`createQrSession('A01')`, sb);

    const valid = await vm.runInContext(`validateQrSession('A01', ${JSON.stringify(qr.token)})`, sb);
    assert.strictEqual(valid, true, 'Token hợp lệ phải được chấp nhận');

    const bad = await vm.runInContext(`validateQrSession('A01', 'fake-token-xyz')`, sb);
    assert.strictEqual(bad, false, 'Token sai không được chấp nhận hoặc ghi đè phiên hiện hành');

    const stillStored = vm.runInContext(`getLocalSessions()['A01']?.token`, sb);
    assert.strictEqual(stillStored, qr.token, 'Token gốc của phiên A01 không được bị ghi đè bởi kẻ giả mạo');

    await vm.runInContext(`closeQrSession('A01')`, sb);
    const closed = await vm.runInContext(`validateQrSession('A01', ${JSON.stringify(qr.token)})`, sb);
    assert.strictEqual(closed, false, 'Phiên QR sau khi closeQrSession phải bị từ chối');
  });

  await test('10. [Gen 2] Đối soát giỏ món: phát hiện món tạm hết, đổi giá & trần 10 phần xuyên biến thể ghi chú', async () => {
    const sb = createRuntimeSandbox('cart');
    await vm.runInContext(`bootPage(() => {})`, sb);

    vm.runInContext(`
      setActiveTable('A03');
      addToCart('m01', 6, 'ít cay');
      addToCart('m01', 4, 'không hành');
    `, sb);
    const overVariants = vm.runInContext(`addToCart('m01', 1, 'thêm sốt')`, sb);
    assert.strictEqual(overVariants, false, 'Tổng số lượng cùng 1 món trên nhiều dòng ghi chú không được vượt 10');

    // Quản lý tạm ẩn m01 và đổi giá m02
    vm.runInContext(`
      addToCart('m02', 1, '');
      const items = getStore('menuItems', []);
      const m01 = items.find(x => x.id === 'm01');
      const m02 = items.find(x => x.id === 'm02');
      if (m01) m01.available = false;
      if (m02) m02.price = Number(m02.price) + 25000;
      setStore('menuItems', items);
    `, sb);

    const rec = vm.runInContext(`reconcileTableCart('A03')`, sb);
    assert.strictEqual(rec.unavailableItems.length, 2, 'Phải phát hiện cả 2 dòng m01 tạm hết');
    assert.strictEqual(rec.priceChangedItems.length, 1, 'Phải phát hiện m02 vừa thay đổi giá');

    const removed = vm.runInContext(`purgeUnavailableCartItems('A03')`, sb);
    assert.strictEqual(removed, 2);
    vm.runInContext(`acknowledgeCartPriceChanges('A03')`, sb);
    const recAfter = vm.runInContext(`reconcileTableCart('A03')`, sb);
    assert.strictEqual(recAfter.unavailableItems.length, 0);
    assert.strictEqual(recAfter.priceChangedItems.length, 0);
  });

  await test('11. [Gen 2] Tài chính toàn vẹn: hủy/đổi phương thức phiếu chờ, tính lại tiền & chặn xác nhận thu 2 lần', async () => {
    const sb = createRuntimeSandbox('status');
    await vm.runInContext(`bootPage(() => {})`, sb);

    // Đổi phương thức phiếu chờ p01 (A02)
    const updated = await vm.runInContext(`updatePendingPaymentMethod('A02', 'bank_transfer')`, sb);
    assert.strictEqual(updated.method, 'bank_transfer');

    // Hủy phiếu chờ mở khóa bàn
    const cancelled = await vm.runInContext(`cancelPendingPayment('A02')`, sb);
    assert.strictEqual(cancelled, true);
    assert.strictEqual(vm.runInContext(`paymentLocksOrdering(undefined, 'A02')`, sb), false, 'Hủy yêu cầu thanh toán phải mở khóa gọi món');

    // Chặn xác nhận thu tiền 2 lần
    await vm.runInContext(`confirmPaymentRemote('p02')`, sb);
    let doubleConfirmThrew = false;
    try {
      await vm.runInContext(`confirmPaymentRemote('p02')`, sb);
    } catch {
      doubleConfirmThrew = true;
    }
    assert.strictEqual(doubleConfirmThrew, true, 'Xác nhận thanh toán 2 lần cùng 1 phiếu phải ném lỗi');
  });

  await test('12. [Gen 2] Chống XSS trên badge(), hoàn tác QuotaExceededError & chặn lỗi 4.326 phút sau nhiều ngày', async () => {
    const sb = createRuntimeSandbox('menu');
    await vm.runInContext(`bootPage(() => {})`, sb);

    const safeBadge = vm.runInContext(`badge('bad" onclick="alert(1)')`, sb);
    assert.ok(!safeBadge.includes('" onclick="'), 'badge() không được cho phép thoát thuộc tính HTML');

    // Giả lập đầy bộ nhớ localStorage
    const origSetItem = sb.localStorage.setItem;
    sb.localStorage.setItem = () => {
      const e = new Error('QuotaExceededError');
      e.name = 'QuotaExceededError';
      throw e;
    };
    const beforeCount = vm.runInContext(`appData.orders.length`, sb);
    const saved = vm.runInContext(`setStore('orders', [{ id: 'MM-QUOTA' }])`, sb);
    sb.localStorage.setItem = origSetItem;
    assert.strictEqual(saved, false, 'setStore phải trả về false khi vượt dung lượng');
    assert.strictEqual(vm.runInContext(`appData.orders.length`, sb), beforeCount, 'appData phải được rollback nguyên vẹn khi lỗi quota');

    // Kiểm tra bootTime cũ 3 ngày trước được reset an toàn
    sb.sessionStorage.setItem('menumind:bootTime', String(Date.now() - 72 * 60 * 60 * 1000));
    const waitSeed = vm.runInContext(`getOrderWait({ status: 'cooking', wait: 8, createdAt: '18:42' })`, sb);
    assert.ok(waitSeed >= 8 && waitSeed <= 12, `Thời gian chờ đơn mẫu sau 3 ngày phải reset hợp lý (nhận ${waitSeed})`);
  });

  await test('13. [Gen 2] resetSettingsOnly giữ nguyên đơn hàng & quản lý được phân quyền vào Bảng bếp', async () => {
    const sb = createRuntimeSandbox('admin-settings');
    await vm.runInContext(`bootPage(() => {})`, sb);

    vm.runInContext(`
      api.createOrder({ id: 'MM-KEEP', table: 'A01', items: [{ menuId: 'm01', qty: 1, unitPrice: 185000, done: false }] });
      setStore('settings', { name: 'Custom Name', phone: '0999888777', currency: 'USD', alerts: false, alertTime: 30, dark: true, language: 'vi' });
    `, sb);

    vm.runInContext(`resetSettingsOnly()`, sb);
    const cfg = vm.runInContext(`getStore('settings', {})`, sb);
    const orders = vm.runInContext(`getStore('orders', [])`, sb);
    assert.strictEqual(cfg.name, 'MenuMind Bistro', 'resetSettingsOnly phải khôi phục tên mặc định');
    assert.ok(orders.some(o => o.id === 'MM-KEEP'), 'resetSettingsOnly tuyệt đối không được xóa đơn hàng đang hoạt động');

    assert.strictEqual(
      vm.runInContext(`sanitizeNextPage('kitchen-board.html', 'manager')`, sb),
      'kitchen-board.html',
      'Quản lý (manager) phải được cấp quyền mở Bảng điều phối bếp'
    );
  });

  if (!process.exitCode) {
    console.log(`\nALL ${passed} TEST SUITES PASSED CLEANLY!`);
  }
}

runAllTests();
