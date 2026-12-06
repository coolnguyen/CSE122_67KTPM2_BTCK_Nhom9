// ==========================================================================
// Quản lý Dark / Light Theme, Điều hướng Header, Sidebar & Huy hiệu Trực tiếp
// ==========================================================================

const THEME_STORAGE_KEY = 'menumind:theme';

function safeEscHeader(value) {
  if (typeof escapeHtml === 'function') return escapeHtml(value);
  return String(value ?? '').replace(/[&<>'"]/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#039;',
    '"': '&quot;'
  }[ch]));
}

function getPreferredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Bỏ qua nếu trình duyệt khóa localStorage
  }
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.querySelector('.theme-toggle');
  if (btn) {
    const isDark = theme === 'dark';
    btn.setAttribute('aria-label', isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối');
    btn.setAttribute('title', isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối');
    btn.setAttribute('aria-pressed', String(isDark));
  }
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Bỏ qua lỗi lưu trữ
  }
  applyTheme(next);
}

// Khởi tạo ngay lập tức khi load để tránh chớp màn hình
applyTheme(getPreferredTheme());

function mountThemeButton() {
  const header = document.querySelector('.site-header');
  if (!header) return;

  let headerActions = header.querySelector('.header-actions');
  const rolePill = header.querySelector('.role-pill');

  if (!headerActions) {
    headerActions = document.createElement('div');
    headerActions.className = 'header-actions';
    if (rolePill) {
      rolePill.parentNode.insertBefore(headerActions, rolePill);
      headerActions.appendChild(rolePill);
    } else {
      header.appendChild(headerActions);
    }
  }

  const currentPageKey = document.body?.dataset?.page || '';
  const isDinerPage = ['home', 'menu', 'dish-detail', 'cart', 'status', '404', 'not-found'].includes(currentPageKey);

  // Chỉ gắn nút Bảng lệnh nhanh (⌘K) trên không gian nhân sự để giữ header thực khách gọn gàng trên màn hình nhỏ
  if (!isDinerPage && !headerActions.querySelector('.cmd-trigger')) {
    const cmdBtn = document.createElement('button');
    cmdBtn.className = 'cmd-trigger';
    cmdBtn.type = 'button';
    cmdBtn.dataset.action = 'open-command-palette';
    cmdBtn.setAttribute('aria-label', 'Mở tìm kiếm & bảng lệnh nhanh (Ctrl+K)');
    cmdBtn.setAttribute('title', 'Tìm nhanh trang, bàn, đơn, món (Ctrl/⌘+K)');
    cmdBtn.innerHTML = `<span aria-hidden="true">⌕</span><kbd class="cmd-kbd">⌘K</kbd>`;
    headerActions.insertBefore(cmdBtn, headerActions.firstChild);
  }

  // Gắn huy hiệu Giỏ món nhanh trên toàn bộ các trang Thực khách (home, menu, dish-detail, status)
  if (isDinerPage && !headerActions.querySelector('.header-cart-pill')) {
    const root = document.body?.dataset?.root || '.';
    const cartHref = root === '.' ? 'pages/diner-table-order.html' : 'diner-table-order.html';
    const cartLink = document.createElement('a');
    cartLink.className = 'header-cart-pill';
    cartLink.href = cartHref;
    cartLink.setAttribute('aria-label', 'Mở giỏ món của bàn');
    const browseOnly = typeof isBrowseOnlyMode === 'function' && isBrowseOnlyMode();
    const count = !browseOnly && typeof reconcileTableCart === 'function' ? reconcileTableCart().totalQty : 0;
    cartLink.innerHTML = `<span aria-hidden="true">🛒</span><span class="header-cart-text">Giỏ</span><span class="count" data-header-cart-count>${count}</span>`;
    if (rolePill && rolePill.parentNode === headerActions) {
      headerActions.insertBefore(cartLink, rolePill);
    } else {
      headerActions.appendChild(cartLink);
    }
  }

  if (!headerActions.querySelector('.theme-toggle')) {
    const btn = document.createElement('button');
    btn.className = 'theme-toggle';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Chuyển đổi giao diện Sáng/Tối');
    btn.setAttribute('title', 'Chuyển đổi giao diện Sáng / Tối');
    btn.innerHTML = `
      <svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
      <svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
      <span class="sr-only">Chế độ sáng/tối</span>
    `;
    const cmdTrigger = headerActions.querySelector('.cmd-trigger');
    if (cmdTrigger && cmdTrigger.nextSibling) {
      headerActions.insertBefore(btn, cmdTrigger.nextSibling);
    } else {
      headerActions.insertBefore(btn, headerActions.firstChild);
    }
    applyTheme(getPreferredTheme());
  }
}

