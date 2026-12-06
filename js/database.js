// ==========================================================================
// js/database.js - Hybrid Real-Time Data & Supabase Adapter
// Hoạt động 100% thời gian thực qua LocalStorage + BroadcastChannel,
// đồng thời tương thích tự động với Supabase REST/RPC khi có kết nối thực.
// ==========================================================================

let SUPABASE_URL = window.MENUMIND_SUPABASE?.url || '';
let SUPABASE_KEY = window.MENUMIND_SUPABASE?.key || '';
let remoteEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);

function isRemoteEnabled() {
  return Boolean(remoteEnabled);
}
window.isRemoteEnabled = isRemoteEnabled;

function isRealAuthToken(token) {
  return Boolean(token && typeof token === 'string' && !token.startsWith('demo-') && token !== 'demo-local-token');
}

async function apiFetch(resource, options = {}) {
  if (!remoteEnabled) throw new Error('Supabase chưa được cấu hình');
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${resource}`, { cache: 'no-store', ...options, headers });
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    const message = errorBody.message || errorBody.error_description || errorBody.msg || `Supabase ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.code = errorBody.code;
    throw error;
  }
  if (response.status === 204) return null;
  return response.json();
}

async function signIn(email, password) {
  if (!remoteEnabled) throw new Error('Chưa cấu hình máy chủ đăng nhập');
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error_description || payload.msg || 'Email hoặc mật khẩu không đúng');
  return payload;
}

