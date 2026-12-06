// ==========================================================================
// js/kitchen-order-detail.js - Chi tiết đơn chế biến & Tích hoàn thành từng món (S08)
// ==========================================================================

let currentSelectedOrderId = new URLSearchParams(location.search).get('id')?.trim() || '';

const KITCHEN_QUICK_NOTES = ['Làm gấp', 'Mang cùng lúc', 'Chờ nguyên liệu', 'Hết nguyên liệu — đã báo khách'];

function readKitchenDetailDraft(orderId) {
  if (typeof draftStore === 'undefined') return null;
  const val = draftStore.get(`kdetail:${orderId}`, null);
  if (!val) return null;
  if (typeof val === 'object') return val;
  try { return JSON.parse(val); } catch { return null; }
}

function writeKitchenDetailDraft(orderId, patch) {
  if (typeof draftStore === 'undefined') return;
  const current = readKitchenDetailDraft(orderId) || {};
  draftStore.set(`kdetail:${orderId}`, { ...current, ...patch });
}

function clearKitchenDetailDraft(orderId) {
  if (typeof draftStore !== 'undefined') draftStore.clear(`kdetail:${orderId}`);
}

function recalculateOrderTotalsInPlace(order) {
  if (!order) return;
  const totals = typeof calculateSessionTotals === 'function'
    ? calculateSessionTotals([order])
    : { subtotal: 0, serviceFee: 0, vatAmount: 0, grandTotal: 0 };
  order.subtotal = totals.subtotal;
  order.serviceFee = totals.serviceFee;
  order.vatAmount = totals.vatAmount;
  order.total = totals.grandTotal;
}

function isOrderSettledOrPaid(order) {
  if (!order) return false;
  if (order.archivedSession) return true;
  const payments = getStore('payments', appData.payments || []);
  return payments.some(p => {
    if (!p || p.status !== 'paid') return false;
    if (Array.isArray(p.orderIds) && p.orderIds.includes(order.id)) return true;
    if (order.diningSessionId && p.dining_session_id === order.diningSessionId) return true;
    return false;
  });
}

function voidOrRestoreOrderItem(orderId, itemIdx) {
  const orders = getStore('orders', appData.orders || []);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const o = orders.find(x => x.id === orderId);
  if (!o || !Array.isArray(o.items) || !o.items[itemIdx]) return null;
  if (isOrderSettledOrPaid(o)) {
    return { blocked: true, reason: 'Đơn thuộc phiên đã thanh toán nên không thể hủy hoặc khôi phục món.' };
  }

  const line = o.items[itemIdx];
  const willVoid = !line.voided;
  line.voided = willVoid;
  if (willVoid) {
    line.done = true;
  } else {
    line.done = false;
  }

  const m = menuItems.find(x => x.id === line.menuId);
  if (m) {
    const qty = Math.max(1, Number(line.qty) || 1);
    m.orders = willVoid
      ? Math.max(0, (Number(m.orders) || 0) - qty)
      : (Number(m.orders) || 0) + qty;
    setStore('menuItems', menuItems);
  }

  const remainingActive = o.items.filter(it => !it.voided);
  if (remainingActive.length === 0) {
    o.status = 'cancelled';
  } else {
    // Khôi phục món trên đơn từng bị tự hủy hết món -> mở lại sang Đang nấu TRƯỚC khi tính lại tiền
    if (!willVoid && o.status === 'cancelled') {
      o.status = 'cooking';
    } else if (remainingActive.every(it => it.done) && ['new', 'cooking'].includes(o.status)) {
      o.status = 'ready';
    }
  }

  recalculateOrderTotalsInPlace(o);

  o.updatedAt = new Date().toISOString();
  setStore('orders', orders, false, { tableCode: o.table });
  if (typeof updateOrderRemote === 'function') updateOrderRemote(o).catch(console.warn);
  if (typeof recalculatePendingPayment === 'function') recalculatePendingPayment(o.table);
  return { order: o, line, voided: willVoid };
}
window.voidOrRestoreOrderItem = voidOrRestoreOrderItem;

