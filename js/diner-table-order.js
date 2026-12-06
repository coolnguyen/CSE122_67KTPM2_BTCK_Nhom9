// ==========================================================================
// js/diner-table-order.js - Giỏ món tại bàn & Gửi đơn thời gian thực vào Bếp
// ==========================================================================

let generalOrderNote = '';
let isOrderConfirmed = true;
let isOrderSubmitting = false;
let staleCartDismissed = false;

function getCartNoteDraft(table) {
  if (typeof draftStore === 'undefined') return generalOrderNote;
  return draftStore.get(`cart-note:${table}`, generalOrderNote);
}

function setCartNoteDraft(table, value) {
  generalOrderNote = String(value || '');
  if (typeof draftStore !== 'undefined') {
    draftStore.set(`cart-note:${table}`, generalOrderNote);
  }
}

const ORDER_QUICK_NOTES = ['Mang nước ra trước', 'Lên món cùng lúc', 'Thêm chén đũa', 'Ít cay cho trẻ em'];

function computeCartBreakdown(table) {
  const reconciled = typeof reconcileTableCart === 'function'
    ? reconcileTableCart(table)
    : null;
  const cart = reconciled ? reconciled.cart : (typeof getTableCart === 'function' ? getTableCart(table) : []);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const rows = (reconciled && Array.isArray(reconciled.rows))
    ? reconciled.rows
    : cart.map((c, index) => {
        const item = menuItems.find(i => i.id === c.menuId) || null;
        return {
          ...c,
          index,
          qty: Math.min(10, Math.max(1, Number.parseInt(c.qty, 10) || 1)),
          item,
          displayName: item?.name || c.nameSnapshot || c.menuId,
          unavailable: !item || !item.available,
          priceChanged: false,
          addedPrice: Number(c.addedPrice || item?.price || 0),
          currentPrice: Number(item?.price || 0)
        };
      });

  const validDetails = rows.filter(x => !x.unavailable && x.item);
  const unavailableItems = rows.filter(x => x.unavailable);
  const priceChangedItems = rows.filter(x => x.priceChanged && !x.unavailable);
  const subtotal = validDetails.reduce((s, x) => s + x.currentPrice * x.qty, 0);
  const billing = typeof calculateSessionTotals === 'function'
    ? calculateSessionTotals(subtotal)
    : { serviceFeeRate: 5, serviceFee: Math.round(subtotal * 0.05), vatRate: 0, vatAmount: 0, grandTotal: subtotal + Math.round(subtotal * 0.05) };
  const totalQty = validDetails.reduce((s, x) => s + x.qty, 0);
  const maxPrepTime = validDetails.length ? Math.max(...validDetails.map(x => Number(x.item.time) || 12)) : 12;

  return {
    cart,
    rows,
    details: validDetails,
    unavailableItems,
    priceChangedItems,
    isStaleCart: Boolean(reconciled?.isStaleCart ?? reconciled?.isStale) && !staleCartDismissed,
    subtotal,
    serviceFeeRate: billing.serviceFeeRate,
    serviceFee: billing.serviceFee,
    vatRate: billing.vatRate,
    vatAmount: billing.vatAmount,
    grandTotal: billing.grandTotal,
    totalQty,
    maxPrepTime
  };
}
window.computeCartBreakdown = computeCartBreakdown;

