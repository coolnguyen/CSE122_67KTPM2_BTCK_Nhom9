// ==========================================================================
// js/index.js - Trang chủ MenuMind: Nhịp phục vụ & Chọn bàn QR thời gian thực
// ==========================================================================

const HOME_ZONE_KEY = 'menumind:homeZone';
let homeZoneFilter = (() => {
  try { return sessionStorage.getItem(HOME_ZONE_KEY) || 'Tất cả'; } catch { return 'Tất cả'; }
})();

function renderReturningDinerBanner(tables) {
  const host = document.querySelector('#returning-diner-banner');
  if (!host) return;
  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : true;
  if (browseOnly) {
    host.innerHTML = '';
    return;
  }
  const table = typeof getActiveTable === 'function' ? getActiveTable() : '';
  const tObj = tables.find(t => t.id === table);
  if (!table || !tObj || tObj.status === 'cleaning') {
    host.innerHTML = '';
    return;
  }
  const cartQty = typeof reconcileTableCart === 'function' ? reconcileTableCart(table).totalQty : 0;
  const activeOrders = typeof getSessionOrders === 'function'
    ? getSessionOrders(table).filter(o => o.status !== 'cancelled')
    : [];
  const summaryParts = [];
  if (cartQty > 0) summaryParts.push(`${cartQty} món trong giỏ`);
  if (activeOrders.length > 0) summaryParts.push(`${activeOrders.length} lượt đã gửi bếp`);
  const summaryText = summaryParts.length ? summaryParts.join(' · ') : `Khu vực ${tObj.zone} · Sẵn sàng gọi món`;

  host.innerHTML = `
    <div class="notice-banner info" style="margin-block-end:18px;" role="status">
      <div>
        <strong>Bạn đang kết nối Bàn ${escapeHtml(table)}</strong>
        <p>${escapeHtml(summaryText)}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a class="button small primary" href="pages/diner-menu.html">Tiếp tục gọi món</a>
        ${cartQty > 0 ? `<a class="button small quiet" href="pages/diner-table-order.html">Giỏ món (${cartQty})</a>` : ''}
        ${activeOrders.length > 0 ? `<a class="button small quiet" href="pages/diner-order-status.html">Theo dõi đơn</a>` : ''}
      </div>
    </div>
  `;
}

