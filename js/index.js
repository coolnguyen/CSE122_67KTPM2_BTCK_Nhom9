// ==========================================================================
// js/index.js - Trang chủ MenuMind: Nhịp phục vụ & Chọn bàn QR thời gian thực
// ==========================================================================

let homeZoneFilter = 'Tất cả';

function homePage() {
  const tables = getStore('tables', appData.tables || []);
  const orders = getStore('orders', appData.orders || []);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const payments = getStore('payments', appData.payments || []);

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
        ${t.status === 'occupied' ? 'Vào bàn & Gọi thêm' : 'Ngồi bàn này'}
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
    const qr = setActiveTable(code);
    location.href = `pages/diner-order-status.html?table=${encodeURIComponent(qr.table)}&id=${encodeURIComponent(qr.token)}`;
  }
});

bootPage(homePage);