function syncGlobalNavActive() {
  const nav = document.querySelector('#global-nav');
  if (!nav) return;
  const page = document.body?.dataset?.page || '';
  const links = nav.querySelectorAll('a');
  links.forEach(a => {
    const href = String(a.getAttribute('href') || '');
    const isActive =
      (page === 'home' && href.includes('#qr-order')) ||
      ((page === 'menu' || page === 'dish-detail' || page === 'cart') && href.includes('diner-menu.html')) ||
      (page === 'status' && href.includes('diner-order-status.html')) ||
      ((page === 'login' || page.startsWith('kitchen-') || page.startsWith('manager-') || page.startsWith('admin-')) && href.includes('login.html'));
    a.classList.toggle('active', Boolean(isActive));
    if (isActive) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

window.addEventListener('storage', e => {
  if (e.key === THEME_STORAGE_KEY && (e.newValue === 'dark' || e.newValue === 'light')) {
    applyTheme(e.newValue);
  }
});

document.addEventListener('click', e => {
  const toggle = e.target.closest('.nav-toggle');
  if (toggle) {
    const nav = document.querySelector('#global-nav');
    if (!nav) return;
    const isOpen = toggle.getAttribute('aria-expanded') === 'true';
    const nextOpen = !isOpen;
    toggle.setAttribute('aria-expanded', String(nextOpen));
    nav.classList.toggle('open', nextOpen);
    if (nextOpen) {
      nav.querySelector('a')?.focus?.();
    }
    return;
  }

  const themeBtn = e.target.closest('.theme-toggle');
  if (themeBtn) {
    toggleTheme();
    return;
  }

  // Tự động đóng menu mobile khi bấm vào liên kết hoặc bấm ra ngoài vùng header
  const openNav = document.querySelector('#global-nav.open');
  if (openNav && (e.target.closest('#global-nav a') || !e.target.closest('.site-header'))) {
    openNav.classList.remove('open');
    document.querySelector('.nav-toggle')?.setAttribute('aria-expanded', 'false');
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const openNav = document.querySelector('#global-nav.open');
    if (openNav && !document.querySelector('dialog[open]')) {
      openNav.classList.remove('open');
      const toggle = document.querySelector('.nav-toggle');
      if (toggle) {
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus?.();
      }
    }
  }
});

function initHeaderAndNav() {
  mountThemeButton();
  syncGlobalNavActive();
  updateRolePill();
  syncSidebar();
  syncSidebarBadges();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHeaderAndNav);
} else {
  initHeaderAndNav();
}

function updateRolePill() {
  const rolePill = document.querySelector('.role-pill');
  if (!rolePill) return;
  const currentPageKey = document.body?.dataset?.page || '';
  const isDinerPage = ['home', 'menu', 'dish-detail', 'cart', 'status', '404', 'not-found'].includes(currentPageKey);
  const session = typeof getAuthSession === 'function' ? getAuthSession() : null;

  if (isDinerPage) {
    // Không bao giờ dẫn khách hàng sang trang Đăng nhập nhân viên khi bấm vào thẻ Bàn / Thực đơn QR
    const isBrowsing = typeof isBrowseOnlyMode === 'function' && isBrowseOnlyMode();
    rolePill.setAttribute('data-open-table-picker', '1');
    rolePill.setAttribute('href', '#choose-table');

    if (currentPageKey === 'home' && isBrowsing) {
      rolePill.innerHTML = `<span class="pulse-dot" aria-hidden="true"></span><span>Chọn bàn QR</span>`;
      rolePill.setAttribute('aria-label', 'Chọn bàn để bắt đầu gọi món');
      rolePill.setAttribute('title', 'Nhấn để chọn bàn hoặc nhập mã QR tại bàn');
      return;
    }

    if (isBrowsing) {
      rolePill.innerHTML = `<span class="pulse-dot" aria-hidden="true"></span><span>Xem tham khảo</span>`;
      rolePill.setAttribute('aria-label', 'Đang xem thực đơn tham khảo · Nhấn để chọn bàn gọi món');
      rolePill.setAttribute('title', 'Đang xem tham khảo · Nhấn để chọn bàn gọi món');
      return;
    }

    const table = typeof getActiveTable === 'function' ? getActiveTable() : (sessionStorage.getItem('menumind:table') || 'A01');
    rolePill.innerHTML = `<span class="pulse-dot" aria-hidden="true"></span><span>Bàn ${safeEscHeader(table)}</span>`;
    rolePill.setAttribute('aria-label', `Đang ngồi Bàn ${table} · Nhấn để đổi bàn`);
    rolePill.setAttribute('title', `Đang phục vụ Bàn ${table} · Nhấn để đổi bàn`);
    return;
  }

  rolePill.removeAttribute('data-open-table-picker');
  if (session?.staff?.role) {
    const roleLabels = { manager: 'Quản lý', admin: 'Quản trị', kitchen: 'Bếp', service: 'Phục vụ' };
    const label = roleLabels[session.staff.role] || session.staff.role;
    rolePill.innerHTML = `<span class="pulse-dot" aria-hidden="true"></span><span>${safeEscHeader(session.staff.name || label)} (${label})</span>`;
    rolePill.setAttribute('title', `Tài khoản: ${session.staff.name || session.staff.email} (${label}) · Nhấn để đổi tài khoản`);
    rolePill.setAttribute('aria-label', `Tài khoản ${session.staff.name || label} (${label})`);
  }
}

function getOperationalBadgeCounts() {
  if (typeof getStore !== 'function') {
    return { activeOrders: 0, lateOrders: 0, pendingPayments: 0, cleaningTables: 0, unrepliedFeedback: 0 };
  }
  const orders = getStore('orders', typeof appData !== 'undefined' ? appData.orders : []) || [];
  const payments = getStore('payments', typeof appData !== 'undefined' ? appData.payments : []) || [];
  const tables = getStore('tables', typeof appData !== 'undefined' ? appData.tables : []) || [];
  const feedback = getStore('feedback', typeof appData !== 'undefined' ? appData.feedback : []) || [];
  const serviceCalls = typeof getServiceCalls === 'function' ? getServiceCalls() : [];
  const openCalls = serviceCalls.filter(c => c.status === 'open').length;
  const active = orders.filter(o => ['new', 'cooking', 'ready'].includes(o.status));
  const threshold = typeof getAlertThreshold === 'function' ? getAlertThreshold() : 15;
  const alertsOn = typeof isLateAlertEnabled === 'function' ? isLateAlertEnabled() : true;
  const late = alertsOn && typeof getOrderWait === 'function'
    ? active.filter(o => getOrderWait(o) >= threshold).length
    : 0;
  const pendingPay = payments.filter(p => p.status === 'pending').length;
  const cleaning = tables.filter(t => t.status === 'cleaning').length + openCalls;
  const unreplied = feedback.filter(f => (f.status || 'new') !== 'replied' && !f.reply).length;
  return {
    activeOrders: active.length,
    lateOrders: late,
    pendingPayments: pendingPay,
    cleaningTables: cleaning,
    unrepliedFeedback: unreplied
  };
}

// ==========================================================================
// ĐỒNG BỘ THANH ĐIỀU HƯỚNG BÊN (SIDEBAR NAVIGATION) & HUY HIỆU THỜI GIAN THỰC
// ==========================================================================
function syncSidebar() {
  const sideNav = document.querySelector('.side-nav');
  if (!sideNav) return;

  const session = typeof getAuthSession === 'function' ? getAuthSession() : null;
  const currentPageKey = document.body.dataset.page || '';
  const currentFile = location.pathname.split('/').pop() || 'index.html';

  let role = session?.staff?.role;
  if (!role) {
    if (currentPageKey.startsWith('admin-')) role = 'admin';
    else if (currentPageKey.startsWith('kitchen-')) role = 'kitchen';
    else if (currentPageKey.startsWith('manager-')) role = 'manager';
    else role = 'admin';
  }

  const ICONS = {
    account: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    tables: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>`,
    menu: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    sales: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>`,
    payments: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`,
    feedback: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    settings: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    switchRole: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>`,
    kitchenBoard: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>`,
    kitchenDetail: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,
    kitchenAlerts: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`
  };

  let navItems = [];
  if (role === 'admin') {
    sideNav.setAttribute('aria-label', 'Điều hướng quản trị');
    navItems = [
      { href: 'admin-user-management.html', pages: ['admin-users'], label: 'Tài khoản', icon: ICONS.account },
      { href: 'manager-table-management.html', pages: ['manager-tables', 'admin-tables'], label: 'Bàn ăn & QR', icon: ICONS.tables, badgeKey: 'cleaningTables' },
      { href: 'manager-menu-management.html', pages: ['manager-menu'], label: 'Thực đơn', icon: ICONS.menu },
      { href: 'kitchen-board.html', pages: ['kitchen-board', 'kitchen-detail'], label: 'Bảng bếp', icon: ICONS.kitchenBoard, badgeKey: 'activeOrders' },
      { href: 'kitchen-wait-time-alerts.html', pages: ['kitchen-alerts'], label: 'Cảnh báo bếp', icon: ICONS.kitchenAlerts, badgeKey: 'lateOrders', badgeTone: 'danger' },
      { href: 'manager-payment-requests.html', pages: ['manager-payments'], label: 'Thanh toán', icon: ICONS.payments, badgeKey: 'pendingPayments', badgeTone: 'warn' },
      { href: 'admin-sales-insights.html', pages: ['admin-sales', 'admin-sales-insights', 'manager-sales'], label: 'Bán hàng', icon: ICONS.sales },
      { href: 'manager-feedback-center.html', pages: ['manager-feedback'], label: 'Phản hồi', icon: ICONS.feedback, badgeKey: 'unrepliedFeedback', badgeTone: 'warn' },
      { href: 'admin-settings.html', pages: ['admin-settings'], label: 'Cài đặt', icon: ICONS.settings },
      { href: 'login.html', pages: ['login'], label: 'Đổi vai trò', icon: ICONS.switchRole }
    ];
  } else if (role === 'manager') {
    sideNav.setAttribute('aria-label', 'Điều hướng quản lý');
    navItems = [
      { href: 'manager-table-management.html', pages: ['manager-tables', 'admin-tables'], label: 'Bàn ăn', icon: ICONS.tables, badgeKey: 'cleaningTables' },
      { href: 'manager-menu-management.html', pages: ['manager-menu'], label: 'Thực đơn', icon: ICONS.menu },
      { href: 'kitchen-board.html', pages: ['kitchen-board', 'kitchen-detail'], label: 'Bảng bếp', icon: ICONS.kitchenBoard, badgeKey: 'activeOrders' },
      { href: 'kitchen-wait-time-alerts.html', pages: ['kitchen-alerts'], label: 'Cảnh báo bếp', icon: ICONS.kitchenAlerts, badgeKey: 'lateOrders', badgeTone: 'danger' },
      { href: 'admin-sales-insights.html', pages: ['admin-sales', 'admin-sales-insights', 'manager-sales'], label: 'Bán hàng', icon: ICONS.sales },
      { href: 'manager-payment-requests.html', pages: ['manager-payments'], label: 'Thanh toán', icon: ICONS.payments, badgeKey: 'pendingPayments', badgeTone: 'warn' },
      { href: 'manager-feedback-center.html', pages: ['manager-feedback'], label: 'Phản hồi', icon: ICONS.feedback, badgeKey: 'unrepliedFeedback', badgeTone: 'warn' },
      { href: 'login.html', pages: ['login'], label: 'Đổi vai trò', icon: ICONS.switchRole }
    ];
  } else if (role === 'service') {
    sideNav.setAttribute('aria-label', 'Điều hướng phục vụ');
    navItems = [
      { href: 'manager-table-management.html', pages: ['manager-tables', 'admin-tables'], label: 'Bàn ăn', icon: ICONS.tables, badgeKey: 'cleaningTables' },
      { href: 'manager-payment-requests.html', pages: ['manager-payments'], label: 'Thanh toán', icon: ICONS.payments, badgeKey: 'pendingPayments', badgeTone: 'warn' },
      { href: 'login.html', pages: ['login'], label: 'Đổi vai trò', icon: ICONS.switchRole }
    ];
  } else if (role === 'kitchen') {
    sideNav.setAttribute('aria-label', 'Điều hướng bếp');
    navItems = [
      { href: 'kitchen-board.html', pages: ['kitchen-board'], label: 'Bảng đơn', icon: ICONS.kitchenBoard, badgeKey: 'activeOrders' },
      { href: 'kitchen-order-detail.html', pages: ['kitchen-detail'], label: 'Chi tiết đơn', icon: ICONS.kitchenDetail },
      { href: 'kitchen-wait-time-alerts.html', pages: ['kitchen-alerts'], label: 'Cảnh báo chờ', icon: ICONS.kitchenAlerts, badgeKey: 'lateOrders', badgeTone: 'danger' },
      { href: 'login.html', pages: ['login'], label: 'Đổi vai trò', icon: ICONS.switchRole }
    ];
  }

  if (!navItems.length) return;

  const staff = session?.staff;
  const staffCardHtml = staff ? `
    <div class="sidebar-staff-card">
      <strong>${safeEscHeader(staff.name || staff.email || 'Nhân sự')}</strong>
      <small>${safeEscHeader(staff.shift || 'Ca làm việc hiện tại')}</small>
      <button type="button" class="sidebar-logout-btn" data-action="quick-logout">↪ Đăng xuất ca</button>
    </div>
  ` : '';

  sideNav.innerHTML = `
    <p>Không gian làm việc</p>
    ${navItems.map(item => {
      const isMatch = item.href === currentFile || (item.pages && item.pages.includes(currentPageKey));
      const activeAttr = isMatch ? ' class="active" aria-current="page"' : '';
      const badgePlaceholder = item.badgeKey
        ? `<b class="nav-live-badge ${item.badgeTone || ''}" data-nav-badge="${item.badgeKey}" hidden>0</b>`
        : '';
      return `<a${activeAttr} href="${item.href}"><span aria-hidden="true">${item.icon}</span><em class="nav-item-label">${item.label}</em>${badgePlaceholder}</a>`;
    }).join('\n    ')}
    ${staffCardHtml}
  `;
  syncSidebarBadges();
}

document.addEventListener('click', e => {
  const logoutBtn = e.target.closest('[data-action="quick-logout"]');
  if (logoutBtn) {
    try { sessionStorage.removeItem('menumind:session'); } catch {}
    const root = document.body?.dataset?.root || '..';
    location.href = `${root}/pages/login.html?reason=logout`;
  }
});

function syncSidebarBadges() {
  const badges = document.querySelectorAll('[data-nav-badge]');
  if (!badges.length) return;
  const counts = getOperationalBadgeCounts();
  badges.forEach(el => {
    const key = el.dataset.navBadge;
    const val = Number(counts[key] || 0);
    if (val > 0) {
      el.textContent = String(val);
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  });
}

window.syncSidebar = syncSidebar;
window.syncSidebarBadges = syncSidebarBadges;
window.updateRolePill = updateRolePill;
