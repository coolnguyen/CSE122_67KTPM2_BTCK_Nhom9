// ==========================================================================
// js/diner-table-order.js - Giỏ món tại bàn & Gửi đơn thời gian thực vào Bếp
// ==========================================================================

let generalOrderNote = '';
let isOrderConfirmed = false;

function computeCartBreakdown(table) {
  const cart = typeof getTableCart === 'function' ? getTableCart(table) : [];
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const details = cart
    .map((c, index) => ({
      ...c,
      qty: Math.min(10, Math.max(1, Number.parseInt(c.qty, 10) || 1)),
      index,
      item: menuItems.find(i => i.id === c.menuId)
    }))
    .filter(x => x.item);

  const subtotal = details.reduce((s, x) => s + x.item.price * x.qty, 0);
  const serviceFee = Math.round(subtotal * 0.05);
  const grandTotal = subtotal + serviceFee;
  const totalQty = details.reduce((s, x) => s + x.qty, 0);
  const maxPrepTime = details.length ? Math.max(...details.map(x => Number(x.item.time) || 12)) : 12;

  return { cart, details, subtotal, serviceFee, grandTotal, totalQty, maxPrepTime };
}

function updateBillSummaryInPlace(table) {
  const { details, subtotal, serviceFee, grandTotal, totalQty, maxPrepTime } = computeCartBreakdown(table);
  const payment = getTablePayment(table);
  const locked = paymentLocksOrdering(payment, table);

  details.forEach(x => {
    const lineStrong = document.querySelector(`[data-cart-line-total="${x.index}"]`);
    if (lineStrong) lineStrong.textContent = money(x.item.price * x.qty);
  });

  const kickerEl = document.querySelector('#bill-kicker-eta');
  const titleEl = document.querySelector('#bill-summary-heading');
  const subEl = document.querySelector('#bill-subtotal');
  const feeEl = document.querySelector('#bill-service-fee');
  const grandEl = document.querySelector('#bill-grand-total');
  const submitBtn = document.querySelector('#submit-order');
  const confirmCb = document.querySelector('#confirm-order');

  if (kickerEl) kickerEl.textContent = `Tóm tắt đơn · Thời gian dự kiến ~${maxPrepTime} phút`;
  if (titleEl) titleEl.textContent = `${totalQty} món · Bàn ${table}`;
  if (subEl) subEl.textContent = money(subtotal);
  if (feeEl) feeEl.textContent = money(serviceFee);
  if (grandEl) grandEl.textContent = money(grandTotal);
  if (submitBtn && confirmCb) {
    submitBtn.disabled = !confirmCb.checked || locked || !details.length;
  }
}