async function getStaffRole(email, token) {
  const rows = await apiFetch(`staff?select=id,name,email,role,status,shift&email=eq.${encodeURIComponent(email)}&limit=1`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const staff = rows?.[0];
  if (!staff || staff.status !== 'active') throw new Error('Tài khoản chưa được cấp quyền hoạt động');
  return staff;
}

async function configureSupabase() {
  if (remoteEnabled) return;
  const root = typeof ROOT !== 'undefined' ? ROOT : '.';
  try {
    const response = await fetch(`${root}/assets/config/supabase.json`, { cache: 'no-store' });
    if (!response.ok) throw new Error('config unavailable');
    const config = await response.json();
    SUPABASE_URL = String(config.url || '').replace(/\/$/, '');
    SUPABASE_KEY = String(config.publishableKey || '');
    remoteEnabled = Boolean(
      SUPABASE_URL &&
      SUPABASE_KEY &&
      !SUPABASE_KEY.toLowerCase().includes('your') &&
      !SUPABASE_KEY.includes('<')
    );
  } catch (error) {
    remoteEnabled = false;
  }
}

async function readRemoteData() {
  if (!remoteEnabled) return null;
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  const hasRealAuth = isRealAuthToken(auth?.accessToken);
  if (!hasRealAuth) return null;
  const secured = { headers: { Authorization: `Bearer ${auth.accessToken}` } };
  const safeRead = async (resource, options = {}) => {
    try { return await apiFetch(resource, options); }
    catch { return []; }
  };
  const [menuItems, tables] = await Promise.all([safeRead('menuItems?select=*'), safeRead('tables?select=*')]);
  const canReadPayments = ['service', 'manager', 'admin'].includes(auth?.staff?.role);
  const [staff, orders, feedback, payments] = await Promise.all([
    safeRead('staff?select=*', secured),
    safeRead('orders?select=*&order=createdAt.desc', secured),
    safeRead('feedback?select=*&order=createdAt.desc', secured),
    canReadPayments ? safeRead('payments?select=*&order=created_at.desc', secured) : Promise.resolve([])
  ]);
  return {
    menuItems,
    tables: tables.map(t => ({ ...t, id: t.code || t.id })),
    staff,
    orders: orders.map(o => ({ ...o, table: o.table, createdAt: o.createdAt || o.created_at })),
    feedback,
    payments
  };
}

async function remoteWrite(resource, method, body, query = '', accessToken = '') {
  if (!remoteEnabled || !isRealAuthToken(accessToken)) return null;
  return apiFetch(`${resource}${query}`, {
    method,
    headers: {
      Prefer: 'return=representation',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify(body)
  });
}

async function callRpc(name, body, accessToken = '') {
  if (!remoteEnabled) throw new Error('Supabase offline');
  const headers = isRealAuthToken(accessToken) ? { Authorization: `Bearer ${accessToken}` } : {};
  return apiFetch(`rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(body) });
}

// ==========================================================================
// QUẢN LÝ PHIÊN BÀN QR (DINING SESSIONS) THỜI GIAN THỰC
// ==========================================================================

function getLocalSessions() {
  try {
    return JSON.parse(localStorage.getItem('menumind:sessions') || '{}') || {};
  } catch {
    return {};
  }
}

function saveLocalSessions(sessions) {
  if (typeof setStore === 'function') {
    setStore('sessions', sessions);
  } else {
    localStorage.setItem('menumind:sessions', JSON.stringify(sessions));
  }
}

function generateSessionToken(table) {
  const rand = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-6);
  return `qr-${String(table).toLowerCase()}-${rand}`;
}

function ensureTableSession(tableCode, forceNew = false) {
  const code = String(tableCode || 'A01').trim().toUpperCase();
  const sessions = getLocalSessions();
  const now = Date.now();
  const existing = sessions[code];

  if (!forceNew && existing && existing.status === 'active' && new Date(existing.expires_at).getTime() > now) {
    return existing;
  }

  const randSuffix = Math.random().toString(36).slice(2, 6);
  const session = {
    id: `ds-${code.toLowerCase()}-${now.toString(36)}-${randSuffix}`,
    table_code: code,
    token: generateSessionToken(code),
    status: 'active',
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + 8 * 3600 * 1000).toISOString(),
    closed_at: null
  };
  sessions[code] = session;
  saveLocalSessions(sessions);
  return session;
}

function archiveTableOrdersForClosedSession(code, closedSessionId = '') {
  if (typeof getStore !== 'function' || typeof setStore !== 'function') return;
  const orders = getStore('orders', appData?.orders || []);
  let changed = false;
  orders.forEach(o => {
    if (String(o.table || '').toUpperCase() !== code) return;
    if (['new', 'cooking', 'ready'].includes(o.status)) {
      o.status = 'served';
      o.wait = typeof getOrderWait === 'function' ? getOrderWait(o) : (o.wait || 10);
      o.updatedAt = new Date().toISOString();
      changed = true;
    }
    if (!o.diningSessionId && closedSessionId) {
      o.diningSessionId = closedSessionId;
      changed = true;
    }
    if (!o.archivedSession) {
      o.archivedSession = true;
      changed = true;
    }
  });
  if (changed) {
    setStore('orders', orders);
    if (typeof appData !== 'undefined') appData.orders = orders;
  }
}

function clearTableCartStorage(code) {
  if (typeof getStore !== 'function' || typeof setStore !== 'function') return;
  const carts = getStore('carts', {});
  if (carts && Object.prototype.hasOwnProperty.call(carts, code)) {
    delete carts[code];
    setStore('carts', carts);
  }
  try {
    localStorage.removeItem(`menumind:cart:${code}`);
  } catch {
    // Bỏ qua nếu môi trường chặn xóa trực tiếp
  }
}

async function validateQrSession(table, token) {
  const code = String(table || '').trim().toUpperCase();
  if (!code || !/^[A-Z0-9_-]{1,10}$/.test(code)) return false;

  const tables = typeof getStore === 'function' ? getStore('tables', appData?.tables || []) : [];
  const tableObj = tables.find(t => String(t.id || '').toUpperCase() === code);
  if (tables.length > 0 && !tableObj) {
    return false;
  }
  if (tableObj && tableObj.status === 'cleaning') {
    return false;
  }

  const sessions = getLocalSessions();
  const localSession = sessions[code];

  if (localSession) {
    const notExpired = new Date(localSession.expires_at).getTime() > Date.now();
    if (localSession.status === 'closed' || !notExpired) {
      return false;
    }
    if (token && localSession.token && localSession.token !== token) {
      return false;
    }
    return true;
  }

  // Nếu chưa có phiên cục bộ nhưng có token hợp lệ gửi từ QR in sẵn (hoặc Supabase)
  if (token) {
    if (remoteEnabled) {
      try {
        const res = await callRpc('validate_dining_session', { p_table: code, p_token: token });
        if (!res) return false;
      } catch {
        // Fallback cục bộ bên dưới
      }
    }
    const expectedPrefix = `qr-${code.toLowerCase()}`;
    if (!String(token).toLowerCase().startsWith(expectedPrefix)) {
      return false;
    }
    const created = ensureTableSession(code, false);
    created.token = token;
    sessions[code] = created;
    saveLocalSessions(sessions);
    return true;
  }

  ensureTableSession(code, false);
  return true;
}

async function createQrSession(table) {
  const code = String(table || '').trim().toUpperCase();
  if (!code) throw new Error('Mã bàn không hợp lệ');

  const prevSessions = getLocalSessions();
  const prevSessionId = prevSessions[code]?.id || '';

  // Đóng gói lưu trữ toàn bộ đơn cũ của bàn trước khi cấp phiên QR mới để không cộng dồn nhầm
  archiveTableOrdersForClosedSession(code, prevSessionId);

  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  if (remoteEnabled && isRealAuthToken(auth?.accessToken)) {
    try {
      const rows = await callRpc('create_dining_session', { p_table: code }, auth.accessToken);
      if (rows?.[0]) {
        const s = rows[0];
        const sessions = getLocalSessions();
        sessions[code] = {
          id: `ds-${code.toLowerCase()}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          table_code: s.table_code || code,
          token: s.token,
          status: 'active',
          created_at: new Date().toISOString(),
          expires_at: s.expires_at
        };
        saveLocalSessions(sessions);
        clearTableCartStorage(code);
        return sessions[code];
      }
    } catch (e) {
      console.warn('Fallback cấp QR cục bộ:', e.message);
    }
  }

  // Tạo phiên mới trên bộ nhớ thời gian thực
  const session = ensureTableSession(code, true);

  if (typeof getStore === 'function' && typeof setStore === 'function') {
    const tables = getStore('tables', appData?.tables || []);
    const targetTable = tables.find(t => t.id === code);
    if (targetTable) {
      targetTable.status = 'occupied';
      setStore('tables', tables);
      if (typeof appData !== 'undefined') appData.tables = tables;
    }

    const payments = getStore('payments', appData?.payments || []);
    let payChanged = false;
    payments.forEach(p => {
      if (p.table_code === code && p.status === 'pending') {
        p.status = 'cancelled';
        payChanged = true;
      }
    });
    if (payChanged) setStore('payments', payments);

    clearTableCartStorage(code);
  }

  return session;
}

