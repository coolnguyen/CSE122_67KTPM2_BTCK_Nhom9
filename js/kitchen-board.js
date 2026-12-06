// ==========================================================================
// js/kitchen-board.js - Bảng điều phối Bếp thời gian thực (S07)
// ==========================================================================

const KITCHEN_SEARCH_KEY = 'menumind:kitchenSearch';
const KITCHEN_STATION_KEY = 'menumind:kitchenStation';
let selectedAllDayDishId = '';
let showAllCompleted = false;
let currentVisibleActiveIds = [];

function getKitchenFilterState() {
  return {
    limit: sessionStorage.getItem('menumind:kitchenLimit') || 'all',
    statusFilter: sessionStorage.getItem('menumind:kitchenStatusFilter') || 'all',
    stationFilter: sessionStorage.getItem(KITCHEN_STATION_KEY) || 'all',
    q: sessionStorage.getItem(KITCHEN_SEARCH_KEY) || ''
  };
}

function getStationForCategory(category) {
  const cat = String(category || '');
  if (cat === 'Đồ uống' || cat === 'Tráng miệng') return 'bar';
  if (cat === 'Khai vị' || cat === 'Món chay') return 'cold-veg';
  return 'hot';
}

function buildKitchenAllDaySummary(orders, menuItems) {
  const map = new Map();
  (Array.isArray(orders) ? orders : []).forEach(o => {
    if (!o || !['new', 'cooking'].includes(o.status)) return;
    (o.items || []).forEach(line => {
      if (line.done || line.voided) return;
      const m = (menuItems || []).find(i => i.id === line.menuId);
      const qty = Math.max(1, Number(line.qty) || 1);
      const cur = map.get(line.menuId) || {
        menuId: line.menuId,
        name: m?.name || line.name || line.menuId,
        emoji: m?.emoji || '🍳',
        qty: 0,
        orderCount: 0,
        orderIds: new Set()
      };
      cur.qty += qty;
      cur.orderIds.add(o.id);
      cur.orderCount = cur.orderIds.size;
      map.set(line.menuId, cur);
    });
  });
  return Array.from(map.values())
    .map(({ orderIds, ...rest }) => rest)
    .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name, 'vi'));
}
window.buildKitchenAllDaySummary = buildKitchenAllDaySummary;

function toggleBoardItemTick(orderId, itemIdx) {
  const orders = getStore('orders', appData.orders || []);
  const o = orders.find(x => x.id === orderId);
  if (!o || !Array.isArray(o.items) || !o.items[itemIdx] || ['served', 'cancelled'].includes(o.status)) {
    return null;
  }
  const prevSnapshot = {
    status: o.status,
    wait: o.wait,
    itemsDone: o.items.map(it => Boolean(it.done))
  };
  o.items[itemIdx].done = !o.items[itemIdx].done;
  const activeItems = o.items.filter(it => !it.voided);
  const allDone = activeItems.length > 0 && activeItems.every(it => it.done);
  const anyDone = activeItems.some(it => it.done);

  if (allDone && ['new', 'cooking'].includes(o.status)) {
    o.status = 'ready';
  } else if (anyDone && o.status === 'new') {
    o.status = 'cooking';
  }
  o.updatedAt = new Date().toISOString();
  setStore('orders', orders, false, { tableCode: o.table });
  if (typeof updateOrderRemote === 'function') updateOrderRemote(o).catch(console.warn);
  return { order: o, prevSnapshot };
}
window.toggleBoardItemTick = toggleBoardItemTick;