function homePage() {
  const tables = getStore('tables', appData.tables || []);
  const orders = getStore('orders', appData.orders || []);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const payments = getStore('payments', appData.payments || []);

  renderReturningDinerBanner(tables);

  // 1. Cập nhật Hero Quick Facts & Service Pulse theo ngôn ngữ thân thiện với thực khách
  const activeOrders = orders.filter(o => ['new', 'cooking', 'ready'].includes(o.status));
  const estMinutes = Math.min(28, Math.max(10, 10 + activeOrders.length * 2));
  const availableItems = menuItems.filter(m => m.available);
  const mainDishes = availableItems.filter(m => m.category === 'Món chính');
  const topDish = [...(mainDishes.length ? mainDishes : availableItems)]
    .sort((a, b) => (b.orders || 0) - (a.orders || 0))[0];

  const factTables = document.querySelector('#hero-fact-tables');
  const factDishes = document.querySelector('#hero-fact-dishes');
  const factEta = document.querySelector('#hero-fact-eta');
  const kitchenStatus = document.querySelector('#hero-kitchen-status');
  const kitchenDetail = document.querySelector('#hero-kitchen-detail');
  const topDishEl = document.querySelector('#hero-top-dish');
  const topDishLink = document.querySelector('#hero-top-dish-link');
  const topEmojiEl = document.querySelector('#hero-top-emoji');

  if (factTables) factTables.textContent = `${tables.length} bàn`;
  if (factDishes) factDishes.textContent = `${availableItems.length} món`;
  if (factEta) factEta.textContent = `~${estMinutes} phút`;
  if (kitchenStatus) {
    kitchenStatus.textContent = activeOrders.length >= 6 ? 'Bếp đang cao điểm' : 'Bếp sẵn sàng phục vụ';
  }
  if (kitchenDetail) {
    kitchenDetail.textContent = `Dự kiến ra món khoảng ${estMinutes} phút · ${activeOrders.length} đơn đang chế biến`;
  }
  if (topDish) {
    if (topDishEl) topDishEl.textContent = `${topDish.name} · ★ ${topDish.rating}`;
    if (topEmojiEl) topEmojiEl.textContent = topDish.emoji || '🍽️';
    if (topDishLink) topDishLink.setAttribute('href', `pages/diner-dish-detail.html?id=${encodeURIComponent(topDish.id)}`);
  }

  // 2. Cập nhật chỉ số bàn thời gian thực
  const availCount = document.querySelector('#home-avail-count');
  const occCount = document.querySelector('#home-occ-count');
  const activeOrdersEl = document.querySelector('#home-active-orders');
  const cleanCount = document.querySelector('#home-clean-count');

  if (availCount) availCount.textContent = tables.filter(t => t.status === 'available').length;
  if (occCount) occCount.textContent = tables.filter(t => t.status === 'occupied').length;
  if (activeOrdersEl) activeOrdersEl.textContent = `~${estMinutes}p`;
  if (cleanCount) cleanCount.textContent = tables.filter(t => t.status === 'cleaning').length;

  // 3. Render bộ lọc khu vực
  const zones = ['Tất cả', ...new Set(tables.map(t => t.zone))];
  if (!zones.includes(homeZoneFilter)) homeZoneFilter = 'Tất cả';
  const zoneBar = document.querySelector('#home-zone-filter');
  if (zoneBar) {
    zoneBar.innerHTML = zones.map(z => `
      <button type="button" class="chip ${homeZoneFilter === z ? 'active' : ''}" data-home-zone="${escapeHtml(z)}" aria-pressed="${homeZoneFilter === z ? 'true' : 'false'}">
        ${escapeHtml(z)}
      </button>
    `).join('');
  }

  // 4. Render danh sách bàn ăn tương tác (bảo vệ riêng tư hóa đơn khách bàn khác)
  const filteredTables = homeZoneFilter === 'Tất cả'
    ? tables
    : tables.filter(t => t.zone === homeZoneFilter);

  const grid = document.querySelector('#home-table-grid');
  if (!grid) return;

  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const currentSelectedTable = !browseOnly && typeof getActiveTable === 'function' ? getActiveTable() : '';

  grid.innerHTML = filteredTables.map(t => {
    const sessionOrders = (typeof getSessionOrders === 'function' ? getSessionOrders(t.id) : orders.filter(o => o.table === t.id))
      .filter(o => o.status !== 'cancelled');
    const activeTableOrders = sessionOrders.filter(o => ['new', 'cooking', 'ready'].includes(o.status));
    const pendingPayment = payments.find(p => p.table_code === t.id && p.status === 'pending');
    const isCleaning = t.status === 'cleaning';
    const isReserved = t.status === 'reserved';
    const isSelected = Boolean(currentSelectedTable && t.id === currentSelectedTable);
    const isPaymentLocked = Boolean(pendingPayment);

    let orderInfo = 'Sẵn sàng đón khách';
    if (isCleaning) {
      orderInfo = 'Nhân viên đang dọn dẹp bàn';
    } else if (isReserved) {
      orderInfo = 'Bàn đã có khách đặt trước';
    } else if (isPaymentLocked) {
      orderInfo = 'Đang chờ thu ngân thanh toán';
    } else if (t.status === 'occupied') {
      orderInfo = sessionOrders.length > 0
        ? `Đang dùng bữa · ${activeTableOrders.length > 0 ? `${activeTableOrders.length} đơn đang xử lý` : 'đã phục vụ'}`
        : 'Đang mở thực đơn tại bàn';
    }

    let primaryBtn = '';
    if (isCleaning) {
      primaryBtn = `<button type="button" class="button small quiet" disabled>Đang dọn bàn</button>`;
    } else if (isPaymentLocked) {
      primaryBtn = `<button type="button" class="button small quiet" data-track-table="${escapeHtml(t.id)}">Xem tiến độ thanh toán</button>`;
    } else if (isReserved) {
      primaryBtn = `<button type="button" class="button small quiet" data-enter-table="${escapeHtml(t.id)}">Tôi đã đặt bàn này</button>`;
    } else {
      primaryBtn = `<button type="button" class="button small primary" data-enter-table="${escapeHtml(t.id)}">
        ${isSelected ? 'Tiếp tục gọi món' : t.status === 'occupied' ? 'Vào bàn & Gọi thêm' : 'Ngồi bàn này'}
      </button>`;
    }

    return `
      <article class="home-table-card ${escapeHtml(t.status)} ${isPaymentLocked ? 'payment-locked' : ''}">
        <header>
          <strong>Bàn ${escapeHtml(t.id)}${isSelected ? ' <small style="font-size:.72rem;color:var(--leaf);">• Bàn của bạn</small>' : ''}</strong>
          ${badge(pendingPayment ? 'pending' : t.status)}
        </header>
        <div class="home-table-meta">
          <span>Khu vực: ${escapeHtml(t.zone)}</span>
          <span>${t.seats} chỗ ngồi</span>
        </div>
        <small>${escapeHtml(orderInfo)}</small>
        <div class="home-table-actions">
          ${primaryBtn}
          ${sessionOrders.length > 0 && t.status === 'occupied' && !isCleaning && !isPaymentLocked
            ? `<button type="button" class="button small quiet" data-track-table="${escapeHtml(t.id)}">Theo dõi đơn</button>`
            : ''
          }
        </div>
      </article>
    `;
  }).join('');

  if (typeof updateCartCount === 'function') updateCartCount();
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.homeZone) {
    homeZoneFilter = b.dataset.homeZone;
    try { sessionStorage.setItem(HOME_ZONE_KEY, homeZoneFilter); } catch {}
    homePage();
    return;
  }

  if (b.dataset.enterTable) {
    const code = b.dataset.enterTable;
    const tables = getStore('tables', appData.tables || []);
    const target = tables.find(t => t.id === code);
    if (!target) return;
    if (target.status === 'cleaning') {
      toast(`Bàn ${code} đang được dọn dẹp, vui lòng chọn bàn khác`, 'error');
      return;
    }
    const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : true;
    const currentCode = !browseOnly && typeof getActiveTable === 'function' ? getActiveTable() : '';

    if (target.status === 'occupied' && currentCode !== code) {
      const ok = typeof confirmAction === 'function'
        ? await confirmAction({
            title: `Xác nhận ngồi ghép Bàn ${code}`,
            message: `Bàn ${code} (${target.zone}) hiện đang có khách phục vụ. Bạn đang ngồi cùng nhóm tại Bàn ${code} và muốn gọi thêm món chung hóa đơn?`,
            confirmLabel: `Đúng, vào Bàn ${code}`,
            cancelLabel: 'Chọn bàn trống khác'
          })
        : true;
      if (!ok) return;
    }

    if (target.status === 'reserved') {
      const ok = typeof confirmAction === 'function'
        ? await confirmAction({
            title: `Xác nhận bàn đặt trước (${code})`,
            message: `Bàn ${code} hiện đang ở trạng thái Đã đặt trước. Vui lòng xác nhận bạn là khách đã đặt bàn này (hoặc hỏi nhân viên lễ tân để được xếp bàn trống).`,
            confirmLabel: 'Đúng, tôi đã đặt bàn này',
            cancelLabel: 'Chọn bàn khác'
          })
        : true;
      if (!ok) return;
    }
    if (target.status === 'available' || target.status === 'reserved') {
      target.status = 'occupied';
      setStore('tables', tables);
    }
    const qr = setActiveTable(code);
    location.href = `pages/diner-menu.html?table=${encodeURIComponent(qr.table)}&id=${encodeURIComponent(qr.token)}`;
    return;
  }

  if (b.dataset.trackTable) {
    const code = b.dataset.trackTable;
    const tables = getStore('tables', appData.tables || []);
    const target = tables.find(t => t.id === code);
    const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : true;
    const currentCode = !browseOnly && typeof getActiveTable === 'function' ? getActiveTable() : '';
    const isStaff = typeof hasStaffSession === 'function' ? hasStaffSession() : false;

    if (!isStaff && target?.status === 'occupied' && currentCode !== code) {
      const ok = typeof confirmAction === 'function'
        ? await confirmAction({
            title: `Theo dõi đơn Bàn ${code}`,
            message: `Bàn ${code} (${target.zone}) hiện đang có khách phục vụ. Chỉ tiếp tục nếu bạn đang ngồi tại bàn này để tránh thao tác nhầm hóa đơn người khác.`,
            confirmLabel: `Đúng, xem Bàn ${code}`,
            cancelLabel: 'Quay lại'
          })
        : true;
      if (!ok) return;
    }

    const qr = setActiveTable(code);
    location.href = `pages/diner-order-status.html?table=${encodeURIComponent(qr.table)}&id=${encodeURIComponent(qr.token)}`;
  }
});

bootPage(homePage);