async function closeQrSession(table) {
  const code = String(table || '').trim().toUpperCase();
  if (!code) throw new Error('Mã bàn không hợp lệ');

  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  if (remoteEnabled && isRealAuthToken(auth?.accessToken)) {
    try {
      await callRpc('close_dining_session', { p_table: code }, auth.accessToken);
    } catch (e) {
      console.warn('Fallback đóng phiên QR cục bộ:', e.message);
    }
  }

  const sessions = getLocalSessions();
  const closedSessionId = sessions[code]?.id || '';
  if (sessions[code]) {
    sessions[code].status = 'closed';
    sessions[code].closed_at = new Date().toISOString();
    saveLocalSessions(sessions);
  }

  archiveTableOrdersForClosedSession(code, closedSessionId);

  if (typeof getStore === 'function' && typeof setStore === 'function') {
    const tables = getStore('tables', appData?.tables || []);
    const targetTable = tables.find(t => t.id === code);
    if (targetTable) {
      targetTable.status = 'cleaning';
      setStore('tables', tables);
      if (typeof appData !== 'undefined') appData.tables = tables;
    }
    clearTableCartStorage(code);
    if (typeof resolveTableServiceCalls === 'function') resolveTableServiceCalls(code);
  }

  return true;
}

// ==========================================================================
// THANH TOÁN, ĐƠN HÀNG & PHẢN HỒI THỜI GIAN THỰC
// ==========================================================================