function syncOrderQuickNoteChips(val) {
  const parts = String(val || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  document.querySelectorAll('[data-order-quick-note]').forEach(btn => {
    const active = parts.includes(String(btn.dataset.orderQuickNote || '').toLowerCase());
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function updateBillSummaryInPlace(table) {
  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const {
    rows,
    details,
    unavailableItems,
    priceChangedItems,
    subtotal,
    serviceFee,
    vatAmount,
    grandTotal,
    totalQty,
    maxPrepTime
  } = computeCartBreakdown(table);
  const payment = getTablePayment(table);
  const locked = !browseOnly && paymentLocksOrdering(payment, table);

  // Tính tổng số lượng theo menuId để đồng bộ trạng thái khóa nút + khi đạt giới hạn 10 phần
  const dishTotals = {};
  rows.forEach(x => {
    if (!x.unavailable) dishTotals[x.menuId] = (dishTotals[x.menuId] || 0) + x.qty;
  });

  rows.forEach(x => {
    const lineStrong = document.querySelector(`[data-cart-line-total="${x.index}"]`);
    if (lineStrong) lineStrong.textContent = x.unavailable ? 'Tạm hết' : money(x.currentPrice * x.qty);
    const qtyVal = document.querySelector(`[data-cart-qty-val="${x.index}"]`);
    if (qtyVal) qtyVal.textContent = String(x.qty);
    const plusBtn = document.querySelector(`[data-cart-step="${x.index}"][data-delta="1"]`);
    if (plusBtn) plusBtn.disabled = Boolean(locked || (dishTotals[x.menuId] || x.qty) >= 10);
  });

  const kickerEl = document.querySelector('#bill-kicker-eta');
  const titleEl = document.querySelector('#bill-summary-heading');
  const subEl = document.querySelector('#bill-subtotal');
  const feeEl = document.querySelector('#bill-service-fee');
  const vatEl = document.querySelector('#bill-vat-amount');
  const grandEl = document.querySelector('#bill-grand-total');
  const submitBtn = document.querySelector('#submit-order');
  const confirmCb = document.querySelector('#confirm-order');

  if (kickerEl) kickerEl.textContent = `Tóm tắt đơn · Thời gian dự kiến ~${maxPrepTime} phút`;
  if (titleEl) titleEl.textContent = `${totalQty} món · Bàn ${table}`;
  if (subEl) subEl.textContent = money(subtotal);
  if (feeEl) feeEl.textContent = money(serviceFee);
  if (vatEl) vatEl.textContent = money(vatAmount);
  if (grandEl) grandEl.textContent = money(grandTotal);
  if (submitBtn && confirmCb) {
    const blocked = !confirmCb.checked || locked || !details.length || unavailableItems.length > 0 || priceChangedItems.length > 0 || browseOnly || isOrderSubmitting;
    submitBtn.disabled = blocked;
    if (!locked && !isOrderSubmitting) {
      submitBtn.textContent = unavailableItems.length > 0
        ? 'Xóa món tạm hết trước khi gửi'
        : priceChangedItems.length > 0
          ? 'Xác nhận giá mới trước khi gửi'
          : browseOnly
            ? 'Chọn bàn để gửi đơn'
            : `Gửi ${totalQty} món đến bếp`;
    }
  }
}

function getSavedAvoidList() {
  try {
    const saved = JSON.parse(localStorage.getItem('menumind:dinerProfile') || '{}');
    return String(saved?.avoid || '').trim();
  } catch {
    return '';
  }
}

function cartPage() {
  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : (sessionStorage.getItem('menumind:table') || 'A01');
  const {
    rows,
    details,
    unavailableItems,
    priceChangedItems,
    isStaleCart,
    subtotal,
    serviceFeeRate,
    serviceFee,
    vatRate,
    vatAmount,
    grandTotal,
    totalQty,
    maxPrepTime
  } = computeCartBreakdown(table);

  generalOrderNote = getCartNoteDraft(table);
  const avoidStr = getSavedAvoidList();

  const payment = getTablePayment(table);
  const locked = !browseOnly && paymentLocksOrdering(payment, table);
  const lockMessage = orderingLockMessage(payment, table);
  const existingOrders = typeof getSessionOrders === 'function'
    ? getSessionOrders(table).filter(o => o.status !== 'cancelled')
    : [];

  const kicker = document.querySelector('#cart-kicker');
  const subtitle = document.querySelector('#cart-subtitle');
  const headActions = document.querySelector('#cart-head-actions');
  const wrapper = document.querySelector('#cart-content-wrapper');

  if (kicker) {
    kicker.innerHTML = browseOnly
      ? `Chế độ xem tham khảo · <button type="button" class="link-button" data-action="open-table-picker" style="font-size:.75rem;text-transform:none;">Chọn bàn</button>`
      : `Đang gửi cho Bàn ${escapeHtml(table)} · <button type="button" class="link-button" data-action="open-table-picker" style="font-size:.75rem;text-transform:none;">Đổi bàn</button>`;
  }
  if (subtitle) {
    subtitle.textContent = locked
      ? lockMessage
      : 'Bạn có thể điều chỉnh số lượng, sửa ghi chú cho từng món hoặc bỏ món trước khi gửi vào bếp.';
  }
  if (headActions) {
    headActions.innerHTML = locked
      ? `<a class="button quiet" href="diner-order-status.html">Theo dõi đơn &amp; Thanh toán</a>`
      : `
        ${rows.length ? `<button type="button" class="button quiet danger-text" id="btn-clear-cart">Xóa giỏ món</button>` : ''}
        <a class="button quiet" href="diner-menu.html">+ Thêm món</a>
      `;
  }

  if (!wrapper) return;

  if (!rows.length) {
    wrapper.innerHTML = emptyState(
      'Giỏ món đang trống',
      locked
        ? escapeHtml(lockMessage)
        : existingOrders.length > 0
          ? `Bàn ${escapeHtml(table)} hiện có ${existingOrders.length} lần gọi đã gửi vào bếp. Bạn có thể theo dõi tiến độ hoặc chọn thêm món mới.`
          : `Bàn ${escapeHtml(table)} chưa có món nào trong giỏ chờ gửi. Hãy khám phá thực đơn để chọn món.`,
      `<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;">
        ${existingOrders.length > 0 || locked ? `<a class="button primary" href="diner-order-status.html">Theo dõi đơn Bàn ${escapeHtml(table)}</a>` : ''}
        ${!locked ? `<a class="button ${existingOrders.length > 0 ? 'quiet' : 'primary'}" href="diner-menu.html">Xem thực đơn</a>` : ''}
      </div>`
    );
    return;
  }

  const alertsHtml = [];
  if (browseOnly) {
    alertsHtml.push(`
      <div class="notice-banner info" role="status">
        <div>
          <strong>Bạn chưa chọn số bàn</strong>
          <p>Vui lòng chọn bàn bạn đang ngồi để bếp biết chính xác nơi phục vụ.</p>
        </div>
        <button type="button" class="button small primary" data-action="open-table-picker">Chọn bàn ngồi</button>
      </div>
    `);
  }
  if (isStaleCart) {
    alertsHtml.push(`
      <div class="notice-banner info" role="status">
        <div>
          <strong>Phát hiện giỏ món từ phiên trước</strong>
          <p>Giỏ món này đã được lưu từ lâu hoặc từ lượt dùng bàn trước. Bạn muốn giữ lại hay bắt đầu mới?</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="button small quiet" data-action="keep-stale-cart">Giữ lại</button>
          <button type="button" class="button small danger" data-action="clear-stale-cart">Xóa giỏ cũ</button>
        </div>
      </div>
    `);
  }
  if (unavailableItems.length > 0) {
    alertsHtml.push(`
      <div class="notice-banner danger" role="alert">
        <div>
          <strong>Có ${unavailableItems.length} món trong giỏ hiện đã tạm hết hàng</strong>
          <p>Vui lòng xóa các món tạm hết khỏi giỏ trước khi gửi đơn vào bếp.</p>
        </div>
        <button type="button" class="button small danger" data-action="purge-unavailable">Xóa món tạm hết</button>
      </div>
    `);
  }
  if (priceChangedItems.length > 0) {
    const desc = priceChangedItems
      .map(x => `${x.item.name}: ${money(x.addedPrice)} → ${money(x.currentPrice)}`)
      .join(' · ');
    alertsHtml.push(`
      <div class="notice-banner warning" role="alert">
        <div>
          <strong>Thực đơn vừa cập nhật giá — cần xác nhận trước khi gửi</strong>
          <p>${escapeHtml(desc)}</p>
        </div>
        <button type="button" class="button small primary" data-action="ack-prices">Đồng ý giá mới</button>
      </div>
    `);
  }

  const dishTotals = {};
  rows.forEach(x => {
    if (!x.unavailable) dishTotals[x.menuId] = (dishTotals[x.menuId] || 0) + x.qty;
  });

  const submitDisabled = !isOrderConfirmed || locked || !details.length || unavailableItems.length > 0 || priceChangedItems.length > 0 || browseOnly || isOrderSubmitting;
  const submitLabel = locked
    ? (payment?.status === 'paid' ? 'Phiên đã thanh toán' : 'Đã yêu cầu thanh toán')
    : unavailableItems.length > 0
      ? 'Xóa món tạm hết trước khi gửi'
      : priceChangedItems.length > 0
        ? 'Xác nhận giá mới trước khi gửi'
        : browseOnly
          ? 'Chọn bàn để gửi đơn'
          : `Gửi ${totalQty} món đến bếp`;

  wrapper.innerHTML = `
    ${alertsHtml.join('')}
    <div class="checkout-layout">
      <section class="cart-list" aria-label="Các món đã chọn tại Bàn ${escapeHtml(table)}">
        ${rows.map(x => {
          const item = x.item;
          const displayName = item?.name || x.displayName || x.menuId;
          const matchedAvoid = !x.unavailable && item && avoidStr
            ? avoidStr.split(',').map(t => t.trim()).filter(Boolean).filter(term => {
                if (typeof normalizeViText === 'function' && normalizeViText(term) === 'cay' && Number(item.spicy || 0) > 0) return true;
                const hay = `${item.name || ''} ${item.description || ''} ${(item.tags || []).join(' ')}`;
                return typeof matchesSearchText === 'function' ? matchesSearchText(hay, term) : hay.toLowerCase().includes(term.toLowerCase());
              })
            : [];
          const priceNote = x.unavailable
            ? '<span class="cart-item-alert">Món hiện tạm hết hàng — cần bỏ khỏi giỏ</span>'
            : x.priceChanged
              ? `<span>Đơn giá cập nhật: <s>${money(x.addedPrice)}</s> <strong class="cart-price-delta">${money(x.currentPrice)}</strong> · ~${item.time} phút</span>`
              : `<span>${money(x.currentPrice)}/phần · Chuẩn bị ~${item.time} phút</span>`;

          return `
            <article class="cart-row ${x.unavailable ? 'is-unavailable' : ''} ${x.priceChanged ? 'has-price-change' : ''}">
              <div class="mini-food tone-${escapeHtml(String(x.menuId).slice(-1))}" data-dish-id="${escapeHtml(x.menuId)}">
                ${item ? dishPicture(item, 'mini-food-photo') : '<span aria-hidden="true">🍽️</span>'}
              </div>
              <div class="cart-item-info">
                <h2>${escapeHtml(displayName)} ${matchedAvoid.length ? `<span class="allergen-warning-pill">⚠ Có ${escapeHtml(matchedAvoid[0])}</span>` : ''}</h2>
                <p>${priceNote}</p>
                ${!x.unavailable ? `
                  <input
                    class="cart-inline-note"
                    type="text"
                    maxlength="80"
                    data-cart-note="${x.index}"
                    placeholder="Ghi chú riêng cho bếp (vd: ít cay, không hành)..."
                    aria-label="Ghi chú riêng cho món ${escapeHtml(displayName)}"
                    value="${escapeHtml(x.note || '')}"
                    ${locked ? 'disabled' : ''}>
                ` : ''}
                <button type="button" class="link-button danger-text" data-remove-cart="${x.index}" ${locked ? 'disabled' : ''}>Bỏ món</button>
              </div>
              <div class="cart-qty-control">
                ${!x.unavailable ? `
                  <div class="cart-qty-stepper" aria-label="Số lượng ${escapeHtml(displayName)}">
                    <button type="button" data-cart-step="${x.index}" data-delta="-1" ${locked ? 'disabled' : ''} aria-label="Giảm 1 phần ${escapeHtml(displayName)}">−</button>
                    <span data-cart-qty-val="${x.index}">${x.qty}</span>
                    <button type="button" data-cart-step="${x.index}" data-delta="1" ${locked || (dishTotals[x.menuId] || x.qty) >= 10 ? 'disabled' : ''} aria-label="Tăng 1 phần ${escapeHtml(displayName)}">+</button>
                  </div>
                ` : '<span class="status inactive">Tạm hết</span>'}
              </div>
              <strong class="cart-line-price" data-cart-line-total="${x.index}">${x.unavailable ? '—' : money(x.currentPrice * x.qty)}</strong>
            </article>
          `;
        }).join('')}
      </section>

      <aside class="bill-panel">
        <p class="kicker" id="bill-kicker-eta">Tóm tắt đơn · Thời gian dự kiến ~${maxPrepTime} phút</p>
        <h2 id="bill-summary-heading">${totalQty} món · Bàn ${escapeHtml(table)}</h2>
        <dl>
          <div><dt>Tạm tính</dt><dd id="bill-subtotal">${money(subtotal)}</dd></div>
          <div><dt>Phí phục vụ (${serviceFeeRate}%)</dt><dd id="bill-service-fee">${money(serviceFee)}</dd></div>
          ${vatRate > 0 ? `<div><dt>Thuế VAT (${vatRate}%)</dt><dd id="bill-vat-amount">${money(vatAmount)}</dd></div>` : ''}
          <div class="total"><dt>Tổng cộng</dt><dd id="bill-grand-total">${money(grandTotal)}</dd></div>
        </dl>
        <label style="margin-block: 12px;">
          Ghi chú chung cho cả đơn (tùy chọn)
          <input id="order-general-note" type="text" maxlength="140" placeholder="Ví dụ: Mang nước ra trước, ít cay..." value="${escapeHtml(generalOrderNote)}" ${locked ? 'disabled' : ''}>
          <div id="order-quick-notes" class="quick-note-chips" role="group" aria-label="Chọn nhanh ghi chú đơn hàng">
            ${ORDER_QUICK_NOTES.map(n => `<button type="button" class="quick-note-chip" data-order-quick-note="${escapeHtml(n)}" aria-pressed="false" ${locked ? 'disabled' : ''}>${escapeHtml(n)}</button>`).join('')}
          </div>
        </label>
        ${locked ? `<div class="order-lock-notice" role="alert"><strong>Không thể gửi thêm món</strong><span>${escapeHtml(lockMessage)}</span></div>` : ''}
        <label class="check">
          <input id="confirm-order" type="checkbox" ${isOrderConfirmed && !locked ? 'checked' : ''} ${locked ? 'disabled' : ''}>Tôi đã kiểm tra món, số lượng và các ghi chú
        </label>
        <button id="submit-order" type="button" class="button primary full" ${submitDisabled ? 'disabled' : ''}>
          ${escapeHtml(submitLabel)}
        </button>
        <p class="fine-print">
          ${locked
            ? 'Vui lòng hoàn tất hoặc hủy yêu cầu thanh toán nếu bạn muốn gọi thêm món.'
            : 'Đơn hàng sẽ hiển thị ngay lập tức trên màn hình điều phối Bếp theo thời gian thực.'}
        </p>
      </aside>
    </div>
  `;

  syncOrderQuickNoteChips(generalOrderNote);
  if (typeof updateCartCount === 'function') updateCartCount();
}

async function submitOrder() {
  if (isOrderSubmitting) return;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : (sessionStorage.getItem('menumind:table') || 'A01');

  if (typeof isBrowseOnlyMode === 'function' && isBrowseOnlyMode()) {
    if (typeof showTablePickerDialog === 'function') {
      showTablePickerDialog({ onSelect: () => cartPage() });
    }
    return;
  }

  const breakdown = computeCartBreakdown(table);
  if (breakdown.unavailableItems.length > 0) {
    toast('Vui lòng xóa các món tạm hết khỏi giỏ trước khi gửi đơn', 'error');
    cartPage();
    return;
  }
  if (breakdown.priceChangedItems.length > 0) {
    toast('Vui lòng nhấn "Đồng ý giá mới" trước khi gửi đơn vào bếp', 'info');
    cartPage();
    return;
  }
  if (!breakdown.details.length) return;

  isOrderSubmitting = true;
  const button = document.querySelector('#submit-order');
  if (button) {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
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

    // Kiểm tra lại tình trạng còn hàng ngay trước khi gửi
    const soldOutNow = breakdown.details.find(x => {
      const live = menuItems.find(m => m.id === x.menuId);
      return !live || !live.available;
    });
    if (soldOutNow) {
      throw new Error(`Món "${soldOutNow.item?.name || soldOutNow.menuId}" vừa tạm hết hàng. Vui lòng kiểm tra lại giỏ.`);
    }

    const items = breakdown.details.map(x => {
      const menuItem = menuItems.find(i => i.id === x.menuId);
      const qty = Math.min(10, Math.max(1, Number.parseInt(x.qty, 10) || 1));
      if (menuItem) {
        menuItem.orders = (Number(menuItem.orders) || 0) + qty;
      }
      return {
        menuId: x.menuId,
        name: menuItem?.name || x.menuId,
        qty,
        note: String(x.note || '').trim(),
        unitPrice: menuItem?.price || 0,
        done: false
      };
    });

    const subtotal = items.reduce((sum, x) => sum + (x.unitPrice || 0) * x.qty, 0);
    const billing = typeof calculateSessionTotals === 'function'
      ? calculateSessionTotals(subtotal)
      : { serviceFee: Math.round(subtotal * 0.05), vatAmount: 0, grandTotal: subtotal + Math.round(subtotal * 0.05) };

    const noteInput = document.querySelector('#order-general-note');
    const customNote = String(noteInput?.value ?? generalOrderNote ?? '').trim();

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
      serviceFee: billing.serviceFee,
      vatAmount: billing.vatAmount,
      total: billing.grandTotal,
      note: customNote,
      kitchenNote: ''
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
    const saved = setStore('orders', orders, false, { tableCode: table });
    if (!saved) {
      throw new Error('Không thể lưu đơn hàng do đầy bộ nhớ trình duyệt.');
    }
    setStore('lastOrder', order, true);

    if (typeof setTableCart === 'function') {
      setTableCart([], table);
    }
    setCartNoteDraft(table, '');
    if (typeof draftStore !== 'undefined') draftStore.clear(`cart-note:${table}`);

    toast(`Đã gửi đơn ${order.id} (Bàn ${table}) tới Bếp!`);
    setTimeout(() => {
      location.href = 'diner-order-status.html';
    }, 450);
  } catch (error) {
    console.warn(error);
    isOrderSubmitting = false;
    if (button) button.removeAttribute('aria-busy');
    if (error.code === 'ORDER_LOCKED' || paymentLocksOrdering(undefined, table)) {
      if (button) {
        button.disabled = true;
        button.textContent = getTablePayment(table)?.status === 'paid' ? 'Phiên đã thanh toán' : 'Không thể gửi đơn';
      }
    } else if (button) {
      button.disabled = false;
      button.textContent = `Gửi ${breakdown.totalQty} món đến bếp`;
    }
    toast(error.message || 'Không thể gửi đơn. Vui lòng thử lại.', 'error');
  }
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';

  if (b.dataset.orderQuickNote) {
    const input = document.querySelector('#order-general-note');
    if (!input) return;
    const token = b.dataset.orderQuickNote;
    const parts = input.value.split(',').map(s => s.trim()).filter(Boolean);
    const idx = parts.findIndex(s => s.toLowerCase() === token.toLowerCase());
    if (idx >= 0) parts.splice(idx, 1);
    else parts.push(token);
    input.value = parts.join(', ').slice(0, 140);
    setCartNoteDraft(table, input.value);
    syncOrderQuickNoteChips(input.value);
    return;
  }

  if (b.dataset.action === 'open-table-picker') {
    if (typeof showTablePickerDialog === 'function') {
      showTablePickerDialog({ onSelect: () => cartPage() });
    }
    return;
  }

  if (b.dataset.action === 'keep-stale-cart') {
    staleCartDismissed = true;
    const cart = typeof getTableCart === 'function' ? getTableCart(table) : [];
    if (typeof setTableCart === 'function') setTableCart(cart, table);
    cartPage();
    toast('Đã giữ lại các món trong giỏ', 'info');
    return;
  }

  if (b.dataset.action === 'clear-stale-cart') {
    if (typeof setTableCart === 'function') setTableCart([], table);
    staleCartDismissed = true;
    cartPage();
    toast('Đã xóa giỏ món cũ', 'info');
    return;
  }

  if (b.dataset.action === 'purge-unavailable') {
    if (typeof purgeUnavailableCartItems === 'function') {
      const removed = purgeUnavailableCartItems(table);
      cartPage();
      toast(`Đã xóa ${removed} món tạm hết khỏi giỏ`, 'info');
    }
    return;
  }

  if (b.dataset.action === 'ack-prices') {
    if (typeof acknowledgeCartPriceChanges === 'function') {
      acknowledgeCartPriceChanges(table);
      cartPage();
      toast('Đã cập nhật đơn giá mới cho giỏ món', 'info');
    }
    return;
  }

  if (b.id === 'btn-clear-cart') {
    const snapshot = typeof getTableCart === 'function' ? [...getTableCart(table)] : [];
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
    cartPage();
    toast(`Đã làm trống giỏ món Bàn ${table}`, {
      tone: 'info',
      actionLabel: 'Hoàn tác',
      onAction: () => {
        if (typeof setTableCart === 'function') setTableCart(snapshot, table);
        cartPage();
        toast('Đã khôi phục giỏ món');
      }
    });
    return;
  }

  if (b.dataset.cartStep !== undefined) {
    const idx = +b.dataset.cartStep;
    const delta = +b.dataset.delta;
    const cart = typeof getTableCart === 'function' ? getTableCart(table) : [];
    const target = cart[idx];
    if (!target) return;

    const nextQty = (Number.parseInt(target.qty, 10) || 1) + delta;
    if (nextQty <= 0) {
      const removedItem = { ...target };
      cart.splice(idx, 1);
      if (typeof setTableCart === 'function') setTableCart(cart, table);
      cartPage();
      toast('Đã bỏ món khỏi giỏ', {
        tone: 'info',
        actionLabel: 'Hoàn tác',
        onAction: () => {
          const cur = typeof getTableCart === 'function' ? getTableCart(table) : [];
          cur.splice(Math.min(idx, cur.length), 0, removedItem);
          if (typeof setTableCart === 'function') setTableCart(cur, table);
          cartPage();
        }
      });
      return;
    }

    if (nextQty > 10) {
      toast('Tối đa 10 phần cho mỗi món trong một lần đặt', 'info');
      return;
    }

    const otherQty = cart.reduce((sum, x, i) => (i !== idx && x.menuId === target.menuId ? sum + (Number.parseInt(x.qty, 10) || 1) : sum), 0);
    if (otherQty + nextQty > 10) {
      toast('Tổng số lượng của món này tối đa 10 phần', 'info');
      return;
    }

    target.qty = nextQty;
    if (typeof setTableCart === 'function') setTableCart(cart, table);
    updateBillSummaryInPlace(table);
    if (typeof announceSR === 'function') {
      announceSR(`Số lượng món cập nhật thành ${nextQty} phần`);
    }
    return;
  }

  if (b.dataset.removeCart !== undefined) {
    const idx = +b.dataset.removeCart;
    const cart = typeof getTableCart === 'function' ? getTableCart(table) : [];
    const removed = cart.splice(idx, 1)[0];
    if (typeof setTableCart === 'function') setTableCart(cart, table);
    cartPage();
    if (removed) {
      toast('Đã bỏ món khỏi giỏ', {
        tone: 'info',
        actionLabel: 'Hoàn tác',
        onAction: () => {
          const cur = typeof getTableCart === 'function' ? getTableCart(table) : [];
          cur.splice(Math.min(idx, cur.length), 0, removed);
          if (typeof setTableCart === 'function') setTableCart(cur, table);
          cartPage();
        }
      });
    }
    return;
  }

  if (b.id === 'submit-order') {
    submitOrder();
  }
});

document.addEventListener('input', e => {
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  if (e.target.id === 'order-general-note') {
    setCartNoteDraft(table, e.target.value);
    syncOrderQuickNoteChips(e.target.value);
    return;
  }
  if (e.target.dataset.cartNote !== undefined) {
    const idx = +e.target.dataset.cartNote;
    const cart = typeof getTableCart === 'function' ? getTableCart(table) : [];
    if (cart[idx]) {
      cart[idx].note = e.target.value.slice(0, 80);
      if (typeof setTableCart === 'function') setTableCart(cart, table);
    }
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'confirm-order') {
    isOrderConfirmed = Boolean(e.target.checked);
    const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
    updateBillSummaryInPlace(table);
  }
});

bootPage(cartPage);