function orderCard(o, activeIdx = -1) {
  const done = ['served', 'cancelled'].includes(o.status);
  const parsed = parseOrderDate(o.createdAt);
  const time = parsed
    ? parsed.date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    : o.createdAt;
  const liveWait = getOrderWait(o);
  const threshold = typeof getAlertThreshold === 'function' ? getAlertThreshold() : 15;
  const alertsOn = typeof isLateAlertEnabled === 'function' ? isLateAlertEnabled() : true;
  const isLate = alertsOn && liveWait >= threshold && !done;
  const waitText = typeof formatOrderWaitLabel === 'function' ? formatOrderWaitLabel(o) : `${liveWait} phút chờ`;
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const activeLines = (o.items || []).filter(x => !x.voided);
  const doneItemsCount = activeLines.filter(x => x.done).length;
  const totalItemsGroup = activeLines.length;

  const hasSelectedDish = selectedAllDayDishId
    ? activeLines.some(x => x.menuId === selectedAllDayDishId && !x.done)
    : false;
  const highlightClass = !done && selectedAllDayDishId
    ? (hasSelectedDish ? 'is-dish-highlighted' : 'is-dish-dimmed')
    : '';
  const shortcutNum = !done && activeIdx >= 0 && activeIdx < 9 ? activeIdx + 1 : null;
  const canStepBack = o.status === 'cooking' || o.status === 'ready';

  return `
    <article class="kitchen-card ${o.priority && !done ? 'priority' : ''} ${done ? 'completed' : ''} ${highlightClass}">
      <header>
        <div>
          <strong>${shortcutNum ? `<kbd class="kds-num">${shortcutNum}</kbd> ` : ''}Bàn ${escapeHtml(o.table)}</strong>
          <span>${escapeHtml(o.id)} · ${escapeHtml(time)} · Xong ${doneItemsCount}/${totalItemsGroup} món</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${o.priority && !done ? '<span class="priority-mark">⚡ Ưu tiên</span>' : ''}
          ${badge(o.status)}
        </div>
      </header>
      <ul class="kds-items-list">
        ${(o.items || []).map((x, idx) => {
          const m = menuItems.find(i => i.id === x.menuId);
          const dishName = m?.name || x.name || x.menuId;
          const noteSpan = x.note ? ` <small style="color:var(--muted);">(${escapeHtml(x.note)})</small>` : '';
          if (x.voided) {
            return `<li class="kds-item-voided"><s><b>${x.qty}×</b> ${escapeHtml(dishName)}</s> <small>(Đã hủy món)</small></li>`;
          }
          if (done) {
            return `<li><span style="color:var(--leaf);font-weight:800;">${x.done ? '✓ ' : ''}</span><b>${x.qty}×</b> ${escapeHtml(dishName)}${noteSpan}</li>`;
          }
          return `
            <li>
              <button type="button" class="kds-item-tick ${x.done ? 'is-done' : ''}" data-board-tick="${escapeHtml(o.id)}" data-item-idx="${idx}" aria-pressed="${x.done ? 'true' : 'false'}">
                <span class="kds-check-box" aria-hidden="true">${x.done ? '✓' : ''}</span>
                <span><b>${x.qty}×</b> ${escapeHtml(dishName)}${noteSpan}</span>
              </button>
            </li>
          `;
        }).join('')}
      </ul>
      ${o.note ? `<p class="order-note"><strong>Khách lưu ý:</strong> ${escapeHtml(o.note)}</p>` : ''}
      ${o.kitchenNote ? `<p class="order-note kitchen-internal"><strong>Nội bộ bếp:</strong> ${escapeHtml(o.kitchenNote)}</p>` : ''}
      <footer>
        <span class="wait ${isLate ? 'late' : ''}" data-live-wait-order="${escapeHtml(o.id)}">${escapeHtml(waitText)}${isLate ? ' · Trễ' : ''}</span>
        <div class="kds-card-actions">
          ${!done ? `<button type="button" class="icon-button" data-toggle-priority="${escapeHtml(o.id)}" title="${o.priority ? 'Bỏ ưu tiên' : 'Đánh dấu ưu tiên'}" aria-label="${o.priority ? 'Bỏ ưu tiên' : 'Đánh dấu ưu tiên'} đơn ${escapeHtml(o.id)} Bàn ${escapeHtml(o.table)}">⚡</button>` : ''}
          ${canStepBack ? `<button type="button" class="icon-button" data-order-prev="${escapeHtml(o.id)}" title="Lùi trạng thái" aria-label="Lùi trạng thái đơn ${escapeHtml(o.id)}">↺</button>` : ''}
          <a class="icon-button" href="kitchen-order-detail.html?id=${encodeURIComponent(o.id)}" title="Chi tiết &amp; hủy món" aria-label="Xem chi tiết đơn ${escapeHtml(o.id)} Bàn ${escapeHtml(o.table)}">⋯</a>
          <button type="button" class="button small primary" data-order-next="${escapeHtml(o.id)}" ${done ? 'disabled' : ''}>
            ${o.status === 'new' ? 'Nhận nấu' : o.status === 'cooking' ? 'Báo xong món' : o.status === 'ready' ? 'Đã giao bàn' : statusLabel(o.status)}
          </button>
        </div>
      </footer>
    </article>
  `;
}