async function requestPayment(method, tableOverride = '') {
  const qr = typeof getQrSession === 'function' ? getQrSession() : null;
  const tableCode = String(tableOverride || qr?.table || sessionStorage.getItem('menumind:table') || 'A01').trim().toUpperCase();
  if (!['cash', 'card', 'bank_transfer'].includes(method)) {
    throw new Error('Vui lòng chọn phương thức thanh toán hợp lệ');
  }

  const rawOrders = typeof getSessionOrders === 'function'
    ? getSessionOrders(tableCode)
    : (typeof getStore === 'function' ? getStore('orders', appData?.orders || []) : []).filter(o => o.table === tableCode && !o.archivedSession);

  const tableOrders = rawOrders.filter(o => o.status !== 'cancelled');
  if (!tableOrders.length) {
    throw new Error('Phiên bàn hiện tại chưa có đơn hàng nào để thanh toán');
  }

  const totals = typeof calculateSessionTotals === 'function'
    ? calculateSessionTotals(tableOrders)
    : (() => {
        const sub = tableOrders.reduce((sum, o) => sum + (Number(o.subtotal) || 0), 0);
        const fee = Math.round(sub * 0.05);
        return { subtotal: sub, serviceFeeRate: 5, serviceFee: fee, vatRate: 0, vatAmount: 0, discount: 0, grandTotal: sub + fee };
      })();
  const totalAmount = totals.grandTotal;

  if (totalAmount <= 0) {
    throw new Error('Tổng tiền thanh toán phải lớn hơn 0 ₫');
  }

  const sessions = getLocalSessions();
  const session = sessions[tableCode] || ensureTableSession(tableCode, false);
  const payments = typeof getStore === 'function' ? getStore('payments', appData?.payments || []) : [];
  const sessionOrderIds = tableOrders.map(o => o.id);

  // Đảm bảo các đơn trong phiên gắn đúng diningSessionId
  const allOrders = typeof getStore === 'function' ? getStore('orders', appData?.orders || []) : [];
  let ordersPatched = false;
  allOrders.forEach(o => {
    if (sessionOrderIds.includes(o.id) && !o.diningSessionId) {
      o.diningSessionId = session.id;
      ordersPatched = true;
    }
  });
  if (ordersPatched && typeof setStore === 'function') {
    setStore('orders', allOrders, true);
  }

  let payment = payments.find(p => p.table_code === tableCode && p.status === 'pending');
  if (payment) {
    payment.dining_session_id = session.id;
    payment.subtotal = totals.subtotal;
    payment.service_fee_rate = totals.serviceFeeRate;
    payment.service_fee = totals.serviceFee;
    payment.vat_rate = totals.vatRate;
    payment.vat_amount = totals.vatAmount;
    payment.amount = totalAmount;
    payment.method = method;
    payment.orderIds = sessionOrderIds;
    payment.created_at = new Date().toISOString();
  } else {
    payment = {
      id: `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      dining_session_id: session.id,
      table_code: tableCode,
      reference: `HD-${tableCode}-${Math.floor(100 + Math.random() * 900)}`,
      method,
      subtotal: totals.subtotal,
      service_fee_rate: totals.serviceFeeRate,
      service_fee: totals.serviceFee,
      vat_rate: totals.vatRate,
      vat_amount: totals.vatAmount,
      discount: 0,
      amount: totalAmount,
      orderIds: sessionOrderIds,
      status: 'pending',
      created_at: new Date().toISOString(),
      paid_at: null
    };
    payments.unshift(payment);
  }

  if (typeof setStore === 'function') {
    setStore('payments', payments, false, { tableCode });
    setStore('payment', payment, true);
    if (typeof appData !== 'undefined') appData.payments = payments;
  }

  return payment;
}

async function createManualTablePayment(tableCode, method = 'cash', options = {}) {
  const canCheckout = typeof hasStaffSession === 'function'
    ? hasStaffSession(['service', 'manager', 'admin'])
    : Boolean(typeof getAuthSession === 'function' && ['service', 'manager', 'admin'].includes(getAuthSession()?.staff?.role));
  if (!canCheckout) {
    throw new Error('Chỉ nhân viên Phục vụ, Quản lý hoặc Quản trị mới có quyền khởi tạo thanh toán tại quầy');
  }
  const code = String(tableCode || '').trim().toUpperCase();
  if (!code) throw new Error('Vui lòng chọn mã bàn cần thu tiền');
  if (!['cash', 'card', 'bank_transfer'].includes(method)) {
    throw new Error('Phương thức thanh toán không hợp lệ');
  }
  const payments = typeof getStore === 'function' ? getStore('payments', appData?.payments || []) : [];
  if (payments.some(p => String(p.table_code || '').toUpperCase() === code && p.status === 'pending')) {
    throw new Error(`Bàn ${code} đã có yêu cầu thanh toán đang chờ xử lý`);
  }

  const payment = await requestPayment(method, code);
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  const freshPayments = typeof getStore === 'function' ? getStore('payments', appData?.payments || []) : [];
  const stored = freshPayments.find(p => p.id === payment.id);
  if (stored) {
    stored.initiated_by = auth?.staff?.name || auth?.staff?.email || 'Nhân viên';
    stored.initiated_by_id = auth?.staff?.id || null;
    if (Number(options.discount) > 0 && typeof calculateSessionTotals === 'function') {
      const orders = typeof getSessionOrders === 'function' ? getSessionOrders(code).filter(o => o.status !== 'cancelled') : [];
      const recalc = calculateSessionTotals(orders, null, Number(options.discount));
      stored.discount = recalc.discount;
      stored.service_fee = recalc.serviceFee;
      stored.vat_amount = recalc.vatAmount;
      stored.amount = recalc.grandTotal;
    }
    if (typeof setStore === 'function') {
      setStore('payments', freshPayments, false, { tableCode: code });
      if (typeof appData !== 'undefined') appData.payments = freshPayments;
    }
    if (options.confirmNow) {
      await confirmPaymentRemote(stored.id, options);
      const updatedList = getStore('payments', appData?.payments || []);
      return updatedList.find(p => p.id === stored.id) || stored;
    }
    return stored;
  }
  return payment;
}
window.createManualTablePayment = createManualTablePayment;

function recalculatePendingPayment(tableCode) {
  const code = String(tableCode || '').trim().toUpperCase();
  if (!code || typeof getStore !== 'function' || typeof setStore !== 'function') return null;

  const payments = getStore('payments', appData?.payments || []);
  const pending = payments.find(p => String(p.table_code || '').toUpperCase() === code && p.status === 'pending');
  if (!pending) return null;

  const sessionOrders = (typeof getSessionOrders === 'function' ? getSessionOrders(code) : getStore('orders', []).filter(o => o.table === code && !o.archivedSession))
    .filter(o => o.status !== 'cancelled');

  const totals = typeof calculateSessionTotals === 'function'
    ? calculateSessionTotals(sessionOrders, null, Number(pending.discount || 0))
    : (() => {
        const sub = sessionOrders.reduce((sum, o) => sum + (Number(o.subtotal) || 0), 0);
        return { subtotal: sub, serviceFee: Math.round(sub * 0.05), vatAmount: 0, discount: 0, grandTotal: sub + Math.round(sub * 0.05) };
      })();

  if (!sessionOrders.length || totals.grandTotal <= 0) {
    pending.status = 'cancelled';
    pending.amount = 0;
    pending.orderIds = [];
    pending.cancelled_at = new Date().toISOString();
    setStore('payments', payments, false, { tableCode: code });
    if (typeof appData !== 'undefined') appData.payments = payments;
    try { localStorage.removeItem('menumind:payment'); } catch {}
    return pending;
  }

  pending.subtotal = totals.subtotal;
  pending.discount = totals.discount;
  pending.service_fee_rate = totals.serviceFeeRate;
  pending.service_fee = totals.serviceFee;
  pending.vat_rate = totals.vatRate;
  pending.vat_amount = totals.vatAmount;
  pending.amount = totals.grandTotal;
  pending.orderIds = sessionOrders.map(o => o.id);
  setStore('payments', payments, false, { tableCode: code });
  setStore('payment', pending, true);
  if (typeof appData !== 'undefined') appData.payments = payments;
  return pending;
}

async function cancelPendingPayment(tableCode) {
  const code = String(tableCode || '').trim().toUpperCase();
  if (!code || typeof getStore !== 'function' || typeof setStore !== 'function') return false;
  const payments = getStore('payments', appData?.payments || []);
  const pending = payments.find(p => String(p.table_code || '').toUpperCase() === code && p.status === 'pending');
  if (!pending) return false;
  pending.status = 'cancelled';
  pending.cancelled_at = new Date().toISOString();
  setStore('payments', payments, false, { tableCode: code });
  if (typeof appData !== 'undefined') appData.payments = payments;
  try { localStorage.removeItem('menumind:payment'); } catch {}
  return true;
}

async function updatePendingPaymentMethod(tableCode, method) {
  const code = String(tableCode || '').trim().toUpperCase();
  if (!['cash', 'card', 'bank_transfer'].includes(method)) {
    throw new Error('Phương thức thanh toán không hợp lệ');
  }
  const payments = getStore('payments', appData?.payments || []);
  const pending = payments.find(p => String(p.table_code || '').toUpperCase() === code && p.status === 'pending');
  if (!pending) throw new Error('Không tìm thấy yêu cầu thanh toán đang chờ');
  pending.method = method;
  pending.updated_at = new Date().toISOString();
  setStore('payments', payments, false, { tableCode: code });
  setStore('payment', pending, true);
  if (typeof appData !== 'undefined') appData.payments = payments;
  return pending;
}

window.recalculatePendingPayment = recalculatePendingPayment;
window.cancelPendingPayment = cancelPendingPayment;
window.updatePendingPaymentMethod = updatePendingPaymentMethod;

async function loadQrPayment(qr) {
  const tableCode = String(qr?.table || sessionStorage.getItem('menumind:table') || '').trim().toUpperCase();
  if (!tableCode) return null;
  const payments = typeof getStore === 'function' ? getStore('payments', appData?.payments || []) : [];
  const sessions = getLocalSessions();
  const currentSession = sessions[tableCode];

  const match = payments.find(p =>
    p.table_code === tableCode &&
    (p.status === 'pending' || (currentSession && p.dining_session_id === currentSession.id && p.status === 'paid'))
  );
  return match || null;
}

function classifyFeedbackTheme(text, rating) {
  const lower = String(text || '').toLowerCase();
  if (/chờ|chậm|lâu|trễ|phút|giờ cao điểm/.test(lower)) return 'Thời gian chờ';
  if (/nhân viên|phục vụ|thái độ|nhắc|nhiệt tình|chu đáo/.test(lower)) return 'Thái độ phục vụ';
  if (/không gian|vườn|bàn|sạch|thoáng|nhạc|ấm cúng/.test(lower)) return 'Không gian';
  if (/cay|mặn|nhạt|ngọt|khẩu vị|vừa miệng/.test(lower)) return 'Khẩu vị';
  if (/giá|đắt|rẻ|hợp lý|tiền/.test(lower)) return 'Giá cả';
  if (/ngon|tươi|món|cá hồi|bò|salad|mì|cơm|trà|bánh/.test(lower)) return 'Hương vị món';
  return rating >= 4 ? 'Hương vị món' : 'Dịch vụ chung';
}

async function submitQrFeedback(rating, message, tableOverride = '') {
  const qr = typeof getQrSession === 'function' ? getQrSession() : null;
  const tableCode = String(tableOverride || qr?.table || sessionStorage.getItem('menumind:table') || 'A01').trim().toUpperCase();
  const numRating = Number(rating);
  const cleanText = String(message || '').trim();

  if (!numRating || numRating < 1 || numRating > 5) {
    throw new Error('Vui lòng chọn số sao từ 1 đến 5');
  }
  if (cleanText.length < 4) {
    throw new Error('Nội dung phản hồi cần ít nhất 4 ký tự');
  }

  const sessions = getLocalSessions();
  const session = sessions[tableCode] || ensureTableSession(tableCode, false);
  const feedbackList = typeof getStore === 'function' ? getStore('feedback', appData?.feedback || []) : [];

  const saved = {
    id: `f-${Date.now().toString(36)}`,
    table: tableCode,
    dining_session_id: session.id,
    rating: numRating,
    text: cleanText.slice(0, 500),
    theme: classifyFeedbackTheme(cleanText, numRating),
    status: 'new',
    createdAt: new Date().toISOString()
  };

  feedbackList.unshift(saved);
  if (typeof setStore === 'function') {
    setStore('feedback', feedbackList);
    if (typeof appData !== 'undefined') appData.feedback = feedbackList;
  }

  return saved;
}

async function createOrderRemote(order) {
  const qr = typeof getQrSession === 'function' ? getQrSession() : null;
  const token = qr?.token || getLocalSessions()[order.table]?.token || '';
  if (remoteEnabled && token) {
    try {
      await callRpc('place_qr_order', {
        p_table: order.table,
        p_token: token,
        p_order_id: order.id,
        p_items: order.items,
        p_total: order.total,
        p_note: order.note
      });
      order._remoteSynced = true;
    } catch (e) {
      order._remoteSynced = false;
      console.warn('Lưu đơn ở chế độ thời gian thực cục bộ:', e.message);
    }
  }
  return order;
}

async function updateOrderRemote(order) {
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  if (!remoteEnabled || !isRealAuthToken(auth?.accessToken)) return;
  try {
    await remoteWrite(
      'orders',
      'PATCH',
      { status: order.status, priority: order.priority, wait: order.wait, note: order.note },
      `?id=eq.${encodeURIComponent(order.id)}`,
      auth.accessToken
    );
  } catch (e) {
    console.warn('Cập nhật đơn cục bộ:', e.message);
  }
}

async function updateMenuRemote(item) {
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  if (!remoteEnabled || !isRealAuthToken(auth?.accessToken)) return;
  try {
    await remoteWrite(
      'menuItems',
      'PATCH',
      { available: item.available, price: item.price, name: item.name, category: item.category, description: item.description },
      `?id=eq.${encodeURIComponent(item.id)}`,
      auth.accessToken
    );
  } catch (e) {
    console.warn('Cập nhật thực đơn cục bộ:', e.message);
  }
}

async function createTableRemote(table) {
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  if (!remoteEnabled || !isRealAuthToken(auth?.accessToken)) return table;
  try {
    const rows = await remoteWrite('tables', 'POST', {
      code: table.id,
      zone: table.zone,
      seats: table.seats,
      status: table.status
    }, '', auth.accessToken);
    return rows?.[0] || table;
  } catch {
    return table;
  }
}

async function confirmPaymentRemote(paymentId, options = {}) {
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;

  if (typeof getStore === 'function' && typeof setStore === 'function') {
    const payments = getStore('payments', appData?.payments || []);
    const payment = payments.find(item => item.id === paymentId);
    if (!payment) throw new Error('Không tìm thấy yêu cầu thanh toán');
    if (payment.status === 'paid') {
      throw new Error('Hóa đơn này đã được xác nhận thanh toán trước đó');
    }
    if (payment.status !== 'pending') {
      throw new Error('Yêu cầu thanh toán này không còn hiệu lực');
    }

    if (remoteEnabled && isRealAuthToken(auth?.accessToken)) {
      try {
        await callRpc('confirm_payment', { p_payment_id: paymentId }, auth.accessToken);
      } catch (e) {
        console.warn('Xác nhận thanh toán cục bộ:', e.message);
      }
    }

    const tableCode = String(payment.table_code || '').toUpperCase();
    const sessions = getLocalSessions();
    const currentSession = tableCode ? (sessions[tableCode] || ensureTableSession(tableCode, false)) : null;

    if (currentSession && !payment.dining_session_id) {
      payment.dining_session_id = currentSession.id;
    }

    if (options && ['cash', 'card', 'bank_transfer'].includes(options.method)) {
      payment.method = options.method;
    }
    const effectiveDiscount = (options && options.discount !== undefined)
      ? Math.max(0, Math.round(Number(options.discount) || 0))
      : Math.max(0, Math.round(Number(payment.discount || 0)));

    if (typeof calculateSessionTotals === 'function') {
      const targetOrders = tableCode && typeof getSessionOrders === 'function'
        ? getSessionOrders(tableCode).filter(o => o.status !== 'cancelled')
        : [];
      if (targetOrders.length) {
        const recalc = calculateSessionTotals(targetOrders, null, effectiveDiscount);
        payment.subtotal = recalc.subtotal;
        payment.discount = recalc.discount;
        payment.service_fee_rate = recalc.serviceFeeRate;
        payment.service_fee = recalc.serviceFee;
        payment.vat_rate = recalc.vatRate;
        payment.vat_amount = recalc.vatAmount;
        payment.amount = recalc.grandTotal;
      } else if (Number.isFinite(Number(payment.subtotal)) && Number(payment.subtotal) > 0) {
        const recalc = calculateSessionTotals(Number(payment.subtotal), null, effectiveDiscount);
        payment.subtotal = recalc.subtotal;
        payment.discount = recalc.discount;
        payment.service_fee_rate = recalc.serviceFeeRate;
        payment.service_fee = recalc.serviceFee;
        payment.vat_rate = recalc.vatRate;
        payment.vat_amount = recalc.vatAmount;
        payment.amount = recalc.grandTotal;
      } else {
        const baseGross = Number(payment.amount || 0) + Math.max(0, Number(payment.discount || 0));
        const capped = Math.min(baseGross, effectiveDiscount);
        payment.discount = capped;
        payment.amount = Math.max(0, baseGross - capped);
      }
    }

    if (options && options.cashTendered !== undefined) {
      const tendered = Math.round(Number(options.cashTendered) || 0);
      if (tendered > 0) {
        payment.cash_tendered = tendered;
        payment.cash_change = Math.max(0, tendered - Number(payment.amount || 0));
      } else {
        delete payment.cash_tendered;
        delete payment.cash_change;
      }
    } else if (payment.method !== 'cash') {
      delete payment.cash_tendered;
      delete payment.cash_change;
    }

    if (tableCode) {
      const orders = getStore('orders', appData?.orders || []);
      const settledOrderIds = new Set(Array.isArray(payment.orderIds) ? payment.orderIds : []);
      orders.forEach(o => {
        if (String(o.table || '').toUpperCase() !== tableCode) return;
        const belongsToPaidSession =
          settledOrderIds.has(o.id) ||
          (payment.dining_session_id && o.diningSessionId === payment.dining_session_id) ||
          (!o.diningSessionId && !o.archivedSession && o.status !== 'cancelled');

        if (belongsToPaidSession) {
          if (['new', 'cooking', 'ready'].includes(o.status)) {
            o.status = 'served';
            o.wait = typeof getOrderWait === 'function' ? getOrderWait(o) : (o.wait || 12);
            o.updatedAt = new Date().toISOString();
          }
          if (payment.dining_session_id && !o.diningSessionId) {
            o.diningSessionId = payment.dining_session_id;
          }
          o.archivedSession = true;
          settledOrderIds.add(o.id);
        }
      });
      payment.orderIds = Array.from(settledOrderIds);
      setStore('orders', orders, false, { tableCode });
      if (typeof appData !== 'undefined') appData.orders = orders;

      if (sessions[tableCode]) {
        sessions[tableCode].status = 'closed';
        sessions[tableCode].closed_at = new Date().toISOString();
        saveLocalSessions(sessions);
      }

      const tables = getStore('tables', appData?.tables || []);
      const targetTable = tables.find(t => t.id === tableCode);
      if (targetTable) {
        targetTable.status = 'cleaning';
        setStore('tables', tables, false, { tableCode });
        if (typeof appData !== 'undefined') appData.tables = tables;
      }

      clearTableCartStorage(tableCode);
      if (typeof resolveTableServiceCalls === 'function') {
        resolveTableServiceCalls(tableCode);
      }
    }

    payment.status = 'paid';
    payment.paid_at = new Date().toISOString();
    payment.confirmed_by = auth?.staff?.name || auth?.staff?.email || 'Thu ngân';
    payment.confirmed_by_id = auth?.staff?.id || null;
    setStore('payments', payments, false, { tableCode });
    if (typeof appData !== 'undefined') appData.payments = payments;
  }
  return true;
}

// ==========================================================================
// TẢI ẢNH MÓN ĂN (HỖ TRỢ DATA URL NÉN CỤC BỘ & SUPABASE STORAGE)
// ==========================================================================

const MENU_IMAGE_BUCKET = 'menu-images';
const MENU_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MENU_IMAGE_MAX_SIZE = 5 * 1024 * 1024;

function validateMenuImage(file) {
  if (!(file instanceof File) || !file.size) throw new Error('Vui lòng chọn ảnh món ăn');
  if (!MENU_IMAGE_TYPES.has(file.type)) throw new Error('Ảnh phải có định dạng JPG, PNG hoặc WebP');
  if (file.size > MENU_IMAGE_MAX_SIZE) throw new Error('Ảnh không được lớn hơn 5 MB');
}

function menuImageExtension(file) {
  return ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' })[file.type] || 'jpg';
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.readAsDataURL(file);
  });
}

async function compressImageToDataUrl(file, maxWidth = 720, quality = 0.78) {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (typeof Image === 'undefined' || typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return rawDataUrl;
  }
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext?.('2d');
        if (!ctx) return resolve(rawDataUrl);
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed && compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

async function uploadMenuImage(file, itemId) {
  validateMenuImage(file);
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  const objectName = `${itemId}.${menuImageExtension(file)}`;

  if (remoteEnabled && isRealAuthToken(auth?.accessToken)) {
    try {
      const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${MENU_IMAGE_BUCKET}/${encodeURIComponent(objectName)}`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${auth.accessToken}`,
          'Content-Type': file.type,
          'x-upsert': 'true'
        },
        body: file
      });
      if (response.ok) {
        return {
          objectName,
          publicUrl: `${SUPABASE_URL}/storage/v1/object/public/${MENU_IMAGE_BUCKET}/${encodeURIComponent(objectName)}`
        };
      }
    } catch (e) {
      console.warn('Sử dụng DataURL nén cục bộ cho ảnh món ăn:', e.message);
    }
  }

  const dataUrl = await compressImageToDataUrl(file, 720, 0.78);
  return {
    objectName,
    publicUrl: dataUrl
  };
}

async function removeMenuImage(objectName) {
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  if (!remoteEnabled || !isRealAuthToken(auth?.accessToken) || !objectName) return;
  await fetch(`${SUPABASE_URL}/storage/v1/object/${MENU_IMAGE_BUCKET}/${encodeURIComponent(objectName)}`, {
    method: 'DELETE',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${auth.accessToken}` }
  }).catch(() => {});
}