function syncKitchenDetailNoteChips(val) {
  const parts = String(val || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  document.querySelectorAll('[data-kdetail-note]').forEach(btn => {
    const active = parts.includes(String(btn.dataset.kdetailNote || '').toLowerCase());
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function kitchenDetailPage() {
  const orders = getStore('orders', appData.orders || []);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const wrapper = document.querySelector('#kitchen-detail-wrapper');
  if (!wrapper) return;

  if (!orders.length) {
    wrapper.innerHTML = `
      ${pageHead('Chi tiết đơn', 'Chưa có đơn hàng trong bếp', 'Khi thực khách gửi đơn từ bàn, đơn sẽ xuất hiện tại đây.', '<a class="button primary" href="kitchen-board.html">Mở bảng đơn</a>')}
      ${emptyState('Không có đơn nào', 'Hãy quay lại bảng điều phối bếp.')}
    `;
    return;
  }

  let o = orders.find(order => String(order.id) === currentSelectedOrderId);
  if (!o) {
    const activeOrders = orders.filter(x => !['served', 'cancelled'].includes(x.status));
    o = activeOrders.find(x => x.priority) || activeOrders[0] || orders[0];
    if (o) currentSelectedOrderId = o.id;
  }

  const parsed = parseOrderDate(o.createdAt);
  const createdTimeLabel = parsed
    ? parsed.date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    : o.createdAt;
  const waitText = typeof formatOrderWaitLabel === 'function' ? formatOrderWaitLabel(o) : `${getOrderWait(o)} phút chờ`;
  const activeLines = (o.items || []).filter(x => !x.voided);
  const doneCount = activeLines.filter(x => x.done).length;
  const totalGroups = activeLines.length;
  const settled = isOrderSettledOrPaid(o);
  const isClosed = settled || ['served', 'cancelled'].includes(o.status);

  const draft = readKitchenDetailDraft(o.id);
  const effectiveStatus = draft?.status || o.status;
  const effectiveKitchenNote = draft?.kitchenNote !== undefined ? draft.kitchenNote : (o.kitchenNote || '');
  const isDirty = Boolean(draft);

  const nextActiveOrder = orders.find(ord => ord.id !== o.id && !['served', 'cancelled'].includes(ord.status));
  const orderSwitcherOptions = orders.map(ord => `
    <option value="${escapeHtml(ord.id)}" ${ord.id === o.id ? 'selected' : ''}>
      ${escapeHtml(ord.id)} · Bàn ${escapeHtml(ord.table)} (${escapeHtml(statusLabel(ord.status))})
    </option>
  `).join('');

  if (typeof registerPageShortcuts === 'function') {
    registerPageShortcuts([
      { keys: 'Ctrl / ⌘ + S', desc: 'Lưu nhanh tại chỗ trạng thái & ghi chú nội bộ' }
    ]);
  }

  wrapper.innerHTML = `
    ${pageHead(
      `Chi tiết ${escapeHtml(o.id)}${o.priority ? ' · ⚡ ĐƠN ƯU TIÊN' : ''}`,
      `Bàn ${escapeHtml(o.table)} · ${activeLines.reduce((s, x) => s + Number(x.qty || 1), 0)} phần món`,
      `Gửi lúc ${escapeHtml(createdTimeLabel)} · Đã hoàn thành ${doneCount}/${totalGroups} nhóm món · Tổng ${money(calculateOrderTotal(o))}.${settled ? ' (Phiên đã chốt thanh toán)' : ''}`,
      `<label class="compact-field">Chọn nhanh đơn
        <select id="kitchen-order-switcher" aria-label="Chuyển đổi đơn chế biến">
          ${orderSwitcherOptions}
        </select>
      </label>
      <a class="button quiet" href="kitchen-board.html">Về bảng bếp</a>`
    )}
    <div class="detail-layout">
      <section class="surface">
        <div class="section-title compact">
          <div>
            <p class="kicker">Danh sách chế biến (${doneCount}/${totalGroups} hoàn tất)</p>
            <h2>Các món trong đơn</h2>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${!isClosed && doneCount < totalGroups ? `<button type="button" class="button small quiet" data-action="tick-all-items" data-order-id="${escapeHtml(o.id)}">✓ Xong tất cả món</button>` : ''}
            ${badge(o.status)}
          </div>
        </div>
        ${(o.items || []).map((x, n) => {
          const m = menuItems.find(i => i.id === x.menuId);
          return `
            <article class="prep-row" style="${x.voided ? 'opacity:.56;background:var(--red-soft);' : x.done ? 'opacity:.76;background:var(--paper);' : ''}">
              <span>${n + 1}</span>
              <div>
                <h3>${x.voided ? '<s>' : ''}${x.qty} × ${escapeHtml(m?.name || x.name || x.menuId)}${x.voided ? '</s>' : ''} <small style="font-weight:500;">(~${m?.time || 12} phút)</small></h3>
                <p>${x.voided ? '<strong style="color:var(--danger);">Đã hủy món (86) — tự động trừ tiền hóa đơn</strong>' : escapeHtml(x.note || 'Chế biến theo công thức tiêu chuẩn')}</p>
              </div>
              <div class="prep-row-actions">
                ${!x.voided ? `
                  <label class="check">
                    <input type="checkbox" data-prep-item-index="${n}" data-prep-order="${escapeHtml(o.id)}" ${x.done ? 'checked' : ''} ${isClosed ? 'disabled' : ''}>
                    ${x.done ? 'Đã xong ✓' : 'Hoàn thành'}
                  </label>
                ` : ''}
                ${!settled && (!isClosed || x.voided) ? `
                  <button type="button" class="link-button ${x.voided ? '' : 'danger-text'}" data-void-item-index="${n}" data-void-order="${escapeHtml(o.id)}">
                    ${x.voided ? 'Khôi phục món' : 'Hủy món (86)'}
                  </button>
                ` : ''}
              </div>
            </article>
          `;
        }).join('')}
        <div class="order-note" style="margin-top:16px;">
          <strong>Ghi chú / Dị ứng của thực khách (chỉ đọc)</strong>
          <p style="margin:4px 0 0;">${escapeHtml(o.note || 'Khách không có ghi chú đặc biệt')}</p>
        </div>
      </section>

      <aside class="order-panel" data-dirty="${isDirty ? 'true' : 'false'}">
        <p class="kicker">Tiến độ đơn · Bàn ${escapeHtml(o.table)}</p>
        <h2 data-live-wait-order="${escapeHtml(o.id)}">${escapeHtml(waitText)}</h2>
        <label>
          Chuyển trạng thái
          <select id="order-status" data-order-id="${escapeHtml(o.id)}" ${settled ? 'disabled' : ''}>
            ${['new', 'cooking', 'ready', 'served', 'cancelled'].map(s => `<option value="${s}" ${effectiveStatus === s ? 'selected' : ''}>${statusLabel(s)}</option>`).join('')}
          </select>
        </label>
        <div>
          <label for="kitchen-note">Ghi chú nội bộ bếp / phục vụ</label>
          <textarea id="kitchen-note" data-order-id="${escapeHtml(o.id)}" rows="3" maxlength="200" placeholder="Thông báo cho phục vụ hoặc ca sau (không ghi đè ghi chú của khách)...">${escapeHtml(effectiveKitchenNote)}</textarea>
          <div id="kitchen-quick-notes" class="quick-note-chips" role="group" aria-label="Chọn nhanh ghi chú nội bộ bếp">
            ${KITCHEN_QUICK_NOTES.map(n => `<button type="button" class="quick-note-chip" data-kdetail-note="${escapeHtml(n)}" aria-pressed="false">${escapeHtml(n)}</button>`).join('')}
          </div>
        </div>
        <button type="button" class="button primary full" data-update-order="${escapeHtml(o.id)}" data-after="board">Lưu &amp; về bảng bếp</button>
        <button type="button" class="button quiet full" data-shortcut-save="1" data-update-order="${escapeHtml(o.id)}" data-after="stay">Lưu tại chỗ (Ctrl+S)</button>
        ${nextActiveOrder ? `<button type="button" class="button quiet full" data-update-order="${escapeHtml(o.id)}" data-after="${escapeHtml(nextActiveOrder.id)}">Lưu &amp; mở đơn kế (${escapeHtml(nextActiveOrder.id)})</button>` : ''}
        <button type="button" class="button quiet full" data-priority-order="${escapeHtml(o.id)}" ${settled ? 'disabled' : ''}>
          ${o.priority ? '⚡ Bỏ đánh dấu ưu tiên' : '⚡ Đánh dấu ưu tiên'}
        </button>
      </aside>
    </div>
  `;
  syncKitchenDetailNoteChips(effectiveKitchenNote);
}

document.addEventListener('input', e => {
  if (e.target.id === 'kitchen-note') {
    const orderId = e.target.dataset.orderId || currentSelectedOrderId;
    const panel = e.target.closest('.order-panel');
    if (panel) panel.dataset.dirty = 'true';
    if (orderId) writeKitchenDetailDraft(orderId, { kitchenNote: e.target.value });
    syncKitchenDetailNoteChips(e.target.value);
  }
});

document.addEventListener('change', async e => {
  if (e.target.id === 'order-status') {
    const orderId = e.target.dataset.orderId || currentSelectedOrderId;
    const panel = e.target.closest('.order-panel');
    if (panel) panel.dataset.dirty = 'true';
    if (orderId) writeKitchenDetailDraft(orderId, { status: e.target.value });
    return;
  }

  if (e.target.id === 'kitchen-order-switcher') {
    currentSelectedOrderId = e.target.value;
    const url = new URL(location.href);
    url.searchParams.set('id', currentSelectedOrderId);
    history.replaceState({}, '', url);
    kitchenDetailPage();
    return;
  }

  if (e.target.dataset.prepItemIndex !== undefined) {
    const orderId = e.target.dataset.prepOrder;
    const itemIdx = Number(e.target.dataset.prepItemIndex);
    const orders = getStore('orders', appData.orders || []);
    const o = orders.find(x => x.id === orderId);
    if (!o || !Array.isArray(o.items) || !o.items[itemIdx] || isOrderSettledOrPaid(o)) return;

    o.items[itemIdx].done = e.target.checked;
    const activeItems = o.items.filter(it => !it.voided);
    const allDone = activeItems.length > 0 && activeItems.every(item => item.done);
    const anyDone = activeItems.some(item => item.done);

    if (allDone && ['new', 'cooking'].includes(o.status)) {
      o.status = 'ready';
      toast(`Tất cả món của đơn ${o.id} (Bàn ${o.table}) đã chế biến xong → Chuyển sang Chờ phục vụ!`);
    } else if (anyDone && o.status === 'new') {
      o.status = 'cooking';
      toast(`Đơn ${o.id} đã bắt đầu chế biến`);
    }

    o.updatedAt = new Date().toISOString();
    setStore('orders', orders, false, { tableCode: o.table });
    if (typeof updateOrderRemote === 'function') {
      await updateOrderRemote(o).catch(console.warn);
    }
    kitchenDetailPage();
    document.querySelector(`[data-prep-order="${orderId}"][data-prep-item-index="${itemIdx}"]`)?.focus?.();
  }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.kdetailNote) {
    const ta = document.querySelector('#kitchen-note');
    if (ta) {
      const token = b.dataset.kdetailNote;
      const parts = ta.value.split(',').map(s => s.trim()).filter(Boolean);
      const idx = parts.findIndex(s => s.toLowerCase() === token.toLowerCase());
      if (idx >= 0) parts.splice(idx, 1);
      else parts.push(token);
      ta.value = parts.join(', ').slice(0, 200);
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return;
  }

  if (b.dataset.action === 'tick-all-items') {
    const orderId = b.dataset.orderId;
    const orders = getStore('orders', appData.orders || []);
    const o = orders.find(x => x.id === orderId);
    if (!o || isOrderSettledOrPaid(o)) return;
    (o.items || []).forEach(it => { if (!it.voided) it.done = true; });
    if (['new', 'cooking'].includes(o.status)) o.status = 'ready';
    o.updatedAt = new Date().toISOString();
    setStore('orders', orders, false, { tableCode: o.table });
    if (typeof updateOrderRemote === 'function') await updateOrderRemote(o).catch(console.warn);
    kitchenDetailPage();
    toast(`Đã đánh dấu xong toàn bộ món đơn ${o.id} → Chờ phục vụ!`);
    return;
  }

  if (b.dataset.voidItemIndex !== undefined) {
    const orderId = b.dataset.voidOrder;
    const idx = Number(b.dataset.voidItemIndex);
    const orders = getStore('orders', appData.orders || []);
    const o = orders.find(x => x.id === orderId);
    const line = o?.items?.[idx];
    if (!o || !line) return;
    if (isOrderSettledOrPaid(o)) {
      toast('Đơn thuộc phiên đã thanh toán nên không thể chỉnh sửa món', 'error');
      return;
    }
    if (!line.voided) {
      const ok = typeof confirmAction === 'function'
        ? await confirmAction({
            title: `Hủy món (86) trong đơn ${orderId}`,
            message: `Hủy ${line.qty}× ${line.name || line.menuId}? Tiền món này sẽ tự động trừ khỏi hóa đơn Bàn ${o.table} (bạn có thể khôi phục lại bất cứ lúc nào).`,
            confirmLabel: 'Xác nhận hủy món',
            tone: 'danger'
          })
        : true;
      if (!ok) return;
    }
    const res = voidOrRestoreOrderItem(orderId, idx);
    if (res?.blocked) {
      toast(res.reason, 'error');
      return;
    }
    if (res) {
      kitchenDetailPage();
      toast(res.voided ? `Đã hủy món và cập nhật lại hóa đơn Bàn ${res.order.table}` : `Đã khôi phục món trong đơn ${res.order.id}`, 'info');
    }
    return;
  }

  if (b.dataset.updateOrder) {
    const orderId = b.dataset.updateOrder;
    const afterTarget = b.dataset.after || 'board';
    const nextStatus = document.querySelector('#order-status')?.value;
    const nextKitchenNote = document.querySelector('#kitchen-note')?.value.trim() || '';

    const preOrders = getStore('orders', appData.orders || []);
    const preOrder = preOrders.find(x => x.id === orderId);
    if (!preOrder) return;
    const settled = isOrderSettledOrPaid(preOrder);

    if (!settled && nextStatus === 'cancelled' && preOrder.status !== 'cancelled') {
      const ok = typeof confirmAction === 'function'
        ? await confirmAction({
            title: `Xác nhận hủy đơn ${orderId}`,
            message: `Hủy đơn ${orderId} (Bàn ${preOrder.table}) sẽ tự động cập nhật lại phiếu thanh toán (nếu đang chờ). Bạn chắc chắn muốn hủy?`,
            confirmLabel: 'Xác nhận hủy đơn',
            tone: 'danger'
          })
        : true;
      if (!ok) return;
    }

    const orders = getStore('orders', appData.orders || []);
    const o = orders.find(x => x.id === orderId);
    if (!o) return;

    const old = { status: o.status, kitchenNote: o.kitchenNote };
    const wasCancelled = o.status === 'cancelled';
    if (!settled && nextStatus) o.status = nextStatus;
    o.kitchenNote = nextKitchenNote;
    o.updatedAt = new Date().toISOString();

    if (!settled && ['ready', 'served'].includes(o.status) && Array.isArray(o.items)) {
      o.items.forEach(item => { if (!item.voided) item.done = true; });
    }
    if (!settled && ['served', 'cancelled'].includes(o.status)) {
      o.wait = getOrderWait(o);
    }

    b.disabled = true;
    const origText = b.textContent;
    b.textContent = 'Đang lưu...';
    try {
      if (typeof updateOrderRemote === 'function') await updateOrderRemote(o).catch(console.warn);
      setStore('orders', orders, false, { tableCode: o.table });

      const menuItems = getStore('menuItems', appData.menuItems || []);
      if (!settled && o.status === 'cancelled' && !wasCancelled) {
        (o.items || []).forEach(it => {
          if (it.voided) return;
          const m = menuItems.find(x => x.id === it.menuId);
          if (m) m.orders = Math.max(0, (Number(m.orders) || 0) - (Number(it.qty) || 1));
        });
        setStore('menuItems', menuItems);
        if (typeof recalculatePendingPayment === 'function') recalculatePendingPayment(o.table);
      } else if (!settled && wasCancelled && o.status !== 'cancelled') {
        (o.items || []).forEach(it => {
          if (it.voided) return;
          const m = menuItems.find(x => x.id === it.menuId);
          if (m) m.orders = (Number(m.orders) || 0) + (Number(it.qty) || 1);
        });
        setStore('menuItems', menuItems);
        if (typeof recalculatePendingPayment === 'function') recalculatePendingPayment(o.table);
      }

      clearKitchenDetailDraft(o.id);
      toast(`Đã lưu cập nhật đơn ${o.id} (${statusLabel(o.status)})`);
      if (afterTarget === 'stay') {
        kitchenDetailPage();
      } else if (afterTarget && afterTarget !== 'board') {
        currentSelectedOrderId = afterTarget;
        const url = new URL(location.href);
        url.searchParams.set('id', afterTarget);
        history.replaceState({}, '', url);
        kitchenDetailPage();
      } else {
        setTimeout(() => { location.href = 'kitchen-board.html'; }, 300);
      }
    } catch (error) {
      Object.assign(o, old);
      b.disabled = false;
      b.textContent = origText;
      toast(`Không thể cập nhật: ${error.message}`, 'error');
    }
    return;
  }

  if (b.dataset.priorityOrder) {
    const orders = getStore('orders', appData.orders || []);
    const o = orders.find(x => x.id === b.dataset.priorityOrder);
    if (!o) return;
    if (isOrderSettledOrPaid(o)) {
      toast('Đơn thuộc phiên đã thanh toán nên không thể thay đổi ưu tiên.', 'info');
      return;
    }
    o.priority = !o.priority;
    o.updatedAt = new Date().toISOString();
    if (typeof updateOrderRemote === 'function') await updateOrderRemote(o).catch(console.warn);
    setStore('orders', orders, false, { tableCode: o.table });
    toast(o.priority ? `Đã ưu tiên đơn ${o.id}` : `Đã bỏ ưu tiên đơn ${o.id}`);
    kitchenDetailPage();
  }
});

bootPage(kitchenDetailPage);
