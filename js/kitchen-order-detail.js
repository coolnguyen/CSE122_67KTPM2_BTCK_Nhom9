// ==========================================================================
// js/kitchen-order-detail.js - Chi tiết đơn chế biến & Tích hoàn thành từng món (S08)
// ==========================================================================

let currentSelectedOrderId = new URLSearchParams(location.search).get('id')?.trim() || '';

function readKitchenDetailDraft(orderId) {
  if (typeof draftStore === 'undefined') return null;
  const raw = draftStore.get(`kdetail:${orderId}`, '');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeKitchenDetailDraft(orderId, patch) {
  if (typeof draftStore === 'undefined') return;
  const current = readKitchenDetailDraft(orderId) || {};
  draftStore.set(`kdetail:${orderId}`, JSON.stringify({ ...current, ...patch }));
}

function clearKitchenDetailDraft(orderId) {
  if (typeof draftStore !== 'undefined') draftStore.clear(`kdetail:${orderId}`);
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
  const doneCount = (o.items || []).filter(x => x.done).length;
  const totalGroups = (o.items || []).length;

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

  wrapper.innerHTML = `
    ${pageHead(
      `Chi tiết ${escapeHtml(o.id)}${o.priority ? ' · ⚡ ĐƠN ƯU TIÊN' : ''}`,
      `Bàn ${escapeHtml(o.table)} · ${(o.items || []).reduce((s, x) => s + Number(x.qty || 1), 0)} phần món`,
      `Gửi lúc ${escapeHtml(createdTimeLabel)} · Đã hoàn thành ${doneCount}/${totalGroups} nhóm món.`,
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
          ${badge(o.status)}
        </div>
        ${(o.items || []).map((x, n) => {
          const m = menuItems.find(i => i.id === x.menuId);
          return `
            <article class="prep-row" style="${x.done ? 'opacity:.74;background:var(--paper);' : ''}">
              <span>${n + 1}</span>
              <div>
                <h3>${x.qty} × ${escapeHtml(m?.name || x.name || x.menuId)} <small style="font-weight:500;">(~${m?.time || 12} phút)</small></h3>
                <p>${escapeHtml(x.note || 'Chế biến theo công thức tiêu chuẩn')}</p>
              </div>
              <label class="check">
                <input type="checkbox" data-prep-item-index="${n}" data-prep-order="${escapeHtml(o.id)}" ${x.done ? 'checked' : ''} ${['served', 'cancelled'].includes(o.status) ? 'disabled' : ''}>
                ${x.done ? 'Đã xong ✓' : 'Hoàn thành'}
              </label>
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
        <h2>${escapeHtml(waitText)}</h2>
        <label>
          Chuyển trạng thái
          <select id="order-status" data-order-id="${escapeHtml(o.id)}">
            ${['new', 'cooking', 'ready', 'served', 'cancelled'].map(s => `<option value="${s}" ${effectiveStatus === s ? 'selected' : ''}>${statusLabel(s)}</option>`).join('')}
          </select>
        </label>
        <label>
          Ghi chú nội bộ bếp / phục vụ
          <textarea id="kitchen-note" data-order-id="${escapeHtml(o.id)}" rows="3" maxlength="200" placeholder="Thông báo cho phục vụ hoặc ca sau (không ghi đè ghi chú của khách)...">${escapeHtml(effectiveKitchenNote)}</textarea>
        </label>
        <button type="button" class="button primary full" data-update-order="${escapeHtml(o.id)}" data-after="board">Lưu &amp; về bảng bếp</button>
        ${nextActiveOrder ? `<button type="button" class="button quiet full" data-update-order="${escapeHtml(o.id)}" data-after="${escapeHtml(nextActiveOrder.id)}">Lưu &amp; mở đơn kế (${escapeHtml(nextActiveOrder.id)})</button>` : ''}
        <button type="button" class="button quiet full" data-priority-order="${escapeHtml(o.id)}">
          ${o.priority ? '⚡ Bỏ đánh dấu ưu tiên' : '⚡ Đánh dấu ưu tiên'}
        </button>
      </aside>
    </div>
  `;
}

document.addEventListener('input', e => {
  if (e.target.id === 'kitchen-note') {
    const orderId = e.target.dataset.orderId || currentSelectedOrderId;
    const panel = e.target.closest('.order-panel');
    if (panel) panel.dataset.dirty = 'true';
    if (orderId) writeKitchenDetailDraft(orderId, { kitchenNote: e.target.value });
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
    if (!o || !Array.isArray(o.items) || !o.items[itemIdx]) return;

    o.items[itemIdx].done = e.target.checked;
    const allDone = o.items.every(item => item.done);
    const anyDone = o.items.some(item => item.done);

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
      await remoteWrite(() => updateOrderRemote(o), { silent: true });
    }
    kitchenDetailPage();
  }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.updateOrder) {
    const orderId = b.dataset.updateOrder;
    const afterTarget = b.dataset.after || 'board';
    const nextStatus = document.querySelector('#order-status')?.value;
    const nextKitchenNote = document.querySelector('#kitchen-note')?.value.trim() || '';

    const preOrders = getStore('orders', appData.orders || []);
    const preOrder = preOrders.find(x => x.id === orderId);
    if (!preOrder) return;

    if (nextStatus === 'cancelled' && preOrder.status !== 'cancelled') {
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
    o.status = nextStatus || o.status;
    o.kitchenNote = nextKitchenNote;
    o.updatedAt = new Date().toISOString();

    if (['ready', 'served'].includes(o.status) && Array.isArray(o.items)) {
      o.items.forEach(item => { item.done = true; });
    }
    if (['served', 'cancelled'].includes(o.status)) {
      o.wait = getOrderWait(o);
    }

    b.disabled = true;
    const origText = b.textContent;
    b.textContent = 'Đang lưu...';
    try {
      if (typeof updateOrderRemote === 'function') await updateOrderRemote(o);
      setStore('orders', orders, false, { tableCode: o.table });

      if (o.status === 'cancelled' && !wasCancelled) {
        const menuItems = getStore('menuItems', appData.menuItems || []);
        (o.items || []).forEach(it => {
          const m = menuItems.find(x => x.id === it.menuId);
          if (m) m.orders = Math.max(0, (Number(m.orders) || 0) - (Number(it.qty) || 1));
        });
        setStore('menuItems', menuItems);
        if (typeof recalculatePendingPayment === 'function') {
          recalculatePendingPayment(o.table);
        }
      }

      clearKitchenDetailDraft(o.id);
      toast(`Đã lưu cập nhật đơn ${o.id} (${statusLabel(o.status)})`);
      if (afterTarget && afterTarget !== 'board') {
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
    o.priority = !o.priority;
    o.updatedAt = new Date().toISOString();
    if (typeof updateOrderRemote === 'function') await remoteWrite(() => updateOrderRemote(o), { silent: true });
    setStore('orders', orders, false, { tableCode: o.table });
    toast(o.priority ? `Đã ưu tiên đơn ${o.id}` : `Đã bỏ ưu tiên đơn ${o.id}`);
    kitchenDetailPage();
  }
});

bootPage(kitchenDetailPage);