function cartPage() {
  const table = typeof getActiveTable === 'function' ? getActiveTable() : (sessionStorage.getItem('menumind:table') || 'A01');
  const { details, subtotal, serviceFee, grandTotal, totalQty, maxPrepTime } = computeCartBreakdown(table);

  const payment = getTablePayment(table);
  const locked = paymentLocksOrdering(payment, table);
  const lockMessage = orderingLockMessage(payment, table);

  const kicker = document.querySelector('#cart-kicker');
  const subtitle = document.querySelector('#cart-subtitle');
  const headActions = document.querySelector('#cart-head-actions');
  const wrapper = document.querySelector('#cart-content-wrapper');

  if (kicker) kicker.textContent = `Bàn ${table}`;
  if (subtitle) {
    subtitle.textContent = locked
      ? lockMessage
      : 'Bạn có thể điều chỉnh số lượng, thêm ghi chú riêng cho bếp hoặc bỏ món trước khi gửi.';
  }
  if (headActions) {
    headActions.innerHTML = locked
      ? `<a class="button quiet" href="diner-order-status.html">Theo dõi đơn &amp; Thanh toán</a>`
      : `
        ${details.length ? `<button type="button" class="button quiet danger-text" id="btn-clear-cart">Xóa giỏ món</button>` : ''}
        <a class="button quiet" href="diner-menu.html">+ Thêm món</a>
      `;
  }

  if (!wrapper) return;

  if (!details.length) {
    isOrderConfirmed = false;
    wrapper.innerHTML = emptyState(
      'Giỏ món đang trống',
      locked ? lockMessage : `Bàn ${table} chưa có món nào trong giỏ chờ gửi. Hãy khám phá thực đơn để chọn món.`,
      locked
        ? `<a class="button primary" href="diner-order-status.html">Xem tiến độ đơn Bàn ${escapeHtml(table)}</a>`
        : `<a class="button primary" href="diner-menu.html">Xem thực đơn</a>`
    );
    return;
  }

  wrapper.innerHTML = `
    <div class="checkout-layout">
      <section class="cart-list" aria-label="Các món đã chọn tại Bàn ${escapeHtml(table)}">
        ${details.map(x => `
          <article class="cart-row">
            <div class="mini-food tone-${escapeHtml(String(x.item.id).slice(-1))}" data-dish-id="${escapeHtml(x.item.id)}">
              ${dishPicture(x.item, 'mini-food-photo')}
            </div>
            <div>
              <h2>${escapeHtml(x.item.name)}</h2>
              <p>${x.note ? `Ghi chú món: ${escapeHtml(x.note)}` : `Chuẩn bị ~${x.item.time} phút · ${money(x.item.price)}/phần`}</p>
              <button type="button" class="link-button danger-text" data-remove-cart="${x.index}" ${locked ? 'disabled' : ''}>Bỏ món</button>
            </div>
            <label>Số lượng
              <input type="number" min="1" max="10" value="${x.qty}" data-cart-qty="${x.index}" ${locked ? 'disabled' : ''}>
            </label>
            <strong data-cart-line-total="${x.index}">${money(x.item.price * x.qty)}</strong>
          </article>
        `).join('')}
      </section>

      <aside class="bill-panel">
        <p class="kicker" id="bill-kicker-eta">Tóm tắt đơn · Thời gian dự kiến ~${maxPrepTime} phút</p>
        <h2 id="bill-summary-heading">${totalQty} món · Bàn ${escapeHtml(table)}</h2>
        <dl>
          <div><dt>Tạm tính</dt><dd id="bill-subtotal">${money(subtotal)}</dd></div>
          <div><dt>Phí phục vụ (5%)</dt><dd id="bill-service-fee">${money(serviceFee)}</dd></div>
          <div class="total"><dt>Tổng cộng</dt><dd id="bill-grand-total">${money(grandTotal)}</dd></div>
        </dl>
        <label style="margin-block: 12px;">
          Ghi chú chung cho cả đơn (tùy chọn)
          <input id="order-general-note" type="text" maxlength="140" placeholder="Ví dụ: Mang nước ra trước, ít cay..." value="${escapeHtml(generalOrderNote)}" ${locked ? 'disabled' : ''}>
        </label>
        ${locked ? `<div class="order-lock-notice" role="alert"><strong>Không thể gửi thêm món</strong><span>${escapeHtml(lockMessage)}</span></div>` : ''}
        <label class="check">
          <input id="confirm-order" type="checkbox" ${isOrderConfirmed && !locked ? 'checked' : ''} ${locked ? 'disabled' : ''}>Tôi đã kiểm tra món, số lượng và các ghi chú
        </label>
        <button id="submit-order" type="button" class="button primary full" ${(!isOrderConfirmed || locked) ? 'disabled' : ''}>
          ${locked ? (payment?.status === 'paid' ? 'Phiên đã thanh toán' : 'Đã yêu cầu thanh toán') : 'Gửi đơn đến bếp'}
        </button>
        <p class="fine-print">
          ${locked
            ? 'Vui lòng nhờ nhân viên cấp phiên QR mới nếu muốn mở lượt dùng bàn mới.'
            : 'Đơn hàng sẽ hiển thị ngay lập tức trên màn hình điều phối Bếp theo thời gian thực.'}
        </p>
      </aside>
    </div>
  `;
}

