// ==========================================================================
// js/manager-payment-requests.js - Thu ngân & Xác nhận thanh toán thời gian thực (S11)
// ==========================================================================

const PAYMENT_FILTER_KEY = 'menumind:paymentFilters';
let paymentFiltersRestored = false;

function loadPaymentFilters() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(PAYMENT_FILTER_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return { query: String(raw.query || ''), method: String(raw.method || 'all') };
    }
  } catch {}
  return { query: '', method: 'all' };
}

function savePaymentFilters() {
  try {
    sessionStorage.setItem(PAYMENT_FILTER_KEY, JSON.stringify({
      query: (document.querySelector('#payment-search')?.value || '').trim(),
      method: document.querySelector('#payment-method-filter')?.value || 'all'
    }));
  } catch {}
}

function paymentMethodLabel(method) {
  return ({ cash: 'Tiền mặt', card: 'Thẻ tín dụng', bank_transfer: 'Chuyển khoản' })[method] || method;
}

function paymentTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
}

function getShiftHistory() {
  const list = getStore('shifts', []);
  return Array.isArray(list) ? list : [];
}

function getCurrentShiftCutoff() {
  const shifts = getShiftHistory();
  return shifts.length && shifts[0]?.closedAt ? shifts[0].closedAt : null;
}

function computeShiftSummary(payments, cutoffIso = undefined) {
  const effectiveCutoff = cutoffIso === undefined ? getCurrentShiftCutoff() : cutoffIso;
  const cutoffMs = effectiveCutoff ? new Date(effectiveCutoff).getTime() : 0;
  const paid = payments.filter(p => {
    if (p.status !== 'paid') return false;
    if (!cutoffMs || Number.isNaN(cutoffMs)) return true;
    const paidMs = new Date(p.paid_at || p.created_at || 0).getTime();
    return Number.isFinite(paidMs) && paidMs > cutoffMs;
  });
  const pending = payments.filter(p => p.status === 'pending');
  const cashTotal = paid.filter(p => p.method === 'cash').reduce((s, p) => s + Number(p.amount || 0), 0);
  const transferTotal = paid.filter(p => p.method === 'bank_transfer').reduce((s, p) => s + Number(p.amount || 0), 0);
  const cardTotal = paid.filter(p => p.method === 'card').reduce((s, p) => s + Number(p.amount || 0), 0);
  const discountTotal = paid.reduce((s, p) => s + Number(p.discount || 0), 0);
  const grandPaid = cashTotal + transferTotal + cardTotal;
  const pendingTotal = pending.reduce((s, p) => s + Number(p.amount || 0), 0);
  return {
    cutoffIso: effectiveCutoff || null,
    paidCount: paid.length,
    pendingCount: pending.length,
    cashTotal,
    transferTotal,
    cardTotal,
    discountTotal,
    grandPaid,
    pendingTotal
  };
}
window.computeShiftSummary = computeShiftSummary;

function renderShiftReconciliation(payments) {
  const host = document.querySelector('#shift-reconciliation');
  if (!host) return;
  const s = computeShiftSummary(payments);
  const cutoffNote = s.cutoffIso
    ? `<small>Ca từ ${paymentTime(s.cutoffIso)}</small>`
    : '';
  host.innerHTML = `
    <div class="reconcile-cell">
      <span>💵 Thực thu tiền mặt</span>
      <strong>${money(s.cashTotal)}</strong>
    </div>
    <div class="reconcile-cell">
      <span>🏦 Chuyển khoản VietQR</span>
      <strong>${money(s.transferTotal)}</strong>
    </div>
    <div class="reconcile-cell">
      <span>💳 Thẻ ngân hàng</span>
      <strong>${money(s.cardTotal)}</strong>
    </div>
    <div class="reconcile-cell highlight">
      <span>✓ Tổng thực thu ca (${s.paidCount} hóa đơn)</span>
      <strong>${money(s.grandPaid)}</strong>
      ${s.discountTotal > 0 ? `<small>Đã giảm giá: ${money(s.discountTotal)}</small>` : cutoffNote}
    </div>
  `;
}

function getFilteredPayments(allPayments) {
  const query = (document.querySelector('#payment-search')?.value || '').trim();
  const methodFilter = document.querySelector('#payment-method-filter')?.value || 'all';
  return allPayments.filter(p => {
    const matchMethod = methodFilter === 'all' || p.method === methodFilter;
    const searchable = `${p.table_code || ''} ${p.reference || ''} ${paymentMethodLabel(p.method)} ${p.confirmed_by || ''}`;
    const matchQuery = typeof matchesSearchText === 'function'
      ? matchesSearchText(searchable, query)
      : (!query || searchable.toLowerCase().includes(query.toLowerCase()));
    return matchMethod && matchQuery;
  });
}