async function createMenuItemRemote(item) {
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  if (!remoteEnabled || !isRealAuthToken(auth?.accessToken)) return item;
  const rows = await remoteWrite('menuItems', 'POST', item, '', auth.accessToken);
  return rows?.[0] || item;
}

async function createStaffProfileRemote(profile) {
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  if (!remoteEnabled || !isRealAuthToken(auth?.accessToken)) return profile;
  const rows = await callRpc('create_staff_profile', {
    p_name: profile.name,
    p_email: profile.email,
    p_role: profile.role,
    p_shift: profile.shift
  }, auth.accessToken);
  return rows?.[0] || profile;
}

async function setStaffStatusRemote(id, status) {
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  if (!remoteEnabled || !isRealAuthToken(auth?.accessToken)) return { id, status };
  const rows = await callRpc('set_staff_status', { p_staff_id: id, p_status: status }, auth.accessToken);
  return rows?.[0] || { id, status };
}

// ==========================================================================
// SAO LƯU & KHÔI PHỤC TOÀN BỘ DỮ LIỆU NHÀ HÀNG (JSON BACKUP / ATOMIC RESTORE)
// ==========================================================================

function exportRestaurantBackup() {
  const read = (key, fb) => (typeof getStore === 'function' ? getStore(key, fb) : fb);
  return {
    schemaVersion: 4,
    app: 'MenuMind',
    exportedAt: new Date().toISOString(),
    data: {
      menuItems: JSON.parse(JSON.stringify(read('menuItems', appData?.menuItems || []))),
      orders: JSON.parse(JSON.stringify(read('orders', appData?.orders || []))),
      tables: JSON.parse(JSON.stringify(read('tables', appData?.tables || []))),
      feedback: JSON.parse(JSON.stringify(read('feedback', appData?.feedback || []))),
      staff: JSON.parse(JSON.stringify(read('staff', appData?.staff || []))),
      payments: JSON.parse(JSON.stringify(read('payments', appData?.payments || []))),
      sessions: JSON.parse(JSON.stringify(getLocalSessions())),
      settings: JSON.parse(JSON.stringify(read('settings', null) || {})),
      aiDecisionsLog: JSON.parse(JSON.stringify(read('aiDecisionsLog', []))),
      serviceCalls: JSON.parse(JSON.stringify(read('serviceCalls', []))),
      shifts: JSON.parse(JSON.stringify(read('shifts', [])))
    }
  };
}