function orderMatchesStation(order, stationFilter, menuItems) {
  if (!stationFilter || stationFilter === 'all') return true;
  return (order.items || []).some(it => {
    if (it.voided) return false;
    const m = menuItems.find(x => x.id === it.menuId);
    return getStationForCategory(m?.category) === stationFilter;
  });
}

function kitchenBoardPageV2() {
  const orders = getStore('orders', appData.orders || []);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const rank = { new: 0, cooking: 1, ready: 2, served: 3, cancelled: 4 };
  const sorted = [...orders].sort((a, b) => {
    const aDone = ['served', 'cancelled'].includes(a.status);
    const bDone = ['served', 'cancelled'].includes(b.status);
    if (aDone !== bDone) return Number(aDone) - Number(bDone);
    if (!aDone && a.priority !== b.priority) return Number(b.priority) - Number(a.priority);
    if ((rank[a.status] ?? 9) !== (rank[b.status] ?? 9)) return (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
    return getOrderWait(b) - getOrderWait(a);
  });

  const { limit, statusFilter, stationFilter, q } = getKitchenFilterState();

  const activeAll = sorted.filter(o => !['served', 'cancelled'].includes(o.status));
  const filteredActive = activeAll.filter(o => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (!orderMatchesStation(o, stationFilter, menuItems)) return false;
    if (q) {
      const dishNames = (o.items || []).map(it => menuItems.find(x => x.id === it.menuId)?.name || it.name || '').join(' ');
      const hay = `${o.id} Bàn ${o.table} ${o.note || ''} ${o.kitchenNote || ''} ${dishNames}`;
      if (typeof matchesSearchText === 'function' ? !matchesSearchText(hay, q) : !hay.toLowerCase().includes(q.toLowerCase())) {
        return false;
      }
    }
    return true;
  });

  const visibleActive = limit === 'all' ? filteredActive : filteredActive.slice(0, Number(limit));
  currentVisibleActiveIds = visibleActive.map(o => o.id);
  const hiddenActiveCount = Math.max(0, activeAll.length - visibleActive.length);
  const completedAll = sorted.filter(o => ['served', 'cancelled'].includes(o.status));
  const completed = showAllCompleted ? completedAll : completedAll.slice(0, 6);

  const avgWait = activeAll.length
    ? Math.round(activeAll.reduce((sum, o) => sum + getOrderWait(o), 0) / activeAll.length)
    : 0;

  const newCount = orders.filter(o => o.status === 'new').length;
  const cookingCount = orders.filter(o => o.status === 'cooking').length;
  const readyCount = orders.filter(o => o.status === 'ready').length;
  const stationNewCount = orders.filter(o => o.status === 'new' && orderMatchesStation(o, stationFilter, menuItems)).length;
  const stationReadyCount = orders.filter(o => o.status === 'ready' && orderMatchesStation(o, stationFilter, menuItems)).length;
  const muted = typeof isSoundMuted === 'function' ? isSoundMuted() : false;

  const allDay = buildKitchenAllDaySummary(orders, menuItems);
  if (selectedAllDayDishId && !allDay.some(d => d.menuId === selectedAllDayDishId)) {
    selectedAllDayDishId = '';
  }

  const allDayHtml = allDay.length
    ? `
      <section id="kitchen-allday-bar" class="kitchen-allday-bar" aria-label="Tổng hợp món cần chế biến (All-Day)">
        <span class="allday-title">🔥 Gom món đang nấu:</span>
        <div class="allday-chips">
          ${allDay.slice(0, 12).map(d => `
            <button type="button" class="allday-chip ${selectedAllDayDishId === d.menuId ? 'active' : ''}" data-allday-dish="${escapeHtml(d.menuId)}" aria-pressed="${selectedAllDayDishId === d.menuId ? 'true' : 'false'}">
              <b>${d.qty}×</b> ${escapeHtml(d.name)} <small>(${d.orderCount} đơn)</small>
            </button>
          `).join('')}
          ${selectedAllDayDishId ? `<button type="button" class="link-button" data-action="clear-allday">Bỏ lọc món</button>` : ''}
        </div>
      </section>
    `
    : '';

  const filterBanner = hiddenActiveCount > 0
    ? `<div class="notice-banner warning" role="status">
         <div>
           <strong>Đang ẩn ${hiddenActiveCount} đơn hoạt động khác do bộ lọc hiện tại</strong>
           <p>Tổng cộng có ${activeAll.length} đơn đang chờ chế biến/phục vụ trên toàn bếp.</p>
         </div>
         <button type="button" class="button small primary" data-action="reset-kitchen-filters">Hiển thị tất cả (${activeAll.length})</button>
       </div>`
    : '';

  if (typeof registerPageShortcuts === 'function') {
    registerPageShortcuts([
      { keys: '1 – 9', desc: 'Đẩy trạng thái nhanh cho thẻ đơn số 1–9 (có Hoàn tác)' },
      { keys: 'Shift + 1 – 9', desc: 'Bật / Tắt gắn cờ ưu tiên cho thẻ đơn số 1–9' },
      { keys: 'M', desc: 'Bật / Tắt tiếng chuông báo đơn mới' },
      { keys: 'A / N / C / R', desc: 'Lọc nhanh: Tất cả / Mới nhận / Đang nấu / Chờ phục vụ' },
      { keys: '/', desc: 'Tìm nhanh mã đơn, số bàn hoặc tên món' }
    ]);
  }

  const wrapper = document.querySelector('#kitchen-board-wrapper');
  if (!wrapper) return;

  // Tách khung thanh tìm kiếm cố định để không bao giờ mất con trỏ hoặc bộ gõ tiếng Việt IME khi tìm kiếm
  if (!wrapper.querySelector('#kitchen-board-toolbar')) {
    wrapper.innerHTML = `
      <div id="kitchen-board-head"></div>
      <section class="kitchen-filter-toolbar" id="kitchen-board-toolbar" aria-label="Tìm kiếm và lọc trạm bếp">
        <label class="search-field" style="flex:1 1 220px;">
          <span class="sr-only">Tìm đơn theo bàn, mã hoặc món</span>
          <span aria-hidden="true">⌕</span>
          <input id="kitchen-search" data-primary-search="1" type="search" value="${escapeHtml(q)}" placeholder="Tìm bàn (vd: A02), mã đơn, tên món... (nhấn /)" autocomplete="off">
        </label>
        <label class="compact-field">Trạng thái
          <select id="kitchen-status-filter">
            <option value="all">Tất cả</option>
            <option value="new">Mới nhận</option>
            <option value="cooking">Đang nấu</option>
            <option value="ready">Chờ phục vụ</option>
          </select>
        </label>
        <label class="compact-field">Trạm bếp
          <select id="kitchen-station-filter">
            <option value="all">Tất cả trạm</option>
            <option value="hot">🔥 Bếp nóng (Món chính)</option>
            <option value="cold-veg">🥗 Khai vị &amp; Chay</option>
            <option value="bar">🍹 Quầy đồ uống &amp; Tráng miệng</option>
          </select>
        </label>
        <label class="compact-field">Hiển thị
          <select id="kitchen-limit">
            <option value="3">3 đơn</option>
            <option value="6">6 đơn</option>
            <option value="all">Tất cả</option>
          </select>
        </label>
      </section>
      <div id="kitchen-board-body"></div>
    `;
  }

  const headHost = wrapper.querySelector('#kitchen-board-head');
  if (headHost) {
    const scopeSuffix = stationFilter !== 'all' ? ' (trạm lọc)' : '';
    headHost.innerHTML = `
      ${pageHead(
        'Hàng đợi trực tiếp · Thời gian thực',
        'Bảng điều phối bếp',
        'Tích trực tiếp từng món trên thẻ, gom món nấu hàng loạt hoặc bấm phím 1–9 (Shift+1–9 để ưu tiên).',
        `<button type="button" id="kitchen-mute-btn" class="button quiet" data-action="toggle-sound" aria-pressed="${muted ? 'true' : 'false'}" title="Bật/Tắt chuông báo đơn mới (Phím M)">${muted ? '🔇 Đang tắt chuông' : '🔔 Chuông bật'}</button>
        ${stationNewCount > 0 ? `<button type="button" class="button primary" data-action="batch-accept-new">✓ Nhận nấu${scopeSuffix} (${stationNewCount})</button>` : ''}
        ${stationReadyCount > 0 ? `<button type="button" class="button quiet" data-action="batch-serve-ready">🍽️ Giao bàn${scopeSuffix} (${stationReadyCount})</button>` : ''}
        <button type="button" class="button quiet" data-action="refresh-board">↻ Làm mới</button>`
      )}
      <section class="metric-strip">
        <div><span>Chưa thực hiện</span><strong>${newCount}</strong></div>
        <div><span>Đang chế biến</span><strong>${cookingCount}</strong></div>
        <div><span>Chờ phục vụ</span><strong>${readyCount}</strong></div>
        <div><span>Chờ trung bình</span><strong data-live-avg-wait="1">${avgWait} phút</strong></div>
      </section>
    `;
  }

  // Đồng bộ giá trị các điều khiển thanh công cụ mà không thay thế nút input đang nhập liệu
  const searchEl = wrapper.querySelector('#kitchen-search');
  if (searchEl && document.activeElement !== searchEl) searchEl.value = q;
  const statusSel = wrapper.querySelector('#kitchen-status-filter');
  if (statusSel) {
    const opts = statusSel.options;
    if (opts && opts.length >= 4) {
      opts[0].textContent = `Tất cả (${activeAll.length})`;
      opts[1].textContent = `Mới nhận (${newCount})`;
      opts[2].textContent = `Đang nấu (${cookingCount})`;
      opts[3].textContent = `Chờ phục vụ (${readyCount})`;
    }
    statusSel.value = statusFilter;
  }
  const stationSel = wrapper.querySelector('#kitchen-station-filter');
  if (stationSel) stationSel.value = stationFilter;
  const limitSel = wrapper.querySelector('#kitchen-limit');
  if (limitSel) limitSel.value = limit;

  const bodyHost = wrapper.querySelector('#kitchen-board-body');
  if (bodyHost) {
    bodyHost.innerHTML = `
      ${allDayHtml}
      ${filterBanner}
      <section class="queue-section">
        <div class="section-title compact">
          <div>
            <p class="kicker">Cần xử lý trước · Nhấn phím 1–9 để đẩy nhanh, Shift+1–9 để ưu tiên</p>
            <h2>Đơn đang hoạt động · ${visibleActive.length}/${activeAll.length}</h2>
          </div>
        </div>
        <div class="board kitchen-queue-grid">
          ${visibleActive.length
            ? visibleActive.map((o, idx) => orderCard(o, idx)).join('')
            : emptyState(
                'Không có đơn phù hợp bộ lọc',
                activeAll.length > 0
                  ? `Hiện vẫn còn ${activeAll.length} đơn đang hoạt động ở trạng thái hoặc trạm khác.`
                  : 'Tất cả đơn trong bếp đã được xử lý hoàn tất.',
                activeAll.length > 0
                  ? '<button type="button" class="button primary" data-action="reset-kitchen-filters">Hiển thị tất cả đơn</button>'
                  : ''
              )}
        </div>
      </section>
      <section class="queue-section completed-queue">
        <div class="section-title compact">
          <div>
            <p class="kicker">Lịch sử gần đây</p>
            <h2>Đơn đã hoàn tất · ${completed.length}/${completedAll.length}</h2>
          </div>
          ${completedAll.length > 6 ? `<button type="button" class="button small quiet" data-action="toggle-completed">${showAllCompleted ? 'Thu gọn (6 gần nhất)' : `Xem tất cả (${completedAll.length})`}</button>` : ''}
        </div>
        <div class="kitchen-queue-grid">
          ${completed.length ? completed.map(o => orderCard(o, -1)).join('') : emptyState('Chưa có đơn hoàn tất', 'Đơn đã phục vụ sẽ được chuyển xuống khu vực này.')}
        </div>
      </section>
    `;
  }
}