async function submitOrder() {
  const table = typeof getActiveTable === 'function' ? getActiveTable() : (sessionStorage.getItem('menumind:table') || 'A01');
  const cart = typeof getTableCart === 'function' ? getTableCart(table) : [];
  if (!cart.length) return;

  const button = document.querySelector('#submit-order');
  if (button) {
    button.disabled = true;
    button.textContent = 'Đang đồng bộ...';
  }

  try {
    await ensureQrOrderingOpen();
    if (button) button.textContent = 'Đang gửi đơn đến bếp...';

    const menuItems = getStore('menuItems', appData.menuItems || []);
    const orders = getStore('orders', appData.orders || []);
    const tables = getStore('tables', appData.tables || []);
    const sessions = typeof getLocalSessions === 'function' ? getLocalSessions() : {};
    const activeSession = sessions[table] || (typeof ensureTableSession === 'function' ? ensureTableSession(table, false) : null);

    const items = cart.map(x => {
      const menuItem = menuItems.find(i => i.id === x.menuId);
      const qty = Math.min(10, Math.max(1, Number.parseInt(x.qty, 10) || 1));
      if (menuItem) {
        menuItem.orders = (Number(menuItem.orders) || 0) + qty;
      }
      return {
        menuId: x.menuId,
        qty,
        note: String(x.note || '').trim(),
        unitPrice: menuItem?.price || 0,
        done: false
      };
    });

    const subtotal = items.reduce((sum, x) => sum + (x.unitPrice || 0) * x.qty, 0);
    const serviceFee = Math.round(subtotal * 0.05);
    const total = subtotal + serviceFee;

    const noteInput = document.querySelector('#order-general-note');
    const customNote = String(noteInput?.value || generalOrderNote || '').trim();

    const order = {
      id: `MM-${Date.now().toString().slice(-6)}`,
      table,
      diningSessionId: activeSession?.id || null,
      createdAt: new Date().toISOString(),
      status: 'new',
      priority: false,
      wait: 0,
      items,
      subtotal,
      serviceFee,
      total,
      note: customNote || 'Đơn gửi trực tiếp từ QR tại bàn'
    };

    if (typeof createOrderRemote === 'function') {
      await createOrderRemote(order);
    }

    setStore('menuItems', menuItems);

    const tableObj = tables.find(t => t.id === table);
    if (tableObj && tableObj.status !== 'occupied') {
      tableObj.status = 'occupied';
      setStore('tables', tables);
    }

    orders.unshift(order);
    setStore('orders', orders);
    setStore('lastOrder', order, true);

    if (typeof setTableCart === 'function') {
      setTableCart([], table);
    }
    generalOrderNote = '';
    isOrderConfirmed = false;

    toast(`Đã gửi đơn ${order.id} (Bàn ${table}) tới Bếp!`);
    setTimeout(() => {
      location.href = 'diner-order-status.html';
    }, 450);
  } catch (error) {
    console.warn(error);
    if (error.code === 'ORDER_LOCKED' || paymentLocksOrdering(undefined, table)) {
      if (button) {
        button.disabled = true;
        button.textContent = getTablePayment(table)?.status === 'paid' ? 'Phiên đã thanh toán' : 'Không thể gửi đơn';
      }
    } else if (button) {
      button.disabled = false;
      button.textContent = 'Gửi đơn đến bếp';
    }
    toast(error.message || 'Không thể gửi đơn. Vui lòng thử lại.', 'error');
  }
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.id === 'btn-clear-cart') {
    const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
    const ok = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Xóa giỏ món Bàn ${table}`,
          message: 'Bạn có chắc muốn xóa toàn bộ các món đang chờ gửi trong giỏ của bàn này không?',
          confirmLabel: 'Xóa giỏ món',
          tone: 'danger'
        })
      : true;
    if (!ok) return;
    if (typeof setTableCart === 'function') setTableCart([], table);
    isOrderConfirmed = false;
    cartPage();
    toast(`Đã làm trống giỏ món Bàn ${table}`, 'info');
    return;
  }

  if (b.dataset.removeCart !== undefined) {
    const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
    const cart = typeof getTableCart === 'function' ? getTableCart(table) : [];
    cart.splice(+b.dataset.removeCart, 1);
    if (typeof setTableCart === 'function') setTableCart(cart, table);
    cartPage();
    return;
  }

  if (b.id === 'submit-order') {
    submitOrder();
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'order-general-note') {
    generalOrderNote = e.target.value;
    return;
  }
  if (e.target.dataset.cartQty !== undefined) {
    const raw = String(e.target.value).trim();
    if (raw === '') return;
    const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
    const cart = typeof getTableCart === 'function' ? getTableCart(table) : [];
    const idx = +e.target.dataset.cartQty;
    if (cart[idx]) {
      const clamped = Math.min(10, Math.max(1, Number.parseInt(raw, 10) || 1));
      if (+raw > 10 || +raw < 1) e.target.value = String(clamped);
      cart[idx].qty = clamped;
      if (typeof setTableCart === 'function') setTableCart(cart, table);
      // Cập nhật giá tại chỗ không phá hủy DOM để giữ nguyên focus trên ô input và checkbox xác nhận
      updateBillSummaryInPlace(table);
    }
  }
});

document.addEventListener('change', e => {
  if (e.target.dataset.cartQty !== undefined) {
    const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
    const cart = typeof getTableCart === 'function' ? getTableCart(table) : [];
    const idx = +e.target.dataset.cartQty;
    const clamped = Math.min(10, Math.max(1, Number.parseInt(e.target.value, 10) || 1));
    e.target.value = String(clamped);
    if (cart[idx]) {
      cart[idx].qty = clamped;
      if (typeof setTableCart === 'function') setTableCart(cart, table);
      updateBillSummaryInPlace(table);
    }
  }
  if (e.target.id === 'confirm-order') {
    isOrderConfirmed = Boolean(e.target.checked);
    const submitBtn = document.querySelector('#submit-order');
    if (submitBtn) {
      submitBtn.disabled = !isOrderConfirmed || paymentLocksOrdering();
    }
  }
});

bootPage(cartPage);