function isPlainBackupObject(val) {
  return Boolean(val && typeof val === 'object' && !Array.isArray(val));
}

function hasUnsafePrototypeKey(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 8) return false;
  if (Array.isArray(obj)) {
    return obj.some(item => hasUnsafePrototypeKey(item, depth + 1));
  }
  const ownKeys = Object.keys(obj);
  for (const k of ownKeys) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') return true;
    if (hasUnsafePrototypeKey(obj[k], depth + 1)) return true;
  }
  return false;
}

function validateBackupPayload(raw) {
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('Tệp sao lưu không phải JSON hợp lệ');
    }
  }
  if (!isPlainBackupObject(parsed) || parsed.app !== 'MenuMind' || !isPlainBackupObject(parsed.data)) {
    throw new Error('Tệp không đúng định dạng bản sao lưu MenuMind');
  }
  if (hasUnsafePrototypeKey(parsed)) {
    throw new Error('Bản sao lưu chứa khóa thuộc tính không an toàn');
  }
  const requiredArrays = ['menuItems', 'orders', 'tables', 'feedback', 'staff', 'payments'];
  for (const key of requiredArrays) {
    if (!Array.isArray(parsed.data[key])) {
      throw new Error(`Bản sao lưu thiếu danh sách bắt buộc: ${key}`);
    }
    for (let i = 0; i < parsed.data[key].length; i++) {
      const row = parsed.data[key][i];
      if (!isPlainBackupObject(row) || typeof row.id !== 'string' || !row.id.trim()) {
        throw new Error(`Bản ghi không hợp lệ trong danh sách ${key} (vị trí ${i + 1})`);
      }
      if (key === 'orders' && !Array.isArray(row.items)) {
        throw new Error(`Đơn hàng ${row.id} thiếu danh sách món ăn hợp lệ`);
      }
    }
  }
  if (parsed.data.settings !== undefined && !isPlainBackupObject(parsed.data.settings)) {
    throw new Error('Cấu hình settings trong bản sao lưu không hợp lệ');
  }
  if (parsed.data.sessions !== undefined && !isPlainBackupObject(parsed.data.sessions)) {
    throw new Error('Dữ liệu sessions trong bản sao lưu không hợp lệ');
  }
  if (parsed.data.serviceCalls !== undefined && (!Array.isArray(parsed.data.serviceCalls) || parsed.data.serviceCalls.some(r => !isPlainBackupObject(r)))) {
    throw new Error('Dữ liệu serviceCalls trong bản sao lưu không hợp lệ');
  }
  if (parsed.data.shifts !== undefined && (!Array.isArray(parsed.data.shifts) || parsed.data.shifts.some(r => !isPlainBackupObject(r)))) {
    throw new Error('Dữ liệu shifts trong bản sao lưu không hợp lệ');
  }
  const hasActiveAdmin = parsed.data.staff.some(u =>
    u &&
    u.role === 'admin' &&
    (u.status || 'active') === 'active' &&
    typeof u.email === 'string' &&
    u.email.includes('@') &&
    u.email.trim().length >= 5
  );
  if (!hasActiveAdmin) {
    throw new Error('Bản sao lưu phải có ít nhất 1 tài khoản Quản trị viên (admin) đang hoạt động với email hợp lệ');
  }
  return parsed;
}