async function bumpOrderWithUndo(orderId, direction = 'next', btn = null) {
  const run = async () => {
    const orders = getStore('orders', appData.orders || []);
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    const nextMap = { new: 'cooking', cooking: 'ready', ready: 'served' };
    const prevMap = { cooking: 'new', ready: 'cooking' };
    const targetStatus = direction === 'prev' ? prevMap[o.status] : nextMap[o.status];
    if (!targetStatus) return;

    const snapshot = {
      status: o.status,
      wait: o.wait,
      itemsDone: (o.items || []).map(it => Boolean(it.done))
    };

    o.status = targetStatus;
    o.updatedAt = new Date().toISOString();

    if (['ready', 'served'].includes(o.status) && Array.isArray(o.items)) {
      o.items.forEach(item => { if (!item.voided) item.done = true; });
    }
    if (o.status === 'served') {
      o.wait = getOrderWait(o);
    }

    try {
      if (typeof updateOrderRemote === 'function') await updateOrderRemote(o).catch(console.warn);
      setStore('orders', orders, false, { tableCode: o.table });
      kitchenBoardPageV2();
      const msg = `Đơn ${o.id} (Bàn ${o.table}) → ${statusLabel(o.status)}`;
      if (typeof announceSR === 'function') announceSR(msg);
      toast(msg, {
        tone: 'success',
        duration: 6000,
        actionLabel: 'Hoàn tác',
        onAction: () => {
          const fresh = getStore('orders', appData.orders || []);
          const target = fresh.find(x => x.id === orderId);
          if (!target) return;
          target.status = snapshot.status;
          target.wait = snapshot.wait;
          if (Array.isArray(target.items)) {
            target.items.forEach((it, idx) => { it.done = Boolean(snapshot.itemsDone[idx]); });
          }
          target.updatedAt = new Date().toISOString();
          setStore('orders', fresh, false, { tableCode: target.table });
          if (typeof updateOrderRemote === 'function') updateOrderRemote(target).catch(console.warn);
          kitchenBoardPageV2();
          toast(`Đã hoàn tác đơn ${target.id} về ${statusLabel(target.status)}`, 'info');
        }
      });
    } catch (error) {
      o.status = snapshot.status;
      toast(`Không thể cập nhật: ${error.message}`, 'error');
    }
  };
  if (btn && typeof withBusyAction === 'function') await withBusyAction(btn, run);
  else await run();
}