function paymentRequestTable(payments, showAction) {
  if (!payments.length) {
    return emptyState(
      showAction ? 'Chưa có bàn yêu cầu thanh toán' : 'Chưa có lịch sử thanh toán phù hợp',
      showAction
        ? 'Khi thực khách nhấn Yêu cầu thanh toán trên điện thoại (hoặc nhân viên chọn "+ Thu tiền bàn đang dùng"), bàn sẽ lập tức xuất hiện tại đây.'
        : 'Các khoản đã thu tiền và xác nhận sẽ được lưu đối soát tại đây.'
    );
  }
  return `
    <div class="responsive-table">
      <table class="payment-request-table">
        <thead>
          <tr>
            <th>Bàn</th>
            <th>Yêu cầu lúc</th>
            <th>Phương thức</th>
            <th>Số tiền</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${payments.map(payment => `
            <tr>
              <td data-label="Bàn">
                <strong class="payment-table-code">
                  <span class="pulse-dot" aria-hidden="true"></span>Bàn ${escapeHtml(payment.table_code)}
                </strong>
                <small style="display:block;">${escapeHtml(payment.reference || '')}</small>
              </td>
              <td data-label="Yêu cầu lúc">${paymentTime(payment.created_at)}</td>
              <td data-label="Phương thức">${escapeHtml(paymentMethodLabel(payment.method))}</td>
              <td data-label="Số tiền">
                <strong>${money(payment.amount)}</strong>
                ${Number(payment.discount) > 0 ? `<small class="payment-discount-tag">Giảm ${money(payment.discount)}</small>` : ''}
              </td>
              <td data-label="Trạng thái">${badge(payment.status)}</td>
              <td data-label="Thao tác">
                <div class="payment-actions">
                  <button type="button" class="button small quiet" data-view-receipt="${escapeHtml(payment.id)}" data-payment-table="${escapeHtml(payment.table_code)}">🧾 Hóa đơn</button>
                  ${showAction && payment.status === 'pending'
                    ? `<button type="button" class="button small primary" data-confirm-payment="${escapeHtml(payment.id)}" data-payment-table="${escapeHtml(payment.table_code)}">✓ Thu tiền</button>
                       <button type="button" class="button small danger" data-cancel-payment="${escapeHtml(payment.table_code)}">Hủy yêu cầu</button>`
                    : `<span class="payment-completed-time">${payment.paid_at ? `Đã thu lúc ${paymentTime(payment.paid_at)}` : '—'}${payment.confirmed_by ? ` · ${escapeHtml(payment.confirmed_by)}` : ''}</span>`
                  }
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function managerPaymentsPage() {
  if (!paymentFiltersRestored) {
    paymentFiltersRestored = true;
    const saved = loadPaymentFilters();
    const s = document.querySelector('#payment-search');
    const m = document.querySelector('#payment-method-filter');
    if (s) s.value = saved.query;
    if (m) m.value = saved.method;
  }

  const allPayments = getStore('payments', appData.payments || []);
  renderShiftReconciliation(allPayments);

  const filtered = getFilteredPayments(allPayments);

  const sorted = [...filtered].sort(
    (a, b) => Number(a.status !== 'pending') - Number(b.status !== 'pending') || new Date(b.created_at) - new Date(a.created_at)
  );
  const allPending = allPayments.filter(p => p.status === 'pending');
  const pending = sorted.filter(payment => payment.status === 'pending');
  const completed = sorted.filter(payment => payment.status === 'paid');
  const pendingTotal = allPending.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  const pendingCount = document.querySelector('#pending-count');
  const pendingTotalEl = document.querySelector('#pending-total');
  const cashCount = document.querySelector('#cash-count');
  const cardCount = document.querySelector('#card-count');
  const pendingSecTitle = document.querySelector('#pending-section-title');
  const histSecTitle = document.querySelector('#history-section-title');
  const pendingTable = document.querySelector('#pending-payments-table');
  const historyTable = document.querySelector('#history-payments-table');

  if (pendingCount) pendingCount.textContent = allPending.length;
  if (pendingTotalEl) pendingTotalEl.textContent = money(pendingTotal);
  if (cashCount) cashCount.textContent = allPending.filter(payment => payment.method === 'cash').length;
  if (cardCount) cardCount.textContent = allPending.filter(payment => payment.method !== 'cash').length;
  if (pendingSecTitle) pendingSecTitle.textContent = `Bàn yêu cầu thanh toán · ${pending.length}`;
  if (histSecTitle) histSecTitle.textContent = `Lịch sử thanh toán gần đây · ${completed.length}`;
  if (pendingTable) pendingTable.innerHTML = paymentRequestTable(pending, true);
  if (historyTable) historyTable.innerHTML = paymentRequestTable(completed, false);
}

function openCashierConfirmDialog(paymentId) {
  const payments = getStore('payments', appData.payments || []);
  const payment = payments.find(p => p.id === paymentId);
  if (!payment || !document.body) return;

  document.querySelector('#confirm-cashier-dialog')?.remove();
  const tableOrders = typeof getSessionOrders === 'function'
    ? getSessionOrders(payment.table_code).filter(o => o.status !== 'cancelled')
    : [];
  const rates = typeof getBillingRates === 'function' ? getBillingRates() : { serviceFeeRate: 5, vatRate: 0 };
  const rateFactor = (1 + rates.serviceFeeRate / 100) * (1 + rates.vatRate / 100);
  const baseSubtotal = tableOrders.length && typeof calculateSessionTotals === 'function'
    ? calculateSessionTotals(tableOrders).subtotal
    : (Number(payment.subtotal) > 0
        ? Number(payment.subtotal)
        : Math.round(Number(payment.amount || 0) / Math.max(1, rateFactor)) + Math.max(0, Number(payment.discount || 0)));

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'confirm-cashier-dialog';
  dialogEl.className = 'cashier-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'cashier-dialog-title');
  dialogEl.innerHTML = `
    <div class="dialog-head">
      <div>
        <p class="kicker">Xác nhận thu tiền tại quầy</p>
        <h2 id="cashier-dialog-title">Bàn ${escapeHtml(payment.table_code)} · ${escapeHtml(payment.reference || '')}</h2>
      </div>
      <button type="button" class="icon-button" data-close="confirm-cashier-dialog" aria-label="Đóng">×</button>
    </div>
    <form id="cashier-confirm-form" class="dialog-body">
      <div class="cashier-form-grid">
        <label>Phương thức thanh toán
          <select id="cashier-method" name="method">
            <option value="cash" ${payment.method === 'cash' ? 'selected' : ''}>Tiền mặt</option>
            <option value="bank_transfer" ${payment.method === 'bank_transfer' ? 'selected' : ''}>Chuyển khoản VietQR</option>
            <option value="card" ${payment.method === 'card' ? 'selected' : ''}>Thẻ ngân hàng</option>
          </select>
        </label>
        <label>Giảm giá / Khuyến mãi (₫)
          <input id="cashier-discount" name="discount" type="number" min="0" max="${Math.max(0, baseSubtotal)}" step="1000" value="${Math.min(Math.max(0, baseSubtotal), Math.max(0, Number(payment.discount || 0)))}">
        </label>
      </div>

      <div id="cashier-breakdown" class="cashier-summary"></div>

      <div id="cashier-cash-section" class="cashier-cash-section">
        <label for="cashier-tendered">Tiền khách đưa (₫)
          <input id="cashier-tendered" name="tendered" type="number" min="0" step="1000" placeholder="Nhập số tiền khách đưa...">
        </label>
        <div class="quick-note-chips">
          <button type="button" class="quick-note-chip" data-cash-preset="exact">Đủ tiền</button>
          <button type="button" class="quick-note-chip" data-cash-preset="200000">200k</button>
          <button type="button" class="quick-note-chip" data-cash-preset="500000">500k</button>
          <button type="button" class="quick-note-chip" data-cash-preset="1000000">1.000k</button>
        </div>
        <p id="cashier-change-box" class="cashier-change-box" aria-live="polite"></p>
      </div>

      <div class="dialog-actions">
        <button type="button" class="button quiet" data-close="confirm-cashier-dialog">Hủy</button>
        <button type="submit" class="button primary" id="btn-submit-cashier">✓ Xác nhận thu đủ &amp; Đóng phiên</button>
      </div>
    </form>
  `;

  let currentGrandTotal = Number(payment.amount || 0);

  const recalcView = () => {
    const method = dialogEl.querySelector('#cashier-method')?.value || 'cash';
    const rawDiscount = Number(dialogEl.querySelector('#cashier-discount')?.value || 0);
    const discount = Math.min(Math.max(0, baseSubtotal), Math.max(0, Number.isFinite(rawDiscount) ? rawDiscount : 0));
    const totals = typeof calculateSessionTotals === 'function'
      ? calculateSessionTotals(tableOrders.length ? tableOrders : baseSubtotal, null, discount)
      : { subtotal: baseSubtotal, discount, serviceFeeRate: 5, serviceFee: Math.round(Math.max(0, baseSubtotal - discount) * 0.05), vatRate: 0, vatAmount: 0, grandTotal: Math.max(0, baseSubtotal - discount) + Math.round(Math.max(0, baseSubtotal - discount) * 0.05) };

    currentGrandTotal = totals.grandTotal;
    const summaryEl = dialogEl.querySelector('#cashier-breakdown');
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div><span>Tạm tính món</span><strong>${money(totals.subtotal)}</strong></div>
        ${totals.discount > 0 ? `<div class="discount-row"><span>Giảm giá</span><strong>−${money(totals.discount)}</strong></div>` : ''}
        ${totals.serviceFeeRate > 0 ? `<div><span>Phí phục vụ (${totals.serviceFeeRate}%)</span><strong>${money(totals.serviceFee)}</strong></div>` : ''}
        ${totals.vatRate > 0 ? `<div><span>Thuế VAT (${totals.vatRate}%)</span><strong>${money(totals.vatAmount)}</strong></div>` : ''}
        <div class="total-row"><span>Tổng phải thu</span><strong>${money(totals.grandTotal)}</strong></div>
      `;
    }

    const cashSection = dialogEl.querySelector('#cashier-cash-section');
    if (cashSection) cashSection.hidden = method !== 'cash';

    const tenderedStr = String(dialogEl.querySelector('#cashier-tendered')?.value || '').trim();
    const tendered = Number(tenderedStr || 0);
    const changeBox = dialogEl.querySelector('#cashier-change-box');
    if (changeBox && method === 'cash') {
      if (!tenderedStr) {
        changeBox.textContent = 'Nhập số tiền khách đưa để tính nhanh tiền thối (không bắt buộc).';
        changeBox.className = 'cashier-change-box';
      } else if (tendered < 0) {
        changeBox.textContent = 'Số tiền khách đưa không được âm.';
        changeBox.className = 'cashier-change-box warn';
      } else if (tendered < currentGrandTotal) {
        changeBox.textContent = `Còn thiếu ${money(currentGrandTotal - tendered)} so với tổng cần thu.`;
        changeBox.className = 'cashier-change-box warn';
      } else {
        changeBox.textContent = `Tiền thừa trả khách: ${money(tendered - currentGrandTotal)}`;
        changeBox.className = 'cashier-change-box ok';
      }
    }
  };

  dialogEl.addEventListener('input', recalcView);
  dialogEl.addEventListener('change', recalcView);
  dialogEl.addEventListener('click', ev => {
    const preset = ev.target.closest('[data-cash-preset]');
    if (preset) {
      const inp = dialogEl.querySelector('#cashier-tendered');
      if (inp) {
        inp.value = preset.dataset.cashPreset === 'exact' ? currentGrandTotal : Number(preset.dataset.cashPreset);
        recalcView();
      }
    }
  });

  dialogEl.addEventListener('submit', async ev => {
    ev.preventDefault();
    const method = dialogEl.querySelector('#cashier-method')?.value || payment.method;
    const rawDiscount = Number(dialogEl.querySelector('#cashier-discount')?.value || 0);
    if (!Number.isFinite(rawDiscount) || rawDiscount < 0 || rawDiscount > baseSubtotal) {
      toast(`Số tiền giảm giá phải từ 0 đến ${money(baseSubtotal)}`, 'error');
      return;
    }
    const discount = Math.round(rawDiscount);
    const tenderedStr = String(dialogEl.querySelector('#cashier-tendered')?.value || '').trim();
    const rawTendered = Number(tenderedStr || 0);
    if (method === 'cash' && tenderedStr !== '') {
      if (!Number.isFinite(rawTendered) || rawTendered < 0) {
        toast('Số tiền khách đưa không hợp lệ', 'error');
        return;
      }
      if (rawTendered < currentGrandTotal) {
        toast('Số tiền khách đưa nhỏ hơn tổng cần thu', 'error');
        return;
      }
    }
    const btn = dialogEl.querySelector('#btn-submit-cashier');
    const run = async () => {
      try {
        await confirmPaymentRemote(paymentId, {
          method,
          discount,
          cashTendered: method === 'cash' && rawTendered > 0 ? rawTendered : 0,
          cashChange: method === 'cash' && rawTendered >= currentGrandTotal ? rawTendered - currentGrandTotal : 0
        });
        closeDialogSafe(dialogEl);
        managerPaymentsPage();
        if (typeof announceSR === 'function') announceSR(`Đã thu tiền Bàn ${payment.table_code}`);
        toast(`Đã xác nhận thu ${money(currentGrandTotal)} cho Bàn ${payment.table_code} → Chuyển sang Đang dọn`);
      } catch (err) {
        toast(`Không thể xác nhận: ${err.message}`, 'error');
      }
    };
    if (typeof withBusyAction === 'function' && btn) await withBusyAction(btn, run, { busyLabel: 'Đang xác nhận...' });
    else await run();
  });

  document.body.append(dialogEl);
  openDialogSafe(dialogEl);
  recalcView();
}

function openManualCheckoutDialog() {
  if (!document.body) return;
  document.querySelector('#manual-payment-dialog')?.remove();

  const tables = getStore('tables', appData.tables || []);
  const payments = getStore('payments', appData.payments || []);
  const eligible = tables.map(t => {
    const hasPending = payments.some(p => p.table_code === t.id && p.status === 'pending');
    if (hasPending) return null;
    const orders = typeof getSessionOrders === 'function'
      ? getSessionOrders(t.id).filter(o => o.status !== 'cancelled')
      : [];
    const totals = typeof calculateSessionTotals === 'function'
      ? calculateSessionTotals(orders)
      : { subtotal: orders.reduce((s, o) => s + calculateOrderTotal(o), 0), grandTotal: orders.reduce((s, o) => s + calculateOrderTotal(o), 0) };
    if (!orders.length || totals.grandTotal <= 0) return null;
    return { id: t.id, zone: t.zone, orders, ordersCount: orders.length, subtotal: totals.subtotal, total: totals.grandTotal };
  }).filter(Boolean);

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'manual-payment-dialog';
  dialogEl.className = 'cashier-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'manual-pay-title');
  dialogEl.innerHTML = `
    <div class="dialog-head">
      <h2 id="manual-pay-title">Thu tiền bàn đang dùng (Tại quầy)</h2>
      <button type="button" class="icon-button" data-close="manual-payment-dialog" aria-label="Đóng">×</button>
    </div>
    ${eligible.length === 0
      ? `<div class="dialog-body">
           <p>Hiện không có bàn đang dùng nào có đơn chưa thanh toán (các bàn có đơn đều đã gửi yêu cầu thanh toán hoặc đã chốt).</p>
           <div class="dialog-actions"><button type="button" class="button primary" data-close="manual-payment-dialog">Đóng</button></div>
         </div>`
      : `<form id="manual-checkout-form" class="dialog-body">
           <label>Chọn bàn cần thanh toán
             <select id="manual-pay-table" name="table" required>
               ${eligible.map(t => `<option value="${escapeHtml(t.id)}">Bàn ${escapeHtml(t.id)} (${escapeHtml(t.zone)}) · ${t.ordersCount} đơn · ${money(t.total)}</option>`).join('')}
             </select>
           </label>
           <div class="cashier-form-grid">
             <label>Phương thức
               <select id="manual-pay-method" name="method">
                 <option value="cash">Tiền mặt</option>
                 <option value="bank_transfer">Chuyển khoản VietQR</option>
                 <option value="card">Thẻ ngân hàng</option>
               </select>
             </label>
             <label>Giảm giá (₫)
               <input id="manual-pay-discount" name="discount" type="number" min="0" step="1000" value="0">
             </label>
           </div>
           <div id="manual-pay-preview" class="cashier-summary"></div>
           <label class="checkbox-inline">
             <input id="manual-pay-confirm-now" type="checkbox" checked>
             <span>Xác nhận đã thu đủ tiền &amp; đóng phiên QR ngay lập tức</span>
           </label>
           <div class="dialog-actions">
             <button type="button" class="button quiet" data-close="manual-payment-dialog">Hủy</button>
             <button type="submit" class="button primary" id="btn-submit-manual-pay">Thực hiện thu tiền</button>
           </div>
         </form>`
    }
  `;

  const updateManualPreview = () => {
    const tableCode = dialogEl.querySelector('#manual-pay-table')?.value;
    const entry = eligible.find(x => x.id === tableCode);
    const previewEl = dialogEl.querySelector('#manual-pay-preview');
    const discInp = dialogEl.querySelector('#manual-pay-discount');
    if (!entry || !previewEl) return;
    if (discInp) discInp.max = String(Math.max(0, entry.subtotal));
    const rawDisc = Number(discInp?.value || 0);
    const disc = Math.min(Math.max(0, entry.subtotal), Math.max(0, Number.isFinite(rawDisc) ? rawDisc : 0));
    const totals = typeof calculateSessionTotals === 'function'
      ? calculateSessionTotals(entry.orders, null, disc)
      : { subtotal: entry.subtotal, discount: disc, serviceFeeRate: 5, serviceFee: 0, vatRate: 0, vatAmount: 0, grandTotal: Math.max(0, entry.total - disc) };
    previewEl.innerHTML = `
      <div><span>Tạm tính (${entry.ordersCount} đơn)</span><strong>${money(totals.subtotal)}</strong></div>
      ${totals.discount > 0 ? `<div class="discount-row"><span>Giảm giá</span><strong>−${money(totals.discount)}</strong></div>` : ''}
      ${totals.serviceFeeRate > 0 ? `<div><span>Phí phục vụ (${totals.serviceFeeRate}%)</span><strong>${money(totals.serviceFee)}</strong></div>` : ''}
      ${totals.vatRate > 0 ? `<div><span>Thuế VAT (${totals.vatRate}%)</span><strong>${money(totals.vatAmount)}</strong></div>` : ''}
      <div class="total-row"><span>Tổng thực thu</span><strong>${money(totals.grandTotal)}</strong></div>
    `;
  };

  dialogEl.addEventListener('input', updateManualPreview);
  dialogEl.addEventListener('change', updateManualPreview);

  dialogEl.addEventListener('submit', async ev => {
    ev.preventDefault();
    const tableCode = dialogEl.querySelector('#manual-pay-table')?.value;
    const entry = eligible.find(x => x.id === tableCode);
    const method = dialogEl.querySelector('#manual-pay-method')?.value || 'cash';
    const rawDiscount = Number(dialogEl.querySelector('#manual-pay-discount')?.value || 0);
    if (!Number.isFinite(rawDiscount) || rawDiscount < 0 || (entry && rawDiscount > entry.subtotal)) {
      toast(`Số tiền giảm giá không hợp lệ (tối đa ${money(entry?.subtotal || 0)})`, 'error');
      return;
    }
    const discount = Math.round(rawDiscount);
    const confirmNow = Boolean(dialogEl.querySelector('#manual-pay-confirm-now')?.checked);
    const btn = dialogEl.querySelector('#btn-submit-manual-pay');

    const run = async () => {
      try {
        if (typeof createManualTablePayment !== 'function') {
          throw new Error('Không tìm thấy hàm tạo thanh toán tại quầy');
        }
        await createManualTablePayment(tableCode, method, { discount, confirmNow });
        closeDialogSafe(dialogEl);
        managerPaymentsPage();
        toast(confirmNow
          ? `Đã thu tiền & đóng phiên Bàn ${tableCode}`
          : `Đã tạo yêu cầu thanh toán chờ thu cho Bàn ${tableCode}`);
      } catch (err) {
        toast(err.message || 'Không thể khởi tạo thanh toán', 'error');
      }
    };
    if (typeof withBusyAction === 'function' && btn) await withBusyAction(btn, run, { busyLabel: 'Đang xử lý...' });
    else await run();
  });

  document.body.append(dialogEl);
  openDialogSafe(dialogEl);
  updateManualPreview();
}

function openZReportDialog() {
  if (!document.body) return;
  document.querySelector('#z-report-dialog')?.remove();

  const payments = getStore('payments', appData.payments || []);
  const tables = getStore('tables', appData.tables || []);
  const shifts = getShiftHistory();
  const summary = computeShiftSummary(payments);
  const occupiedCount = tables.filter(t => t.status === 'occupied').length;
  const staffName = getAuthSession()?.staff?.name || 'Thu ngân';

  const recentShiftsHtml = shifts.length
    ? `<details style="margin-top:8px;">
         <summary style="cursor:pointer;font-size:.8rem;font-weight:700;">Lịch sử chốt ca gần đây (${shifts.length})</summary>
         <ul style="list-style:none;padding:6px 0 0;margin:0;display:grid;gap:6px;font-size:.78rem;">
           ${shifts.slice(0, 5).map(sh => `
             <li style="display:flex;justify-content:space-between;gap:8px;padding:6px 8px;border:1px solid var(--line);border-radius:7px;">
               <span><strong>${paymentTime(sh.closedAt)}</strong> · ${escapeHtml(sh.closedBy || 'Thu ngân')} (${sh.paidCount} HĐ)</span>
               <strong>${money(sh.grandPaid)}${sh.variance ? ` (${sh.variance > 0 ? '+' : '−'}${money(Math.abs(sh.variance))})` : ' ✓'}</strong>
             </li>
           `).join('')}
         </ul>
       </details>`
    : '';

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'z-report-dialog';
  dialogEl.className = 'cashier-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'z-report-title');
  dialogEl.innerHTML = `
    <div class="dialog-head">
      <div>
        <p class="kicker">Đối soát cuối ca${summary.cutoffIso ? ` · Từ ${paymentTime(summary.cutoffIso)}` : ''}</p>
        <h2 id="z-report-title">Biên bản Chốt ca (Z-Report)</h2>
      </div>
      <button type="button" class="icon-button" data-close="z-report-dialog" aria-label="Đóng">×</button>
    </div>
    <div class="dialog-body">
      <p class="fine-print" style="text-align:left;margin:0;">Nhân sự chốt ca: <strong>${escapeHtml(staffName)}</strong> · Thời điểm: ${new Date().toLocaleString('vi-VN')}</p>
      <div class="z-report-grid">
        <div><span>Hóa đơn đã thu trong ca</span><strong>${summary.paidCount}</strong></div>
        <div><span>Bàn đang dùng / Chờ thu</span><strong>${occupiedCount} bàn · ${summary.pendingCount} chờ</strong></div>
        <div><span>💵 Tiền mặt theo sổ</span><strong>${money(summary.cashTotal)}</strong></div>
        <div><span>🏦 Chuyển khoản</span><strong>${money(summary.transferTotal)}</strong></div>
        <div><span>💳 Thẻ ngân hàng</span><strong>${money(summary.cardTotal)}</strong></div>
        <div><span>Tổng thực thu ca</span><strong>${money(summary.grandPaid)}</strong></div>
      </div>
      <div class="cashier-cash-section">
        <label for="z-drawer-cash">Tiền mặt thực đếm trong két (₫)
          <input id="z-drawer-cash" type="number" min="0" step="1000" value="${summary.cashTotal}">
        </label>
        <p id="z-variance-note" class="cashier-change-box ok" aria-live="polite">Khớp quỹ tiền mặt ✓ (Chênh lệch 0 ₫)</p>
      </div>
      ${recentShiftsHtml}
      <div class="dialog-actions">
        <button type="button" class="button quiet" id="btn-export-zreport">⬇ Xuất CSV</button>
        <button type="button" class="button quiet" data-print-zreport>🖨️ In biên bản</button>
        <button type="button" class="button primary" id="btn-close-shift">✓ Chốt &amp; Lưu ca</button>
      </div>
    </div>
  `;

  const readCountedCash = () => {
    const raw = Number(dialogEl.querySelector('#z-drawer-cash')?.value || 0);
    return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
  };

  const updateVariance = () => {
    const counted = readCountedCash();
    const diff = counted - summary.cashTotal;
    const note = dialogEl.querySelector('#z-variance-note');
    if (!note) return;
    if (diff === 0) {
      note.textContent = 'Khớp quỹ tiền mặt ✓ (Chênh lệch 0 ₫)';
      note.className = 'cashier-change-box ok';
    } else if (diff > 0) {
      note.textContent = `Dư két +${money(diff)} so với sổ sách`;
      note.className = 'cashier-change-box';
    } else {
      note.textContent = `Thiếu két −${money(Math.abs(diff))} so với sổ sách — cần kiểm tra lại hóa đơn`;
      note.className = 'cashier-change-box warn';
    }
  };

  dialogEl.addEventListener('input', updateVariance);
  dialogEl.addEventListener('click', async ev => {
    if (ev.target.closest('#btn-export-zreport')) {
      const counted = readCountedCash();
      const diff = counted - summary.cashTotal;
      if (typeof downloadCsvFile === 'function') {
        downloadCsvFile(
          `menumind-z-report-${new Date().toISOString().slice(0, 10)}.csv`,
          ['Hạng mục', 'Giá trị'],
          [
            ['Nhân sự chốt ca', staffName],
            ['Thời điểm chốt', new Date().toLocaleString('vi-VN')],
            ['Mốc bắt đầu ca', summary.cutoffIso ? paymentTime(summary.cutoffIso) : 'Đầu ngày'],
            ['Số hóa đơn đã thu', summary.paidCount],
            ['Tiền mặt theo sổ (VND)', summary.cashTotal],
            ['Tiền mặt thực đếm (VND)', counted],
            ['Chênh lệch két (VND)', diff],
            ['Chuyển khoản (VND)', summary.transferTotal],
            ['Thẻ ngân hàng (VND)', summary.cardTotal],
            ['Tổng giảm giá (VND)', summary.discountTotal],
            ['Tổng thực thu ca (VND)', summary.grandPaid],
            ['Tổng đang chờ thu (VND)', summary.pendingTotal]
          ]
        );
        toast('Đã xuất biên bản Z-Report CSV');
      }
      return;
    }

    if (ev.target.closest('#btn-close-shift')) {
      const counted = readCountedCash();
      const diff = counted - summary.cashTotal;
      const warnOpen = (occupiedCount > 0 || summary.pendingCount > 0)
        ? ` Hiện vẫn còn ${occupiedCount} bàn đang dùng và ${summary.pendingCount} phiếu chờ thu sẽ được chuyển tiếp sang ca sau.`
        : '';
      const ok = typeof confirmAction === 'function'
        ? await confirmAction({
            title: 'Xác nhận Chốt & Bàn giao ca',
            message: `Lưu biên bản ca hiện tại (${summary.paidCount} hóa đơn · Thực thu ${money(summary.grandPaid)} · Chênh lệch két ${diff >= 0 ? '+' : '−'}${money(Math.abs(diff))}) và đặt mốc tính tiền về 0 ₫ cho ca tiếp theo?${warnOpen}`,
            confirmLabel: '✓ Chốt & Lưu ca',
            tone: diff < 0 ? 'danger' : 'primary'
          })
        : true;
      if (!ok) return;

      const shiftRecord = {
        id: typeof uid === 'function' ? uid('SH') : `SH-${Date.now()}`,
        closedAt: new Date().toISOString(),
        closedBy: staffName,
        paidCount: summary.paidCount,
        cashTotal: summary.cashTotal,
        countedCash: counted,
        variance: diff,
        transferTotal: summary.transferTotal,
        cardTotal: summary.cardTotal,
        discountTotal: summary.discountTotal,
        grandPaid: summary.grandPaid
      };
      const nextShifts = [shiftRecord, ...getShiftHistory()].slice(0, 50);
      setStore('shifts', nextShifts);
      closeDialogSafe(dialogEl);
      managerPaymentsPage();
      toast(`Đã chốt & lưu biên bản ca (${money(summary.grandPaid)}). Ca mới bắt đầu từ 0 ₫!`);
    }
  });

  document.body.append(dialogEl);
  openDialogSafe(dialogEl);
  updateVariance();
}

const debouncedPaymentSearch = typeof debounce === 'function'
  ? debounce(() => {
      savePaymentFilters();
      managerPaymentsPage();
    }, 180)
  : () => managerPaymentsPage();

document.addEventListener('input', e => {
  if (e.target.id === 'payment-search') {
    debouncedPaymentSearch();
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'payment-method-filter') {
    savePaymentFilters();
    managerPaymentsPage();
  }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.id === 'btn-manual-checkout') {
    openManualCheckoutDialog();
    return;
  }

  if (b.id === 'btn-z-report') {
    openZReportDialog();
    return;
  }

  if (b.id === 'btn-export-payments-csv') {
    const allPayments = getStore('payments', appData.payments || []);
    const filtered = getFilteredPayments(allPayments);
    if (typeof downloadCsvFile === 'function') {
      downloadCsvFile(
        `menumind-thanh-toan-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Mã hóa đơn', 'Bàn', 'Phương thức', 'Tạm tính', 'Giảm giá', 'Tổng thu (VND)', 'Trạng thái', 'Tạo lúc', 'Thu lúc', 'Thu ngân'],
        filtered.map(p => [
          p.reference || p.id,
          p.table_code,
          paymentMethodLabel(p.method),
          Number(p.subtotal || p.amount || 0),
          Number(p.discount || 0),
          Number(p.amount || 0),
          statusLabel(p.status),
          paymentTime(p.created_at),
          p.paid_at ? paymentTime(p.paid_at) : '',
          p.confirmed_by || ''
        ])
      );
      toast(`Đã xuất ${filtered.length}/${allPayments.length} giao dịch thanh toán ra CSV`);
    }
    return;
  }

  if (b.dataset.viewReceipt) {
    const table = b.dataset.paymentTable || 'A01';
    if (typeof showReceiptDialog === 'function') {
      showReceiptDialog(table, b.dataset.viewReceipt);
    }
    return;
  }

  if (b.dataset.cancelPayment) {
    const table = b.dataset.cancelPayment;
    const confirmed = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Hủy yêu cầu thanh toán Bàn ${table}`,
          message: `Hủy yêu cầu thanh toán sẽ mở khóa lại thực đơn để khách tại Bàn ${table} tiếp tục gọi thêm món. Tiếp tục?`,
          confirmLabel: 'Hủy yêu cầu & Mở khóa',
          tone: 'danger'
        })
      : true;
    if (!confirmed) return;

    const run = async () => {
      if (typeof cancelPendingPayment === 'function') {
        await cancelPendingPayment(table);
      }
      managerPaymentsPage();
      toast(`Đã hủy yêu cầu thanh toán và mở khóa gọi món cho Bàn ${table}`, 'info');
    };
    if (typeof withBusyAction === 'function') await withBusyAction(b, run);
    else await run();
    return;
  }

  if (b.dataset.confirmPayment) {
    openCashierConfirmDialog(b.dataset.confirmPayment);
    return;
  }

  if (b.dataset.action === 'refresh-payments') {
    b.disabled = true;
    b.textContent = 'Đang đồng bộ…';
    setTimeout(() => {
      refreshAppDataFromStorage();
      managerPaymentsPage();
      b.disabled = false;
      b.textContent = '↻ Làm mới';
      toast('Đã đồng bộ dữ liệu thanh toán mới nhất');
    }, 250);
  }
});

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (typeof isTypingTarget === 'function' && isTypingTarget(e.target)) return;
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'm' || e.key === 'M') {
    e.preventDefault();
    openManualCheckoutDialog();
  } else if (e.key === 'z' || e.key === 'Z') {
    e.preventDefault();
    openZReportDialog();
  }
});

if (typeof registerPageShortcuts === 'function') {
  registerPageShortcuts([
    { keys: '/', desc: 'Tìm theo mã bàn hoặc mã hóa đơn' },
    { keys: 'M', desc: 'Thu tiền bàn đang dùng tại quầy' },
    { keys: 'Z', desc: 'Mở biên bản Chốt ca (Z-Report)' }
  ]);
}

bootPage(managerPaymentsPage);

