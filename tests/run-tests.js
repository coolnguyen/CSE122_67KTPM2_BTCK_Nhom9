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
    disabled: false,
    value: '',
    checked: false,
    isConnected: true,
    textContent: '',
    _innerHTML: '',
    dataset: {},
    style: {},
    parentNode: null,
    _focusedCount: 0,
    focus() { this._focusedCount += 1; },
    select() {},
    click() {},
    closest() { return null; },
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
      remove(...names) { names.forEach(n => n && classes.delete(n)); },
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

function createRuntimeSandbox(page = 'menu', extraScripts = []) {
  const localStorage = makeStorage();
  const sessionStorage = makeStorage();
  const seed = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'assets/data/app-data.json'), 'utf8'));
  const bodyEl = makeMockElement('body');
  bodyEl.dataset = { root: '..', page, title: 'MenuMind Test' };
  const docEl = makeMockElement('html');
  const docListeners = {};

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
      if (sel === 'dialog[open]') {
        return bodyEl._children.find(c => c.tagName === 'DIALOG' && c.open) || null;
      }
      if (sel === '[data-dirty="true"]') {
        return bodyEl._children.find(c => c.dataset?.dirty === 'true') || null;
      }
      return null;
    },
    querySelectorAll(sel) {
      if (sel === 'dialog[open]') {
        return bodyEl._children.filter(c => c.tagName === 'DIALOG' && c.open);
      }
      if (sel === '[data-live-avg-wait]') {
        return bodyEl._children.filter(c => c.dataset?.liveAvgWait !== undefined);
      }
      if (sel === '[data-live-wait-order]') {
        return bodyEl._children.filter(c => c.dataset?.liveWaitOrder !== undefined);
      }
      return [];
    },
    addEventListener(type, fn) {
      docListeners[type] = docListeners[type] || [];
      docListeners[type].push(fn);
    },
    dispatchEvent(evt) {
      (docListeners[evt.type] || []).forEach(fn => fn(evt));
    }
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
    WeakSet,
    WeakMap,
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

  const coreScripts = ['js/database.js', 'js/common.js', 'js/api.js', 'js/header.js', 'js/diner-cart.js', ...extraScripts];
  for (const rel of coreScripts) {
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

  await test('14. [Gen 3] Khắc phục lỗi hợp đồng Gen 2: reconcileTableCart().rows/isStaleCart, computeCartBreakdown, withBusyAction 2/3/4 tham số & hasStaffSession', async () => {
    const sb = createRuntimeSandbox('cart', ['js/diner-table-order.js']);
    await vm.runInContext(`bootPage(() => {})`, sb);

    vm.runInContext(`
      setActiveTable('A01');
      addToCart('m01', 2, 'ít tiêu');
      const items = getStore('menuItems', []);
      const m01 = items.find(x => x.id === 'm01');
      if (m01) m01.price = Number(m01.price) + 10000;
      setStore('menuItems', items);
    `, sb);

    const rec = vm.runInContext(`reconcileTableCart('A01')`, sb);
    assert.ok(Array.isArray(rec.rows) && rec.rows.length === 1, 'reconcileTableCart phải trả về mảng rows tương thích diner-table-order');
    assert.strictEqual(rec.rows[0].priceChanged, true, 'row phải đánh dấu priceChanged khi giá đổi');
    assert.strictEqual(typeof rec.isStaleCart, 'boolean', 'reconcileTableCart phải xuất isStaleCart');

    const bd = vm.runInContext(`computeCartBreakdown('A01')`, sb);
    assert.strictEqual(bd.rows.length, 1, 'computeCartBreakdown từ diner-table-order.js phải đọc được rows');
    assert.ok(bd.grandTotal > bd.subtotal, 'Tổng thanh toán phải tính kèm phí phục vụ');

    // Kiểm tra withBusyAction 3-arg và 4-arg (lockKey, btn, asyncFn, label) + khôi phục trạng thái
    const busyRes = await vm.runInContext(`(async () => {
      const btn = document.createElement('button');
      btn.textContent = 'Gửi đơn';
      let duringBusy = '';
      await withBusyAction('lock-order', btn, async () => {
        duringBusy = btn.textContent + '|' + btn.disabled;
      }, 'Đang gửi...');
      const after4 = btn.textContent + '|' + btn.disabled;

      let during3 = '';
      await withBusyAction(btn, async () => {
        during3 = btn.textContent + '|' + btn.disabled;
      }, { busyLabel: 'Đang lưu...' });
      const after3 = btn.textContent + '|' + btn.disabled;
      return { duringBusy, after4, during3, after3 };
    })()`, sb);
    assert.strictEqual(busyRes.duringBusy, 'Đang gửi...|true');
    assert.strictEqual(busyRes.after4, 'Gửi đơn|false');
    assert.strictEqual(busyRes.during3, 'Đang lưu...|true');
    assert.strictEqual(busyRes.after3, 'Gửi đơn|false');

    // hasStaffSession
    assert.strictEqual(vm.runInContext(`hasStaffSession()`, sb), false);
    sb.sessionStorage.setItem('menumind:session', JSON.stringify({ staff: { id: 'u1', role: 'manager', email: 'm@menumind.vn' } }));
    assert.strictEqual(vm.runInContext(`hasStaffSession(['manager', 'admin'])`, sb), true);
    assert.strictEqual(vm.runInContext(`hasStaffSession(['admin'])`, sb), false);
  });

  await test('15. [Gen 3] Sao lưu & Khôi phục JSON nguyên tử: round-trip hợp lệ, từ chối dữ liệu hỏng/0 admin & rollback khi đầy bộ nhớ', async () => {
    const sb = createRuntimeSandbox('admin-settings');
    await vm.runInContext(`bootPage(() => {})`, sb);

    const backup = vm.runInContext(`exportRestaurantBackup()`, sb);
    assert.strictEqual(backup.app, 'MenuMind');
    assert.ok(Array.isArray(backup.data.menuItems) && backup.data.menuItems.length > 0);

    // Từ chối JSON hỏng & từ chối bản sao lưu không có admin đang hoạt động
    let invalidThrew = false;
    try { vm.runInContext(`validateBackupPayload('{invalid json')`, sb); } catch { invalidThrew = true; }
    assert.strictEqual(invalidThrew, true, 'Phải từ chối chuỗi JSON lỗi cú pháp');

    let noAdminThrew = false;
    try {
      const badBackup = JSON.parse(JSON.stringify(backup));
      badBackup.data.staff = badBackup.data.staff.map(u => ({ ...u, role: 'service' }));
      vm.runInContext(`validateBackupPayload(${JSON.stringify(badBackup)})`, sb);
    } catch {
      noAdminThrew = true;
    }
    assert.strictEqual(noAdminThrew, true, 'Phải chặn khôi phục bản sao lưu không có Quản trị viên hoạt động');

    // Round-trip thành công
    const modified = JSON.parse(JSON.stringify(backup));
    modified.data.settings = { name: 'Bistro Restored', phone: '0909123456', currency: 'VND', serviceFeeRate: 8, vatRate: 10 };
    const imported = vm.runInContext(`importRestaurantBackup(${JSON.stringify(modified)})`, sb);
    assert.strictEqual(imported.ok, true);
    assert.strictEqual(vm.runInContext(`getStore('settings', {}).name`, sb), 'Bistro Restored');

    // Rollback nguyên tử khi setItem ném QuotaExceededError giữa chừng
    const origSetItem = sb.localStorage.setItem;
    let writeCount = 0;
    sb.localStorage.setItem = (k, v) => {
      writeCount += 1;
      if (writeCount >= 3) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      origSetItem(k, v);
    };
    const nextPayload = JSON.parse(JSON.stringify(backup));
    nextPayload.data.settings = { name: 'Should Rollback' };
    let quotaThrew = false;
    try {
      vm.runInContext(`importRestaurantBackup(${JSON.stringify(nextPayload)})`, sb);
    } catch {
      quotaThrew = true;
    }
    sb.localStorage.setItem = origSetItem;
    assert.strictEqual(quotaThrew, true, 'importRestaurantBackup phải ném lỗi khi ghi thất bại');
    assert.strictEqual(vm.runInContext(`getStore('settings', {}).name`, sb), 'Bistro Restored', 'Dữ liệu cũ phải được rollback nguyên vẹn khi lỗi quota');
  });

  await test('16. [Gen 3] Thu tiền thủ công tại quầy, tính phí phục vụ + VAT + giảm giá & chống CSV Formula Injection', async () => {
    const sb = createRuntimeSandbox('manager-payments');
    await vm.runInContext(`bootPage(() => {})`, sb);

    // Chặn khách/chưa đăng nhập gọi createManualTablePayment
    let unauthThrew = false;
    try {
      await vm.runInContext(`createManualTablePayment('B04', 'cash')`, sb);
    } catch {
      unauthThrew = true;
    }
    assert.strictEqual(unauthThrew, true, 'Không được phép khởi tạo thu tiền tại quầy khi chưa có phiên nhân sự');

    // Đăng nhập thu ngân/quản lý & cấu hình 5% phí phục vụ + 8% VAT
    sb.sessionStorage.setItem('menumind:session', JSON.stringify({
      staff: { id: 'u-mgr', name: 'Trần Quản Lý', email: 'manager@menumind.vn', role: 'manager', status: 'active' }
    }));
    const totals = vm.runInContext(`calculateSessionTotals(200000, { serviceFeeRate: 5, vatRate: 8 }, 20000)`, sb);
    // discounted=180,000 -> serviceFee=9,000 -> vat=(189,000*8%)=15,120 -> grandTotal=204,120
    assert.strictEqual(totals.discountedSubtotal, 180000);
    assert.strictEqual(totals.serviceFee, 9000);
    assert.strictEqual(totals.vatAmount, 15120);
    assert.strictEqual(totals.grandTotal, 204120);

    // Thu tiền trực tiếp cho bàn B04 (đang có đơn MM-2410, chưa có phiếu pending)
    const paidManual = await vm.runInContext(`createManualTablePayment('B04', 'cash', { discount: 10000, confirmNow: true })`, sb);
    assert.strictEqual(paidManual.status, 'paid');
    assert.strictEqual(paidManual.discount, 10000);
    assert.strictEqual(paidManual.confirmed_by, 'Trần Quản Lý');

    // Chống CSV Formula Injection (RFC 4180)
    assert.strictEqual(vm.runInContext(`formatCsvCell('=SUM(A1:A5)')`, sb), "'=SUM(A1:A5)");
    assert.strictEqual(vm.runInContext(`formatCsvCell('+cmd|calc')`, sb), "'+cmd|calc");
    assert.strictEqual(vm.runInContext(`formatCsvCell('Món "Đặc biệt", nóng')`, sb), '"Món ""Đặc biệt"", nóng"');
  });

  await test('17. [Gen 3] Bảng lệnh nhanh (Command Palette) phân quyền theo vai trò, Chuông gọi phục vụ & WebAudio headless', async () => {
    const sb = createRuntimeSandbox('menu');
    await vm.runInContext(`bootPage(() => {})`, sb);

    // Thực khách (không có session nhân sự) không thấy trang Admin/Bếp trong Command Palette
    const guestItems = vm.runInContext(`getCommandPaletteItems('cai dat')`, sb);
    assert.strictEqual(guestItems.some(i => i.id === 'nav-settings'), false, 'Thực khách không được thấy mục Cài đặt Admin trong Command Palette');

    // Admin thấy đầy đủ mục Cài đặt & tìm kiếm không dấu
    sb.sessionStorage.setItem('menumind:session', JSON.stringify({
      staff: { id: 'u-adm', name: 'Admin', email: 'admin@menumind.vn', role: 'admin', status: 'active' }
    }));
    const adminItems = vm.runInContext(`getCommandPaletteItems('cai dat')`, sb);
    assert.strictEqual(adminItems.some(i => i.id === 'nav-settings'), true, 'Admin phải tìm thấy Cài đặt hệ thống không dấu');

    // Service Bell: tạo, chống spam trùng trong 60s, đánh dấu hoàn tất
    const call1 = vm.runInContext(`sendServiceCall('A01', 'Thêm nước lọc', '2 ly đá')`, sb);
    const call2 = vm.runInContext(`sendServiceCall('A01', 'Thêm nước lọc', '2 ly đá')`, sb);
    assert.strictEqual(call1.id, call2.id, 'Service Bell phải gộp chống spam trùng cùng yêu cầu trong 60 giây');
    assert.strictEqual(vm.runInContext(`resolveServiceCall(${JSON.stringify(call1.id)})`, sb), true);
    assert.strictEqual(vm.runInContext(`getServiceCalls().filter(c => c.status === 'open').length`, sb), 0);

    // WebAudio chime headless an toàn không ném lỗi
    assert.strictEqual(vm.runInContext(`toggleSoundMuted(true)`, sb), true);
    assert.strictEqual(vm.runInContext(`playNotificationChime('order')`, sb), false);
    assert.strictEqual(vm.runInContext(`toggleSoundMuted(false)`, sb), false);
    assert.strictEqual(vm.runInContext(`playNotificationChime('alert')`, sb), false);
  });

  await test('18. [Gen 3] Bộ thực khách: lọc/sắp xếp đa tiêu chí, gọi lại lượt cũ tôn trọng hết món/trần 10 & cô lập phản hồi theo phiên', async () => {
    const sb = createRuntimeSandbox('menu', ['js/diner-menu.js', 'js/diner-order-status.js']);
    await vm.runInContext(`bootPage(() => {})`, sb);

    const vegFast = vm.runInContext(`filterAndSortMenuItems(getStore('menuItems', []), { vegOnly: true, noSpicy: true, sort: 'price-low' })`, sb);
    assert.ok(vegFast.length > 0 && vegFast.every(m => m.vegetarian && Number(m.spicy || 0) === 0), 'Bộ lọc Chay + Không cay phải chính xác 100%');
    for (let i = 1; i < vegFast.length; i++) {
      assert.ok(vegFast[i].price >= vegFast[i - 1].price, 'Sắp xếp giá tăng dần phải chuẩn');
    }

    const byRating = vm.runInContext(`filterAndSortMenuItems(getStore('menuItems', []), { sort: 'rating' })`, sb);
    for (let i = 1; i < byRating.length; i++) {
      assert.ok((Number(byRating[i - 1].rating) || 0) >= (Number(byRating[i].rating) || 0), 'Sắp xếp theo đánh giá giảm dần phải chuẩn');
    }

    // Reorder: món tạm ẩn phải bị bỏ qua, món còn bán được thêm lại đúng giới hạn 10 phần
    vm.runInContext(`
      setActiveTable('A04');
      const items = getStore('menuItems', []);
      const m03 = items.find(x => x.id === 'm03');
      if (m03) m03.available = false;
      setStore('menuItems', items);
      api.createOrder({
        id: 'MM-REORD1',
        table: 'A04',
        items: [
          { menuId: 'm01', qty: 2, unitPrice: 185000, note: 'ít muối' },
          { menuId: 'm03', qty: 1, unitPrice: 165000, note: '' },
          { menuId: 'm02', qty: 12, unitPrice: 145000, note: '' }
        ]
      });
    `, sb);
    const reordered = vm.runInContext(`reorderOrderToCart('MM-REORD1', 'A04')`, sb);
    assert.strictEqual(reordered.skipped.length, 1, 'Phải bỏ qua món m03 đã tạm ẩn');
    assert.strictEqual(reordered.added, 12, 'Phải thêm đúng 2 phần m01 + 10 phần m02 (tôn trọng trần 10)');
    assert.strictEqual(vm.runInContext(`getCartItemCount('m01', 'A04')`, sb), 2);
    assert.strictEqual(vm.runInContext(`getCartItemCount('m02', 'A04')`, sb), 10, 'Gọi lại đơn không được vượt trần 10 phần');

    // Cô lập phản hồi theo dining_session_id
    await vm.runInContext(`createQrSession('A04')`, sb);
    const fb1 = await vm.runInContext(`submitQrFeedback(5, 'Món ăn rất tuyệt vời luôn!', 'A04')`, sb);
    assert.ok(fb1.dining_session_id, 'Phản hồi gửi lên phải gắn đúng dining_session_id của phiên');
    const oldSessionId = fb1.dining_session_id;
    await vm.runInContext(`createQrSession('A04')`, sb);
    const newSessionId = vm.runInContext(`getLocalSessions()['A04']?.id`, sb);
    assert.notStrictEqual(oldSessionId, newSessionId, 'Phiên mới phải có dining_session_id khác phiên cũ để không rò rỉ phản hồi');
  });

  await test('19. [Gen 3] Bộ bếp KDS: tổng hợp All-Day, tích món trực tiếp tự chuyển trạng thái & 86/hủy món tính lại hóa đơn', async () => {
    const sb = createRuntimeSandbox('kitchen-board', ['js/kitchen-board.js', 'js/kitchen-order-detail.js']);
    await vm.runInContext(`bootPage(() => {})`, sb);

    // Tạo đơn 2 món ở trạng thái new cho A03
    vm.runInContext(`
      api.createOrder({
        id: 'MM-KDS1',
        table: 'A03',
        status: 'new',
        items: [
          { menuId: 'm01', name: 'Cá hồi áp chảo', qty: 2, unitPrice: 185000, done: false },
          { menuId: 'm08', name: 'Trà đào cam sả', qty: 1, unitPrice: 49000, done: false }
        ]
      });
    `, sb);

    const allDay = vm.runInContext(`buildKitchenAllDaySummary(getStore('orders', []).filter(o => o.id === 'MM-KDS1'), getStore('menuItems', []))`, sb);
    const salmonRow = allDay.find(r => r.menuId === 'm01');
    assert.ok(salmonRow && salmonRow.qty === 2, 'All-Day Summary phải gom đúng 2 phần Cá hồi đang chờ');

    // Tích món đầu tiên: new -> tự động lên cooking
    const afterTick1 = vm.runInContext(`toggleBoardItemTick('MM-KDS1', 0)`, sb);
    assert.strictEqual(afterTick1.order.status, 'cooking', 'Tích món đầu tiên trên đơn mới phải tự nâng trạng thái lên cooking');

    // Tích món cuối cùng: cooking -> tự động lên ready
    const afterTick2 = vm.runInContext(`toggleBoardItemTick('MM-KDS1', 1)`, sb);
    assert.strictEqual(afterTick2.order.status, 'ready', 'Tích xong toàn bộ món phải tự nâng đơn lên ready');

    // Tạo phiếu chờ thanh toán cho A03 rồi bếp báo hết/hủy (86) món 0
    await vm.runInContext(`requestPayment('cash', 'A03')`, sb);
    const payBefore = vm.runInContext(`getTablePayment('A03').amount`, sb);
    const voidRes = vm.runInContext(`voidOrRestoreOrderItem('MM-KDS1', 0)`, sb);
    assert.strictEqual(voidRes.voided, true);
    assert.strictEqual(voidRes.line.voided, true);
    const payAfter = vm.runInContext(`getTablePayment('A03').amount`, sb);
    assert.ok(payAfter < payBefore && payAfter === Math.round(49000 * 1.05), `Hủy món 86 phải tự tính lại hóa đơn chờ (trước: ${payBefore}, sau: ${payAfter})`);
  });

  await test('20. [Gen 3] Kiểm toán chống hồi quy tĩnh: index.html nạp diner-cart.js, 0 lỗi remoteWrite(() =>, 0 UTF-8 hỏng ở CSS/HTML/JS', () => {
    const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('js/diner-cart.js'), 'index.html phải nạp js/diner-cart.js để Mini-Cart Drawer hoạt động');

    const jsFiles = fs.readdirSync(path.join(REPO_ROOT, 'js')).filter(f => f.endsWith('.js'));
    for (const f of jsFiles) {
      const src = fs.readFileSync(path.join(REPO_ROOT, 'js', f), 'utf8');
      assert.ok(!/remoteWrite\s*\(\s*\(\s*\)\s*=>/.test(src), `Phát hiện lỗi gọi sai chữ ký remoteWrite(() => ...) trong js/${f}`);
    }

    const cssFiles = fs.readdirSync(path.join(REPO_ROOT, 'css')).filter(f => f.endsWith('.css'));
    for (const f of cssFiles) {
      const css = fs.readFileSync(path.join(REPO_ROOT, 'css', f), 'utf8');
      assert.ok(!css.includes('\uFFFD'), `Phát hiện ký tự lỗi UTF-8 trong css/${f}`);
    }

    // Bảo toàn role-pill của khách trỏ về trang chọn bàn, không đẩy về login.html
    for (const dinerPage of ['diner-menu.html', 'diner-dish-detail.html']) {
      const html = fs.readFileSync(path.join(REPO_ROOT, 'pages', dinerPage), 'utf8');
      assert.ok(!/<a class="role-pill" href="login\.html"/.test(html), `${dinerPage} không được đặt role-pill tĩnh trỏ về login.html`);
    }
  });

  await test('21. [Gen 4] Ngăn xếp hộp thoại LIFO (Escape), khôi phục focus & xóa xung đột data-open trên Bàn ăn / Tài khoản', async () => {
    const sb = createRuntimeSandbox('manager-tables');
    await vm.runInContext(`bootPage(() => {})`, sb);

    const res = vm.runInContext(`(() => {
      const t1 = document.createElement('button');
      const t2 = document.createElement('button');
      const d1 = document.createElement('dialog');
      const d2 = document.createElement('dialog');
      d1.id = 'dlg-parent';
      d2.id = 'dlg-child';
      d1.append(t2);
      document.body.append(t1, d1, d2);

      openDialogSafe(d1, { returnFocusTo: t1 });
      openDialogSafe(d2, { returnFocusTo: t2 });
      const bothOpen = Boolean(d1.open && d2.open);

      document.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {} });
      const afterEsc1 = { d1Open: d1.open, d2Open: d2.open, t2Focused: t2._focusedCount, t1Focused: t1._focusedCount };

      document.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {} });
      const afterEsc2 = { d1Open: d1.open, d2Open: d2.open, t1Focused: t1._focusedCount };

      return { bothOpen, afterEsc1, afterEsc2 };
    })()`, sb);

    assert.strictEqual(res.bothOpen, true, 'Cả 2 hộp thoại lồng nhau phải mở hợp lệ');
    assert.strictEqual(res.afterEsc1.d2Open, false, 'Escape đầu tiên phải đóng hộp thoại trên cùng (LIFO)');
    assert.strictEqual(res.afterEsc1.d1Open, true, 'Escape đầu tiên KHÔNG được đóng hộp thoại bên dưới');
    assert.ok(res.afterEsc1.t2Focused >= 1, 'Đóng hộp thoại trên cùng phải trả focus về trigger của nó');
    assert.strictEqual(res.afterEsc2.d1Open, false, 'Escape thứ hai phải đóng hộp thoại còn lại');
    assert.ok(res.afterEsc2.t1Focused >= 1, 'Đóng hộp thoại gốc phải trả focus về trigger ban đầu');

    const tableHtml = fs.readFileSync(path.join(REPO_ROOT, 'pages/manager-table-management.html'), 'utf8');
    const userHtml = fs.readFileSync(path.join(REPO_ROOT, 'pages/admin-user-management.html'), 'utf8');
    assert.ok(!/id="btn-open-add-table"[^>]*data-open=/.test(tableHtml), '#btn-open-add-table không được mang data-open gây mở đúp');
    assert.ok(!/id="btn-open-add-user"[^>]*data-open=/.test(userHtml), '#btn-open-add-user không được mang data-open gây mở đúp');
  });

  await test('22. [Gen 4] Biên lai đã chốt bất biến khi đổi VAT/phí PV, confirmPaymentRemote xóa giảm giá về 0 & đối soát chốt ca computeShiftSummary', async () => {
    const sb = createRuntimeSandbox('manager-payments', ['js/manager-payment-requests.js']);
    await vm.runInContext(`bootPage(() => {})`, sb);

    sb.sessionStorage.setItem('menumind:session', JSON.stringify({
      staff: { id: 'u-mgr', name: 'Trần Quản Lý', email: 'manager@menumind.vn', role: 'manager', status: 'active' }
    }));

    // Tạo phiếu pending có giảm giá 20.000₫ ở mức 5% phí PV / 0% VAT, rồi thu ngân xác nhận với discount: 0
    await vm.runInContext(`(async () => {
      const p = await createManualTablePayment('B04', 'cash', { discount: 20000, confirmNow: false });
      await confirmPaymentRemote(p.id, { discount: 0, method: 'cash', cashTendered: 500000 });
      globalThis.__paidId = p.id;
    })()`, sb);

    const paid = vm.runInContext(`getStore('payments', []).find(x => x.id === __paidId)`, sb);
    assert.strictEqual(paid.status, 'paid');
    assert.strictEqual(paid.discount, 0, 'Xác nhận thanh toán với discount: 0 phải ghi đè xóa sạch giảm giá cũ');
    assert.strictEqual(paid.service_fee_rate, 5, 'Biên lai phải chốt cứng service_fee_rate tại thời điểm thu');
    assert.strictEqual(paid.vat_rate, 0, 'Biên lai phải chốt cứng vat_rate tại thời điểm thu');
    assert.strictEqual(paid.amount, paid.subtotal + paid.service_fee + paid.vat_amount, 'amount phải khớp tuyệt đối tổng các thành phần snapshot');
    const expectedBeforeRateChange = paid.amount;

    // Đổi biểu phí giữa ca sang 10% phí PV + 10% VAT -> biên lai ĐÃ CHỐT và hộp thoại in biên lai không được thay đổi số tiền
    const receiptHtmlAfterChange = vm.runInContext(`(() => {
      setStore('settings', { ...getStore('settings', {}), serviceFeeRate: 10, vatRate: 10 });
      showReceiptDialog('B04', __paidId);
      return document.querySelector('#receipt-dialog')?.innerHTML || '';
    })()`, sb);
    const storedPaid = vm.runInContext(`getStore('payments', []).find(x => x.id === __paidId)`, sb);
    assert.strictEqual(storedPaid.amount, expectedBeforeRateChange, 'Đổi VAT giữa ca không được làm biến đổi số tiền biên lai đã chốt');
    assert.strictEqual(storedPaid.service_fee_rate, 5, 'Biên lai đã chốt phải giữ nguyên tỷ lệ phí PV cũ');
    assert.strictEqual(storedPaid.vat_rate, 0, 'Biên lai đã chốt phải giữ nguyên tỷ lệ VAT cũ');
    assert.ok(receiptHtmlAfterChange.includes('Phí phục vụ (5%)') && !receiptHtmlAfterChange.includes('Phí phục vụ (10%)'), 'Hộp thoại biên lai đã chốt phải hiển thị đúng biểu phí đã snapshot (5%) thay vì tỷ lệ mới (10%)');

    // Kiểm tra computeShiftSummary lọc đúng theo mốc chốt ca gần nhất
    const shiftSummary = vm.runInContext(`
      computeShiftSummary([
        { id: 'p-old', status: 'paid', method: 'cash', amount: 100000, paid_at: '2026-10-26T08:00:00.000Z' },
        { id: 'p-new1', status: 'paid', method: 'cash', amount: 150000, discount: 10000, paid_at: '2026-10-26T15:00:00.000Z' },
        { id: 'p-new2', status: 'paid', method: 'bank_transfer', amount: 250000, paid_at: '2026-10-26T16:30:00.000Z' },
        { id: 'p-pend', status: 'pending', method: 'cash', amount: 90000, requested_at: '2026-10-26T16:40:00.000Z' }
      ], '2026-10-26T14:00:00.000Z')
    `, sb);
    assert.strictEqual(shiftSummary.paidCount, 2, 'Chốt ca chỉ được tính 2 hóa đơn phát sinh sau mốc cutoff');
    assert.strictEqual(shiftSummary.cashTotal, 150000);
    assert.strictEqual(shiftSummary.transferTotal, 250000);
    assert.strictEqual(shiftSummary.grandPaid, 400000);
    assert.strictEqual(shiftSummary.discountTotal, 10000);
  });

  await test('23. [Gen 4] Sao lưu schemaVersion 4 (serviceCalls/shifts), xóa giỏ/phiếu ma, chống __proto__ & khóa sửa đơn đã chốt + mở lại đơn cancelled', async () => {
    const sb = createRuntimeSandbox('kitchen-order-detail', ['js/kitchen-order-detail.js']);
    await vm.runInContext(`bootPage(() => {})`, sb);

    // Tạo service call + shift record rồi export backup v4
    const exported = vm.runInContext(`(() => {
      sendServiceCall('A01', 'Thêm đá', '');
      setStore('shifts', [{ id: 'sh-1', closedAt: new Date().toISOString(), totalRevenue: 300000 }]);
      return exportRestaurantBackup();
    })()`, sb);

    assert.strictEqual(exported.schemaVersion, 4, 'Bản sao lưu Gen 4 phải có schemaVersion === 4');
    assert.ok(Array.isArray(exported.data.serviceCalls) && exported.data.serviceCalls.length >= 1, 'Backup v4 phải bao gồm serviceCalls');
    assert.ok(Array.isArray(exported.data.shifts) && exported.data.shifts.length === 1, 'Backup v4 phải bao gồm shifts');

    // Kiểm tra các payload độc hại / sai cấu trúc đều bị từ chối
    const badPayloads = [
      JSON.stringify({ ...exported, data: { ...exported.data, orders: [null] } }),
      JSON.stringify({ ...exported, data: { ...exported.data, tables: [{ code: 'A01' }] } }),
      '{"app":"MenuMind","schemaVersion":4,"data":{"__proto__":{"polluted":true},"menuItems":[],"tables":[],"orders":[],"payments":[],"feedback":[],"staff":[{"id":"u1","role":"admin","status":"active","email":"a@b.c"}],"settings":{}}}',
      JSON.stringify({ ...exported, data: { ...exported.data, staff: [{ id: 'u-bad', name: 'Admin', role: 'admin', status: 'active', email: 'not-an-email' }] } })
    ];
    for (const raw of badPayloads) {
      let rejected = false;
      try {
        vm.runInContext(`validateBackupPayload(${JSON.stringify(raw)})`, sb);
      } catch {
        rejected = true;
      }
      assert.strictEqual(rejected, true, `Payload sao lưu không hợp lệ phải bị từ chối: ${raw.slice(0, 60)}`);
    }

    // Tạo giỏ/phiếu ma rồi restore -> phải dọn sạch khóa ma
    sb.localStorage.setItem('menumind:carts', JSON.stringify({ A01: [{ menuId: 'm01', qty: 3 }] }));
    sb.localStorage.setItem('menumind:payment', JSON.stringify({ id: 'ghost-pay' }));
    sb.localStorage.setItem('menumind:cart:A01', JSON.stringify([{ menuId: 'm01', qty: 2 }]));
    vm.runInContext(`importRestaurantBackup(${JSON.stringify(exported)})`, sb);
    assert.strictEqual(sb.localStorage.getItem('menumind:carts'), null, 'Khôi phục backup phải xóa sạch giỏ hàng ma menumind:carts');
    assert.strictEqual(sb.localStorage.getItem('menumind:payment'), null, 'Khôi phục backup phải xóa sạch phiếu cũ menumind:payment');
    assert.strictEqual(sb.localStorage.getItem('menumind:cart:A01'), null, 'Khôi phục backup phải xóa sạch menumind:cart:* cũ');

    // Void toàn bộ món -> tự hủy cancelled -> khôi phục món -> phải mở lại cooking & tính lại total > 0
    const voidFlow = vm.runInContext(`(() => {
      api.createOrder({
        id: 'MM-G4-VOID',
        table: 'A05',
        status: 'cooking',
        items: [{ menuId: 'm01', name: 'Cá hồi áp chảo', qty: 1, unitPrice: 185000, done: false }]
      });
      const v1 = voidOrRestoreOrderItem('MM-G4-VOID', 0);
      const statusAfterVoidAll = v1.order.status;
      const totalAfterVoidAll = v1.order.total;

      const v2 = voidOrRestoreOrderItem('MM-G4-VOID', 0);
      const statusAfterRestore = v2.order.status;
      const totalAfterRestore = v2.order.total;

      // Chốt thanh toán đơn này -> phải khóa hoàn toàn việc hủy/khôi phục món
      const payments = getStore('payments', []);
      payments.unshift({ id: 'pay-settled-g4', table_code: 'A05', status: 'paid', amount: totalAfterRestore, orderIds: ['MM-G4-VOID'] });
      setStore('payments', payments);
      const locked = isOrderSettledOrPaid(getStore('orders', []).find(x => x.id === 'MM-G4-VOID'));
      const blockedRes = voidOrRestoreOrderItem('MM-G4-VOID', 0);
      return { statusAfterVoidAll, totalAfterVoidAll, statusAfterRestore, totalAfterRestore, locked, blockedRes };
    })()`, sb);

    assert.strictEqual(voidFlow.statusAfterVoidAll, 'cancelled', 'Hủy hết món phải tự chuyển đơn sang cancelled');
    assert.strictEqual(voidFlow.totalAfterVoidAll, 0);
    assert.strictEqual(voidFlow.statusAfterRestore, 'cooking', 'Khôi phục món trên đơn cancelled phải mở lại sang cooking');
    assert.ok(voidFlow.totalAfterRestore > 0, 'Khôi phục món phải tính lại tổng tiền > 0');
    assert.strictEqual(voidFlow.locked, true, 'isOrderSettledOrPaid phải nhận diện đơn đã chốt thanh toán');
    assert.strictEqual(voidFlow.blockedRes?.blocked, true, 'Không được phép hủy/khôi phục món trên đơn đã thanh toán');
  });

  await test('24. [Gen 4] <details> không chặn auto-refresh, cập nhật [data-live-avg-wait], CSV giữ số âm, Command Palette theo vai trò & singleton AudioContext', async () => {
    const sb = createRuntimeSandbox('kitchen-board');
    await vm.runInContext(`bootPage(() => {})`, sb);

    const check = vm.runInContext(`(() => {
      // 1. <details open> không chặn auto-refresh, còn <input> focus thì chặn
      const det = document.createElement('details');
      det.open = true;
      document.body.append(det);
      const blockedByDetails = isUserInteractingWithForm();

      const inp = document.createElement('input');
      inp.type = 'text';
      document.body.append(inp);
      document.activeElement = inp;
      const blockedByInput = isUserInteractingWithForm();
      document.activeElement = document.body;

      // 2. patchLiveWaitNodes cập nhật [data-live-avg-wait]
      const avgNode = document.createElement('strong');
      avgNode.dataset.liveAvgWait = '1';
      avgNode.textContent = '--';
      document.body.append(avgNode);
      const patched = patchLiveWaitNodes();
      const avgText = avgNode.textContent;

      // 3. formatCsvCell giữ nguyên số âm hợp lệ & chặn công thức nguy hiểm
      const csvNegNum = formatCsvCell(-50000);
      const csvNegStr = formatCsvCell('-12500');
      const csvNegFormula = formatCsvCell('-cmd|calc');

      // 4. Command Palette: bếp không thấy Bàn ăn/Cài đặt, và filter-before-slice tìm được bàn/món cuối danh sách
      sessionStorage.setItem('menumind:session', JSON.stringify({
        staff: { id: 'u-k', name: 'Bếp trưởng', email: 'kitchen@menumind.vn', role: 'kitchen', status: 'active' }
      }));
      const kitchenAll = getCommandPaletteItems('');
      const kitchenHasTables = kitchenAll.some(i => i.id === 'nav-tables' || i.id === 'nav-settings');
      const lateDish = getStore('menuItems', []).slice(-1)[0];
      const foundLateDish = lateDish ? getCommandPaletteItems(lateDish.name).some(i => i.id === 'dish-' + lateDish.id) : true;

      // 5. Singleton AudioContext
      let audioCtxCtorCount = 0;
      window.AudioContext = function MockAudioContext() {
        audioCtxCtorCount += 1;
        this.state = 'running';
        this.currentTime = 0;
        this.destination = {};
        this.createOscillator = () => ({ type: '', frequency: { value: 0 }, connect() {}, start() {}, stop() {} });
        this.createGain = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} });
      };
      toggleSoundMuted(false);
      playNotificationChime('order');
      playNotificationChime('alert');
      playNotificationChime('order');

      return { blockedByDetails, blockedByInput, patched, avgText, csvNegNum, csvNegStr, csvNegFormula, kitchenHasTables, foundLateDish, audioCtxCtorCount };
    })()`, sb);

    assert.strictEqual(check.blockedByDetails, false, 'Thẻ <details open> không được chặn vòng lặp auto-refresh');
    assert.strictEqual(check.blockedByInput, true, 'Đang focus trong <input> phải tạm hoãn auto-refresh');
    assert.strictEqual(check.patched, true);
    assert.ok(/^\d+ phút$/.test(check.avgText), `patchLiveWaitNodes phải ghi phút hợp lệ, nhận: ${check.avgText}`);
    assert.strictEqual(check.csvNegNum, '-50000', 'formatCsvCell phải giữ nguyên số âm thực');
    assert.strictEqual(check.csvNegStr, '-12500', 'formatCsvCell phải giữ nguyên chuỗi số âm thực');
    assert.strictEqual(check.csvNegFormula, "'-cmd|calc", 'formatCsvCell vẫn phải vô hiệu hóa chuỗi công thức bắt đầu bằng -');
    assert.strictEqual(check.kitchenHasTables, false, 'Vai trò Bếp không được thấy Bàn ăn hoặc Cài đặt trong Command Palette');
    assert.strictEqual(check.foundLateDish, true, 'Command Palette phải lọc toàn bộ danh sách trước khi cắt slice');
    assert.strictEqual(check.audioCtxCtorCount, 1, 'AudioContext phải được tái sử dụng theo mẫu singleton (1 lần khởi tạo)');
  });

  await test('25. [Gen 4] Kiểm toán đồng bộ A11y, CSS & 17 trang HTML (SVG favicon, không button trong label, không tablist giả, Z-report print & 21 JS / 17 HTML)', () => {
    const jsFiles = fs.readdirSync(path.join(REPO_ROOT, 'js')).filter(f => f.endsWith('.js'));
    assert.strictEqual(jsFiles.length, 21, 'Phải giữ chính xác 21 tệp JS trong thư mục js/');

    const pageHtmls = fs.readdirSync(path.join(REPO_ROOT, 'pages')).filter(f => f.endsWith('.html'));
    const allHtmlPaths = [path.join(REPO_ROOT, 'index.html'), ...pageHtmls.map(f => path.join(REPO_ROOT, 'pages', f))];
    assert.strictEqual(allHtmlPaths.length, 17, 'Phải giữ chính xác 17 trang HTML');

    for (const fullPath of allHtmlPaths) {
      const html = fs.readFileSync(fullPath, 'utf8');
      assert.ok(/<link[^>]+rel="icon"[^>]+data:image\/svg\+xml/.test(html), `Thiếu inline SVG favicon trong ${path.basename(fullPath)}`);
      assert.ok(!html.includes('\uFFFD'), `Phát hiện ký tự lỗi UTF-8 trong ${path.basename(fullPath)}`);
    }

    const fbHtml = fs.readFileSync(path.join(REPO_ROOT, 'pages/manager-feedback-center.html'), 'utf8');
    assert.ok(!fbHtml.includes('role="tablist"'), 'manager-feedback-center.html không được dùng role="tablist" khi không có tabpanel');
    assert.ok(fbHtml.includes('aria-pressed="true"'), 'manager-feedback-center.html phải dùng aria-pressed cho nhóm nút lọc');

    // Quick-note chips không nằm bên trong thẻ <label> (kiểm tra đúng cả HTML tĩnh lẫn template JS động)
    for (const [file, id] of [
      ['pages/diner-dish-detail.html', 'dish-quick-notes'],
      ['js/diner-table-order.js', 'order-quick-notes'],
      ['js/kitchen-order-detail.js', 'kitchen-quick-notes']
    ]) {
      const src = fs.readFileSync(path.join(REPO_ROOT, file), 'utf8');
      assert.ok(src.includes(`id="${id}"`), `${file} phải chứa nhóm nút ghi chú #${id}`);
      assert.ok(!new RegExp(`<label[^>]*>[\\s\\S]*?id="${id}"[\\s\\S]*?<\\/label>`).test(src), `${file}: #${id} không được lồng nút bấm trong thẻ <label>`);
    }

    const commonCss = fs.readFileSync(path.join(REPO_ROOT, 'css/common.css'), 'utf8');
    for (const token of ['.service-calls-banner', '.bulk-action-buttons', '.network-status-banner', 'body.print-zreport #z-report-dialog', '@starting-style', '.card-qty-stepper .qty-step-btn']) {
      assert.ok(commonCss.includes(token), `css/common.css thiếu luật Gen 4: ${token}`);
    }

    const statusCss = fs.readFileSync(path.join(REPO_ROOT, 'css/diner-order-status.css'), 'utf8');
    assert.ok(statusCss.includes('.vietqr-preview-box') && statusCss.includes('.service-bell-panel'), 'css/diner-order-status.css phải có kiểu VietQR & Service Bell');
    assert.ok(/\.payment-methods\s+label\s*\{[^}]*position:\s*relative/.test(statusCss), '.payment-methods label phải đặt position: relative để chặn tràn ngang 360px');
    assert.ok(/\.mini-order-progress>span small\s*\{[^}]*color:\s*inherit/.test(statusCss), '.mini-order-progress>span small phải kế thừa màu chữ (color: inherit) để đạt WCAG AA');

    const html404 = fs.readFileSync(path.join(REPO_ROOT, 'pages/404.html'), 'utf8');
    assert.ok(html404.includes('Thực đơn QR') && !html404.includes('>Menu QR<'), 'pages/404.html phải dùng tiếng Việt nhất quán "Thực đơn QR"');
    assert.ok(html404.includes('diner-cart.js'), 'pages/404.html phải nạp diner-cart.js để huy hiệu giỏ hàng khớp số món thực');

    const salesJs = fs.readFileSync(path.join(REPO_ROOT, 'js/admin-sales-insights.js'), 'utf8');
    assert.ok(/let currentPeriod = 'today';/.test(salesJs), 'admin-sales-insights.js phải mặc định mở giai đoạn today (100% dữ liệu thực)');
    assert.ok(!salesJs.includes("'=== PHẦN"), 'CSV báo cáo bán hàng không được bắt đầu dòng tiêu đề bằng ký tự ===');

    // Kiểm tra ưu tiên nút [data-shortcut-save] trên Ctrl+S & sync tỷ lệ phí trong recalculatePendingPayment
    const commonJs = fs.readFileSync(path.join(REPO_ROOT, 'js/common.js'), 'utf8');
    assert.ok(commonJs.includes("document.querySelector('[data-shortcut-save]') ||"), 'Ctrl+S phải ưu tiên [data-shortcut-save] trước [data-update-order]');
    const dbJs = fs.readFileSync(path.join(REPO_ROOT, 'js/database.js'), 'utf8');
    assert.ok(dbJs.includes('pending.service_fee_rate = totals.serviceFeeRate;') && dbJs.includes('pending.vat_rate = totals.vatRate;'), 'recalculatePendingPayment phải đồng bộ cả service_fee_rate và vat_rate');
  });

  if (!process.exitCode) {
    console.log(`\nALL ${passed} TEST SUITES PASSED CLEANLY!`);
  }
}

runAllTests();