async function toggleOrderPriority(orderId, btn = null) {
  const run = async () => {
    const orders = getStore('orders', appData.orders || []);
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    o.priority = !o.priority;
    o.updatedAt = new Date().toISOString();
    setStore('orders', orders, false, { tableCode: o.table });
    if (typeof updateOrderRemote === 'function') await updateOrderRemote(o).catch(console.warn);
    kitchenBoardPageV2();
    if (btn) document.querySelector(`[data-toggle-priority="${orderId}"]`)?.focus?.();
    toast(o.priority ? `Đã gắn cờ ưu tiên đơn ${o.id} (Bàn ${o.table})` : `Đã bỏ ưu tiên đơn ${o.id}`);
  };
  if (btn && typeof withBusyAction === 'function') await withBusyAction(btn, run);
  else await run();
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.alldayDish) {
    selectedAllDayDishId = selectedAllDayDishId === b.dataset.alldayDish ? '' : b.dataset.alldayDish;
    kitchenBoardPageV2();
    return;
  }

  if (b.dataset.action === 'clear-allday') {
    selectedAllDayDishId = '';
    kitchenBoardPageV2();
    return;
  }

  if (b.dataset.action === 'toggle-completed') {
    showAllCompleted = !showAllCompleted;
    kitchenBoardPageV2();
    return;
  }

  if (b.dataset.action === 'toggle-sound') {
    const muted = typeof toggleSoundMuted === 'function' ? toggleSoundMuted() : false;
    kitchenBoardPageV2();
    toast(muted ? 'Đã tắt chuông báo bếp' : 'Đã bật chuông báo đơn mới', 'info');
    if (!muted && typeof playNotificationChime === 'function') playNotificationChime('order');
    return;
  }

  if (b.dataset.action === 'batch-accept-new') {
    const run = async () => {
      const orders = getStore('orders', appData.orders || []);
      const menuItems = getStore('menuItems', appData.menuItems || []);
      const { stationFilter } = getKitchenFilterState();
      const targets = orders.filter(o => o.status === 'new' && orderMatchesStation(o, stationFilter, menuItems));
      if (!targets.length) return;
      const snapshots = targets.map(o => ({ id: o.id, status: o.status }));
      targets.forEach(o => {
        o.status = 'cooking';
        o.updatedAt = new Date().toISOString();
        if (typeof updateOrderRemote === 'function') updateOrderRemote(o).catch(console.warn);
      });
      setStore('orders', orders);
      kitchenBoardPageV2();
      const tablesText = targets.map(o => o.table).join(', ');
      if (typeof announceSR === 'function') announceSR(`Đã nhận nấu ${targets.length} đơn cho các bàn ${tablesText}`);
      toast(`Đã nhận nấu hàng loạt ${targets.length} đơn mới (Bàn ${tablesText})`, {
        tone: 'success',
        duration: 6000,
        actionLabel: 'Hoàn tác',
        onAction: () => {
          const fresh = getStore('orders', appData.orders || []);
          snapshots.forEach(s => {
            const item = fresh.find(x => x.id === s.id);
            if (item) {
              item.status = s.status;
              item.updatedAt = new Date().toISOString();
              if (typeof updateOrderRemote === 'function') updateOrderRemote(item).catch(console.warn);
            }
          });
          setStore('orders', fresh);
          kitchenBoardPageV2();
          toast('Đã hoàn tác thao tác nhận nấu hàng loạt', 'info');
        }
      });
    };
    if (typeof withBusyAction === 'function') await withBusyAction(b, run);
    else await run();
    return;
  }

  if (b.dataset.action === 'batch-serve-ready') {
    const run = async () => {
      const orders = getStore('orders', appData.orders || []);
      const menuItems = getStore('menuItems', appData.menuItems || []);
      const { stationFilter } = getKitchenFilterState();
      const targets = orders.filter(o => o.status === 'ready' && orderMatchesStation(o, stationFilter, menuItems));
      if (!targets.length) return;
      const snapshots = targets.map(o => ({ id: o.id, status: o.status, wait: o.wait }));
      targets.forEach(o => {
        o.status = 'served';
        o.wait = getOrderWait(o);
        o.updatedAt = new Date().toISOString();
        if (typeof updateOrderRemote === 'function') updateOrderRemote(o).catch(console.warn);
      });
      setStore('orders', orders);
      kitchenBoardPageV2();
      toast(`Đã xác nhận giao bàn ${targets.length} đơn Chờ phục vụ`, {
        tone: 'success',
        duration: 6000,
        actionLabel: 'Hoàn tác',
        onAction: () => {
          const fresh = getStore('orders', appData.orders || []);
          snapshots.forEach(s => {
            const item = fresh.find(x => x.id === s.id);
            if (item) {
              item.status = s.status;
              item.wait = s.wait;
              item.updatedAt = new Date().toISOString();
              if (typeof updateOrderRemote === 'function') updateOrderRemote(item).catch(console.warn);
            }
          });
          setStore('orders', fresh);
          kitchenBoardPageV2();
          toast('Đã hoàn tác thao tác giao bàn hàng loạt', 'info');
        }
      });
    };
    if (typeof withBusyAction === 'function') await withBusyAction(b, run);
    else await run();
    return;
  }

  if (b.dataset.boardTick) {
    const orderId = b.dataset.boardTick;
    const idx = Number(b.dataset.itemIdx);
    const res = toggleBoardItemTick(orderId, idx);
    if (res) {
      kitchenBoardPageV2();
      const refocus = document.querySelector(`[data-board-tick="${orderId}"][data-item-idx="${idx}"]`);
      refocus?.focus?.();
      if (res.order.status !== res.prevSnapshot.status) {
        const msg = `Đơn ${res.order.id} (Bàn ${res.order.table}) tự động chuyển → ${statusLabel(res.order.status)}`;
        toast(msg, {
          tone: 'success',
          duration: 6000,
          actionLabel: 'Hoàn tác',
          onAction: () => {
            const fresh = getStore('orders', appData.orders || []);
            const t = fresh.find(x => x.id === orderId);
            if (!t) return;
            t.status = res.prevSnapshot.status;
            t.wait = res.prevSnapshot.wait;
            (t.items || []).forEach((it, i) => { it.done = Boolean(res.prevSnapshot.itemsDone[i]); });
            t.updatedAt = new Date().toISOString();
            setStore('orders', fresh, false, { tableCode: t.table });
            if (typeof updateOrderRemote === 'function') updateOrderRemote(t).catch(console.warn);
            kitchenBoardPageV2();
          }
        });
      }
    }
    return;
  }

  if (b.dataset.action === 'reset-kitchen-filters') {
    sessionStorage.setItem('menumind:kitchenLimit', 'all');
    sessionStorage.setItem('menumind:kitchenStatusFilter', 'all');
    sessionStorage.setItem(KITCHEN_STATION_KEY, 'all');
    sessionStorage.setItem(KITCHEN_SEARCH_KEY, '');
    selectedAllDayDishId = '';
    kitchenBoardPageV2();
    return;
  }

  if (b.dataset.action === 'refresh-board') {
    b.disabled = true;
    refreshAppDataFromStorage();
    kitchenBoardPageV2();
    toast('Đã đồng bộ hàng đợi bếp mới nhất');
    return;
  }

  if (b.dataset.togglePriority) {
    await toggleOrderPriority(b.dataset.togglePriority, b);
    return;
  }

  if (b.dataset.orderPrev) {
    await bumpOrderWithUndo(b.dataset.orderPrev, 'prev', b);
    return;
  }

  if (b.dataset.orderNext) {
    await bumpOrderWithUndo(b.dataset.orderNext, 'next', b);
  }
});