function importRestaurantBackup(rawPayload) {
  const backup = validateBackupPayload(rawPayload);
  const d = backup.data;
  const keys = [
    'menuItems', 'orders', 'tables', 'feedback', 'staff', 'payments',
    'sessions', 'settings', 'aiDecisionsLog', 'serviceCalls', 'shifts'
  ];

  // Chụp ảnh toàn bộ khóa dữ liệu + giỏ món / thanh toán tạm để hoàn tác nguyên tử nếu setStore thất bại
  const snapshot = {};
  const transientKeys = new Set(['menumind:payment', 'menumind:carts', 'menumind:cartMeta', 'menumind:cart']);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('menumind:cart:')) transientKeys.add(k);
    }
  } catch {}

  keys.forEach(k => {
    try {
      snapshot[`menumind:${k}`] = localStorage.getItem(`menumind:${k}`);
    } catch {
      snapshot[`menumind:${k}`] = null;
    }
  });
  transientKeys.forEach(fullKey => {
    try {
      snapshot[fullKey] = localStorage.getItem(fullKey);
    } catch {
      snapshot[fullKey] = null;
    }
  });

  const rollback = () => {
    Object.entries(snapshot).forEach(([fullKey, val]) => {
      try {
        if (val === null) localStorage.removeItem(fullKey);
        else localStorage.setItem(fullKey, val);
      } catch {}
    });
    if (typeof refreshAppDataFromStorage === 'function') refreshAppDataFromStorage();
    if (typeof applySystemSettingsToDOM === 'function') applySystemSettingsToDOM();
  };

  try {
    const writes = [
      ['menuItems', d.menuItems],
      ['orders', d.orders],
      ['tables', d.tables],
      ['feedback', d.feedback],
      ['staff', d.staff],
      ['payments', d.payments],
      ['sessions', isPlainBackupObject(d.sessions) ? d.sessions : {}],
      ['settings', isPlainBackupObject(d.settings) ? d.settings : {}],
      ['aiDecisionsLog', Array.isArray(d.aiDecisionsLog) ? d.aiDecisionsLog : []],
      ['serviceCalls', Array.isArray(d.serviceCalls) ? d.serviceCalls : []],
      ['shifts', Array.isArray(d.shifts) ? d.shifts : []]
    ];
    for (const [k, val] of writes) {
      if (typeof setStore === 'function') {
        const ok = setStore(k, val, true);
        if (!ok) {
          rollback();
          throw new Error(`Không thể khôi phục mục "${k}" (bộ nhớ trình duyệt có thể đã đầy)`);
        }
      } else {
        localStorage.setItem(`menumind:${k}`, JSON.stringify(val));
      }
    }
    // Dọn giỏ món và phiếu thanh toán tạm cũ để không tồn tại trạng thái ma sau khi khôi phục
    transientKeys.forEach(fullKey => {
      try { localStorage.removeItem(fullKey); } catch {}
    });
    localStorage.setItem('menumind:seeded', '1');
    if (typeof refreshAppDataFromStorage === 'function') refreshAppDataFromStorage();
    if (typeof applySystemSettingsToDOM === 'function') applySystemSettingsToDOM();
    if (typeof updateCartCount === 'function') updateCartCount();
    if (typeof syncSidebarBadges === 'function') syncSidebarBadges();
    if (typeof realtimeChannel !== 'undefined' && realtimeChannel) {
      realtimeChannel.postMessage({ type: 'store:update', key: 'all', timestamp: Date.now(), sourcePage: typeof PAGE !== 'undefined' ? PAGE : 'admin-settings' });
    }
    return {
      ok: true,
      counts: {
        menuItems: d.menuItems.length,
        orders: d.orders.length,
        tables: d.tables.length,
        feedback: d.feedback.length,
        staff: d.staff.length,
        payments: d.payments.length,
        serviceCalls: Array.isArray(d.serviceCalls) ? d.serviceCalls.length : 0,
        shifts: Array.isArray(d.shifts) ? d.shifts.length : 0
      }
    };
  } catch (err) {
    rollback();
    throw err;
  }
}

window.exportRestaurantBackup = exportRestaurantBackup;
window.validateBackupPayload = validateBackupPayload;
window.importRestaurantBackup = importRestaurantBackup;