const debouncedKitchenSearch = typeof debounce === 'function'
  ? debounce(val => {
      sessionStorage.setItem(KITCHEN_SEARCH_KEY, String(val || '').trim());
      kitchenBoardPageV2();
    }, 180)
  : val => {
      sessionStorage.setItem(KITCHEN_SEARCH_KEY, String(val || '').trim());
      kitchenBoardPageV2();
    };

document.addEventListener('input', e => {
  if (e.target.id === 'kitchen-search') {
    debouncedKitchenSearch(e.target.value);
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'kitchen-limit') {
    sessionStorage.setItem('menumind:kitchenLimit', e.target.value);
    kitchenBoardPageV2();
  }
  if (e.target.id === 'kitchen-status-filter') {
    sessionStorage.setItem('menumind:kitchenStatusFilter', e.target.value);
    kitchenBoardPageV2();
  }
  if (e.target.id === 'kitchen-station-filter') {
    sessionStorage.setItem(KITCHEN_STATION_KEY, e.target.value);
    kitchenBoardPageV2();
  }
});

document.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (typeof isTypingTarget === 'function' && isTypingTarget(e.target)) return;
  if (document.querySelector('dialog[open]')) return;

  const key = String(e.key || '');
  const digitCodeMatch = /^Digit([1-9])$/.exec(String(e.code || ''));
  if (e.shiftKey && digitCodeMatch) {
    const targetId = currentVisibleActiveIds[Number(digitCodeMatch[1]) - 1];
    if (targetId) {
      e.preventDefault();
      toggleOrderPriority(targetId);
    }
    return;
  }
  if (!e.shiftKey && /^[1-9]$/.test(key)) {
    const targetId = currentVisibleActiveIds[Number(key) - 1];
    if (targetId) {
      e.preventDefault();
      bumpOrderWithUndo(targetId, 'next');
    }
    return;
  }
  const lower = key.toLowerCase();
  if (lower === 'm') {
    e.preventDefault();
    const muted = typeof toggleSoundMuted === 'function' ? toggleSoundMuted() : false;
    kitchenBoardPageV2();
    toast(muted ? 'Đã tắt chuông báo bếp' : 'Đã bật chuông báo đơn mới', 'info');
    return;
  }
  const filterMap = { a: 'all', n: 'new', c: 'cooking', r: 'ready' };
  if (filterMap[lower]) {
    e.preventDefault();
    sessionStorage.setItem('menumind:kitchenStatusFilter', filterMap[lower]);
    kitchenBoardPageV2();
  }
});

bootPage(kitchenBoardPageV2);
