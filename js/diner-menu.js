// ==========================================================================
// js/diner-menu.js - Thực đơn thông minh tại bàn & AI-1 Taste Recommender
// ==========================================================================

const MENU_FILTER_KEY = 'menumind:menuFilters';
const DINER_PROFILE_KEY = 'menumind:dinerProfile';

function loadSavedMenuFilters() {
  const urlQ = (new URLSearchParams(location.search).get('q') || '').trim();
  let saved = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(MENU_FILTER_KEY) || '{}') || {};
  } catch {
    saved = {};
  }
  return {
    q: urlQ || String(saved.q || '').trim(),
    category: String(saved.category || 'Tất cả'),
    sort: String(saved.sort || 'popular'),
    vegOnly: Boolean(saved.vegOnly),
    noSpicy: Boolean(saved.noSpicy),
    fastOnly: Boolean(saved.fastOnly),
    budgetOnly: Boolean(saved.budgetOnly)
  };
}

function persistMenuFilters() {
  try {
    sessionStorage.setItem(MENU_FILTER_KEY, JSON.stringify(menuFilters));
  } catch {
    // Bỏ qua nếu sessionStorage bị hạn chế
  }
}

function loadDinerProfile() {
  try {
    const raw = localStorage.getItem(DINER_PROFILE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      taste: String(parsed?.taste || ''),
      avoid: String(parsed?.avoid || '').trim()
    };
  } catch {
    return { taste: '', avoid: '' };
  }
}

function saveDinerProfile(profile) {
  try {
    const clean = {
      taste: String(profile?.taste || '').trim(),
      avoid: String(profile?.avoid || '').trim().slice(0, 140)
    };
    if (!clean.taste && !clean.avoid) {
      localStorage.removeItem(DINER_PROFILE_KEY);
    } else {
      localStorage.setItem(DINER_PROFILE_KEY, JSON.stringify(clean));
    }
    return clean;
  } catch {
    return { taste: '', avoid: '' };
  }
}

let menuFilters = loadSavedMenuFilters();
let tasteCandidateIndex = 0;
let lastTasteSignature = '';
let tasteAiTimer = null;
const recentAddTimestamps = new Map();

function normalizeMenuText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeMenuTextWithAccents(value) {
  return String(value || '')
    .normalize('NFC')
    .toLocaleLowerCase('vi-VN')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function matchesMenuQuery(item, query) {
  const rawQuery = String(query || '');
  const accentSensitive = normalizeMenuTextWithAccents(rawQuery) !== normalizeMenuText(rawQuery);
  const normalize = accentSensitive ? normalizeMenuTextWithAccents : normalizeMenuText;
  const terms = normalize(rawQuery).split(' ').filter(Boolean);
  if (!terms.length) return true;
  const tags = Array.isArray(item.tags) ? item.tags.join(' ') : String(item.tags || '');
  const words = normalize(`${item.name || ''} ${item.category || ''} ${item.description || ''} ${tags}`).split(' ').filter(Boolean);
  return terms.every(term => words.some(word => word === term || (term.length >= 2 && word.startsWith(term))));
}

function containsAvoidedIngredient(item, avoid) {
  return String(avoid || '')
    .split(',')
    .map(term => term.trim())
    .filter(Boolean)
    .some(term => {
      if (normalizeMenuText(term) === 'cay' && Number(item.spicy || 0) > 0) return true;
      return matchesMenuQuery(item, term);
    });
}

function getMatchedAllergens(item, avoidStr) {
  return String(avoidStr || '')
    .split(',')
    .map(t => t.trim())
    .filter(Boolean)
    .filter(term => {
      if (normalizeMenuText(term) === 'cay' && Number(item.spicy || 0) > 0) return true;
      return matchesMenuQuery(item, term);
    });
}

function filterAndSortMenuItems(items, filters = {}) {
  const f = {
    q: '',
    category: 'Tất cả',
    sort: 'popular',
    vegOnly: false,
    noSpicy: false,
    fastOnly: false,
    budgetOnly: false,
    ...filters
  };
  const result = (Array.isArray(items) ? items : []).filter(i => {
    if (!i || !i.available) return false;
    if (f.category !== 'Tất cả' && i.category !== f.category) return false;
    if (f.vegOnly && !i.vegetarian) return false;
    if (f.noSpicy && Number(i.spicy || 0) > 0) return false;
    if (f.fastOnly && (Number(i.time) || 99) > 10) return false;
    if (f.budgetOnly && (Number(i.price) || 0) > 100000) return false;
    return matchesMenuQuery(i, f.q);
  });

  if (f.sort === 'price-low') result.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  else if (f.sort === 'price-high') result.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
  else if (f.sort === 'time') result.sort((a, b) => Number(a.time || 0) - Number(b.time || 0));
  else if (f.sort === 'rating') result.sort((a, b) => (Number(b.rating || 0) - Number(a.rating || 0)) || ((b.orders || 0) - (a.orders || 0)));
  else result.sort((a, b) => (Number(b.orders || 0) - Number(a.orders || 0)));
  return result;
}
window.filterAndSortMenuItems = filterAndSortMenuItems;
window.loadDinerProfile = loadDinerProfile;
window.getMatchedAllergens = getMatchedAllergens;

function renderDinerStatusBanner(table) {
  const banner = document.querySelector('#diner-status-banner');
  if (!banner) return;

  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const tables = getStore('tables', appData.tables || []);
  const tableObj = tables.find(t => t.id === table);
  const qrWarn = window.__qrSessionWarning;
  const locked = !browseOnly && paymentLocksOrdering(undefined, table);

  if (qrWarn) {
    const warnMsg = typeof qrWarn === 'string'
      ? qrWarn
      : (qrWarn?.message || 'Phiên QR không còn hiệu lực. Vui lòng chọn bàn mới hoặc quét lại mã QR.');
    banner.innerHTML = `
      <div class="notice-banner danger" role="alert">
        <div>
          <strong>Phiên QR không còn hiệu lực</strong>
          <p>${escapeHtml(warnMsg)}</p>
        </div>
        <button type="button" class="button small primary" data-action="open-table-picker">Chọn bàn mới</button>
      </div>
    `;
    return;
  }

  if (!browseOnly && tableObj?.status === 'cleaning') {
    banner.innerHTML = `
      <div class="notice-banner warning" role="alert">
        <div>
          <strong>Bàn ${escapeHtml(table)} đang được dọn dẹp</strong>
          <p>Vui lòng chọn bàn trống khác hoặc đợi nhân viên hoàn tất chuẩn bị bàn.</p>
        </div>
        <button type="button" class="button small primary" data-action="open-table-picker">Đổi sang bàn khác</button>
      </div>
    `;
    return;
  }

  if (locked) {
    const msg = orderingLockMessage(undefined, table);
    banner.innerHTML = `
      <div class="notice-banner warning" role="alert">
        <div>
          <strong>Bàn ${escapeHtml(table)} đang tạm khóa gọi món</strong>
          <p>${escapeHtml(msg)}</p>
        </div>
        <a class="button small primary" href="diner-order-status.html">Xem tiến độ thanh toán</a>
      </div>
    `;
    return;
  }

  if (browseOnly) {
    banner.innerHTML = `
      <div class="notice-banner info">
        <div>
          <strong>Bạn đang xem thực đơn tham khảo</strong>
          <p>Chọn số bàn bạn đang ngồi để thêm món vào giỏ và gửi trực tiếp vào bếp.</p>
        </div>
        <button type="button" class="button small primary" data-action="open-table-picker">Chọn bàn ngồi</button>
      </div>
    `;
    return;
  }

  banner.innerHTML = '';
}

function hydrateDinerProfileUI() {
  const profile = loadDinerProfile();
  const tasteSel = document.querySelector('#taste-select') || document.querySelector('#taste-form select[name="taste"]');
  const avoidInput = document.querySelector('#taste-avoid');
  if (tasteSel && profile.taste && document.activeElement !== tasteSel) {
    tasteSel.value = profile.taste;
  }
  if (avoidInput && document.activeElement !== avoidInput) {
    avoidInput.value = profile.avoid;
  }
  const activeTokens = profile.avoid
    .split(',')
    .map(t => normalizeMenuText(t))
    .filter(Boolean);

  document.querySelectorAll('.allergen-chip').forEach(btn => {
    const tok = normalizeMenuText(btn.dataset.allergen || '');
    const isOn = activeTokens.includes(tok);
    btn.classList.toggle('active', isOn);
    btn.setAttribute('aria-pressed', String(isOn));
  });

  const resetBtn = document.querySelector('#btn-reset-taste-profile');
  if (resetBtn) resetBtn.hidden = !(profile.taste || profile.avoid);

  const quickTasteBtn = document.querySelector('#btn-quick-saved-taste');
  if (quickTasteBtn) {
    if (profile.taste) {
      quickTasteBtn.textContent = `✦ Gợi ý nhanh (${profile.taste})`;
      quickTasteBtn.hidden = false;
    } else {
      quickTasteBtn.hidden = true;
    }
  }

  const activePill = document.querySelector('#active-allergen-pill');
  if (activePill) {
    if (profile.avoid) {
      activePill.textContent = `⚠ Đang tránh: ${profile.avoid} · Sửa`;
      activePill.hidden = false;
    } else {
      activePill.hidden = true;
    }
  }
}

function syncDietFilterBarUI() {
  document.querySelectorAll('[data-diet-toggle]').forEach(btn => {
    const key = btn.dataset.dietToggle;
    const active = Boolean(menuFilters[key]);
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  const hasAnyFilter = Boolean(
    menuFilters.q ||
    menuFilters.category !== 'Tất cả' ||
    menuFilters.vegOnly ||
    menuFilters.noSpicy ||
    menuFilters.fastOnly ||
    menuFilters.budgetOnly ||
    menuFilters.sort !== 'popular'
  );
  const clearBtn = document.querySelector('#btn-clear-diet-filters');
  if (clearBtn) clearBtn.hidden = !hasAnyFilter;
}

function dinerMenuPage() {
  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : (sessionStorage.getItem('menumind:table') || 'A01');
  const tableKicker = document.querySelector('.page-head .kicker');
  if (tableKicker) {
    tableKicker.innerHTML = browseOnly
      ? `Thực đơn tham khảo · <button type="button" class="link-button" data-action="open-table-picker" style="font-size:.75rem;text-transform:none;letter-spacing:0;">Chọn bàn ngồi</button>`
      : `Thực đơn tại Bàn ${escapeHtml(table)} · <button type="button" class="link-button" data-action="open-table-picker" style="font-size:.75rem;text-transform:none;letter-spacing:0;">Đổi bàn</button>`;
  }

  const bellBtn = document.querySelector('#btn-menu-service-bell');
  if (bellBtn) {
    bellBtn.hidden = browseOnly;
  }

  const searchInput = document.querySelector('#menu-search');
  if (searchInput && document.activeElement !== searchInput) {
    searchInput.value = menuFilters.q;
  }
  const sortSelect = document.querySelector('#menu-sort');
  if (sortSelect) {
    sortSelect.value = menuFilters.sort;
  }

  if (typeof registerPageShortcuts === 'function') {
    registerPageShortcuts([
      { keys: '/', desc: 'Tìm nhanh tên món hoặc nguyên liệu' },
      { keys: 'Ctrl / ⌘ + K', desc: 'Mở bảng lệnh & tìm món toàn hệ thống' }
    ]);
  }

  hydrateDinerProfileUI();
  syncDietFilterBarUI();
  renderDinerStatusBanner(table);
  renderCategories();
  renderMenu();
  if (typeof updateCartCount === 'function') updateCartCount();
  renderFloatingCartBar();
}

function renderCategories() {
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const availableItems = menuItems.filter(i => i.available);
  const cats = ['Tất cả', ...new Set(availableItems.map(i => i.category))];
  if (!cats.includes(menuFilters.category)) {
    menuFilters.category = 'Tất cả';
    persistMenuFilters();
  }
  const container = document.querySelector('#category-filter');
  if (container) {
    container.innerHTML = cats
      .map(c => `<button type="button" class="chip ${menuFilters.category === c ? 'active' : ''}" data-category="${escapeHtml(c)}" aria-pressed="${menuFilters.category === c ? 'true' : 'false'}">${escapeHtml(c)}</button>`)
      .join('');
  }
}

function renderMenu() {
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const items = filterAndSortMenuItems(menuItems, menuFilters);

  const grid = document.querySelector('#menu-grid');
  const countEl = document.querySelector('#menu-count');
  if (countEl) countEl.textContent = items.length;
  if (grid) {
    grid.innerHTML = items.length
      ? items.map(dishCard).join('')
      : emptyState(
          'Không thấy món phù hợp',
          'Thử từ khóa khác hoặc xóa bộ lọc hiện tại để xem toàn bộ thực đơn.',
          `<button type="button" class="button quiet" data-action="clear-filter">Xóa bộ lọc</button>`
        );
  }
  syncDietFilterBarUI();
}

function dishCard(i) {
  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  const locked = !browseOnly && paymentLocksOrdering(undefined, table);
  const inCartQty = !browseOnly && typeof getCartItemCount === 'function' ? getCartItemCount(i.id) : 0;
  const detailHref = browseOnly
    ? `diner-dish-detail.html?id=${encodeURIComponent(i.id)}`
    : `diner-dish-detail.html?id=${encodeURIComponent(i.id)}&table=${encodeURIComponent(table)}`;

  const profile = loadDinerProfile();
  const matchedAllergens = profile.avoid ? getMatchedAllergens(i, profile.avoid) : [];

  const badges = [];
  if (i.vegetarian) badges.push('<span class="dish-badge veg">🌱 Chay</span>');
  if (Number(i.spicy || 0) > 0) badges.push(`<span class="dish-badge spicy">${'🌶️'.repeat(Math.min(3, Number(i.spicy)))}</span>`);
  if (matchedAllergens.length) {
    badges.push(`<span class="allergen-warning-pill" title="Khớp thành phần bạn muốn tránh">⚠ Có ${escapeHtml(matchedAllergens[0])}</span>`);
  }

  const actionControls = inCartQty > 0 && !locked
    ? `<div class="card-qty-stepper" aria-label="Điều chỉnh số lượng ${escapeHtml(i.name)}">
         <button type="button" class="qty-step-btn" data-step-dish="${escapeHtml(i.id)}" data-delta="-1" aria-label="Giảm 1 phần ${escapeHtml(i.name)}">−</button>
         <span>${inCartQty}</span>
         <button type="button" class="qty-step-btn" data-step-dish="${escapeHtml(i.id)}" data-delta="1" ${inCartQty >= 10 ? 'disabled' : ''} aria-label="Thêm 1 phần ${escapeHtml(i.name)}">+</button>
       </div>`
    : `<button type="button" class="add-button" data-add="${escapeHtml(i.id)}" ${locked ? 'disabled title="Phiên bàn đã khóa gọi món"' : ''} aria-label="Thêm ${escapeHtml(i.name)} vào giỏ">+</button>`;

  return `
    <article class="dish-card ${inCartQty > 0 ? 'in-cart' : ''}">
      <a class="dish-visual tone-${escapeHtml(String(i.id).slice(-1))}" data-dish-id="${escapeHtml(i.id)}" href="${detailHref}" aria-label="Xem chi tiết ${escapeHtml(i.name)}">
        ${dishPicture(i, 'dish-photo')}
        <small>${i.time} phút</small>
        ${inCartQty > 0 ? `<b class="dish-cart-badge">Đã chọn ${inCartQty}</b>` : ''}
      </a>
      <div class="dish-body">
        <div class="dish-meta">
          <span>${escapeHtml(i.category)}</span>
          <span>★ ${i.rating} · ${i.orders || 0} lượt</span>
        </div>
        <h3><a href="${detailHref}">${escapeHtml(i.name)}</a></h3>
        ${badges.length ? `<div class="dish-badges">${badges.join('')}</div>` : ''}
        <p>${escapeHtml(i.description)}</p>
        <div class="dish-foot">
          <strong>${money(i.price)}</strong>
          ${actionControls}
        </div>
      </div>
    </article>
  `;
}

// Thanh Giỏ Món Nổi Thông Minh (Smart Sticky Cart Bar) dưới đáy màn hình
function renderFloatingCartBar() {
  if (!document?.body || PAGE !== 'menu') return;
  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  const locked = paymentLocksOrdering(undefined, table);

  let bar = document.querySelector('#floating-cart-bar');
  if (browseOnly || locked) {
    if (bar) bar.hidden = true;
    document.body.classList.remove('has-floating-cart');
    return;
  }

  const summary = typeof reconcileTableCart === 'function' ? reconcileTableCart(table) : null;
  const validItems = summary ? summary.validItems : [];
  const totalQty = validItems.reduce((sum, x) => sum + x.qty, 0);
  const subtotal = validItems.reduce((sum, x) => sum + x.currentPrice * x.qty, 0);

  if (!totalQty && !(summary?.unavailableItems?.length)) {
    if (bar) bar.hidden = true;
    document.body.classList.remove('has-floating-cart');
    return;
  }

  if (!bar) {
    bar = document.createElement('aside');
    bar.id = 'floating-cart-bar';
    bar.className = 'floating-cart-bar';
    bar.setAttribute('aria-label', 'Tóm tắt giỏ món nhanh');
    document.body.append(bar);
  }

  bar.hidden = false;
  document.body.classList.add('has-floating-cart');
  const feeRate = summary?.serviceFeeRate ?? 5;
  const warnText = summary?.unavailableItems?.length
    ? `⚠ Có ${summary.unavailableItems.length} món tạm hết — bấm để xem nhanh`
    : `Chưa gồm ${feeRate}% phí phục vụ · Bấm để xem nhanh giỏ`;
  bar.innerHTML = `
    <button type="button" class="floating-cart-info floating-cart-trigger" data-action="open-mini-cart" aria-label="Mở ngăn xem nhanh giỏ món Bàn ${escapeHtml(table)}">
      <span class="floating-cart-badge">${totalQty} món</span>
      <div>
        <strong>Tạm tính Bàn ${escapeHtml(table)}: ${money(subtotal)} ▴</strong>
        <small>${escapeHtml(warnText)}</small>
      </div>
    </button>
    <a class="button primary" href="diner-table-order.html">Xem giỏ &amp; Gửi đơn →</a>
  `;
}

window.renderFloatingCartBar = renderFloatingCartBar;

function tasteScore(item, taste) {
  let score = Number(item.rating || 0) + Math.min(3, Number(item.orders || 0) / 50);
  const category = normalizeMenuText(item.category);
  if (taste === 'Thuần chay') score += item.vegetarian ? 12 : -100;
  if (taste === 'Thanh nhẹ') {
    if (item.vegetarian) score += 3;
    if (['khai vi', 'mon chay', 'do uong'].includes(category)) score += 4;
    ['thanh', 'tuoi', 'salad', 'rau', 'chanh'].forEach(term => {
      if (matchesMenuQuery(item, term)) score += 2;
    });
    score -= Number(item.spicy || 0) * 2;
  }
  if (taste === 'Đậm đà') {
    ['dam', 'nuong', 'sot', 'tieu', 'bo', 'heo', 'ca hoi'].forEach(term => {
      if (matchesMenuQuery(item, term)) score += 2;
    });
    if (category === 'do uong') score -= 6;
  }
  if (taste === 'Cay ấm') {
    score += Number(item.spicy || 0) * 5;
    ['cay', 'tieu', 'gung', 'ot', 'ca ri', 'thai'].forEach(term => {
      if (matchesMenuQuery(item, term)) score += 2;
    });
  }
  return score;
}

function runTasteAI(form, nextCandidate = false) {
  const result = document.querySelector('#taste-result');
  if (!result) return;
  if (tasteAiTimer) {
    clearTimeout(tasteAiTimer);
    tasteAiTimer = null;
  }

  const fields = new FormData(form);
  const taste = String(fields.get('taste') || '');
  const avoid = String(fields.get('avoid') || '').trim();
  const signature = `${taste}|${avoid.toLowerCase()}`;

  // Lưu khẩu vị & dị ứng cho lần quay lại tiếp theo
  saveDinerProfile({ taste, avoid });
  hydrateDinerProfileUI();
  renderMenu();

  if (signature !== lastTasteSignature) {
    tasteCandidateIndex = 0;
    lastTasteSignature = signature;
  } else if (nextCandidate) {
    tasteCandidateIndex += 1;
  }

  if (!taste) {
    result.innerHTML = '<div class="ai-warning" role="alert"><strong>Hãy chọn khẩu vị mong muốn</strong><p>Chọn ít nhất một khẩu vị ở trên để MenuMind tìm món phù hợp nhất cho bạn.</p></div>';
    return;
  }

  const menuItems = getStore('menuItems', appData.menuItems || []);
  const availableCount = menuItems.filter(x => x.available).length;
  result.innerHTML = `<div class="ai-loading"><span></span><p>Đang đối chiếu khẩu vị với ${availableCount} món sẵn sàng...</p></div>`;

  tasteAiTimer = setTimeout(() => {
    tasteAiTimer = null;
    const matches = menuItems
      .filter(item => item.available && !containsAvoidedIngredient(item, avoid) && (taste !== 'Thuần chay' || item.vegetarian))
      .sort((a, b) => tasteScore(b, taste) - tasteScore(a, taste));

    if (!matches.length) {
      result.innerHTML = `
        <div class="ai-warning" role="alert">
          <strong>Chưa tìm thấy món khớp hoàn toàn</strong>
          <p>Hiện không có món nào vừa hợp “${escapeHtml(taste)}” vừa tránh “${escapeHtml(avoid)}”. Bạn có thể rút gọn từ khóa cần tránh hoặc chọn khẩu vị khác.</p>
          <button type="button" class="button small quiet" data-action="clear-taste-avoid">Xóa mục cần tránh &amp; thử lại</button>
        </div>
      `;
      return;
    }

    const pick = matches[tasteCandidateIndex % matches.length];
    const drinkPairing = menuItems.find(m => m.available && m.category === 'Đồ uống' && !containsAvoidedIngredient(m, avoid));
    const confidence = Math.min(98, Math.max(76, Math.round(78 + tasteScore(pick, taste) - (tasteCandidateIndex % matches.length) * 2)));
    const avoidReason = avoid ? `<li>Đã loại trừ các món chứa “${escapeHtml(avoid)}”</li>` : '';
    const pairingNote = (drinkPairing && drinkPairing.id !== pick.id)
      ? `<li>Gợi ý dùng kèm: <strong>${escapeHtml(drinkPairing.name)}</strong> (${money(drinkPairing.price)})</li>`
      : '';

    result.innerHTML = `
      <article class="ai-answer">
        <p class="confidence">Độ phù hợp <strong>${confidence}%</strong> · Phương án ${(tasteCandidateIndex % matches.length) + 1}/${matches.length}</p>
        <h3>${escapeHtml(pick.emoji || '🍽️')} ${escapeHtml(pick.name)} (${money(pick.price)})</h3>
        <p>${escapeHtml(pick.description)}</p>
        <div id="ai-note-wrap" hidden>
          <label style="font-size:.78rem;">
            Ghi chú riêng cho bếp (tùy chọn)
            <input id="ai-dish-note" type="text" maxlength="80" placeholder="Ví dụ: ít cay, không hành, sốt riêng...">
          </label>
        </div>
        <details>
          <summary>Vì sao AI gợi ý món này?</summary>
          <ul>
            <li>Khớp ưu tiên khẩu vị “${escapeHtml(taste)}”</li>
            ${avoidReason}
            <li>Đánh giá thực khách ${pick.rating}/5 (${pick.orders || 0} lượt gọi)</li>
            <li>Thời gian bếp chuẩn bị khoảng ${pick.time} phút</li>
            ${pairingNote}
          </ul>
        </details>
        <div class="ai-actions">
          <button type="button" class="button small primary" data-ai-accept="${escapeHtml(pick.id)}">Thêm vào giỏ</button>
          <button type="button" class="button small quiet" data-action="toggle-ai-note">Thêm ghi chú</button>
          <button type="button" class="link-button" data-action="regenerate-taste">Đổi gợi ý khác</button>
          <button type="button" class="link-button danger-text" data-action="reject-ai">Bỏ qua</button>
        </div>
      </article>
    `;
  }, 320);
}

function handleAddDishWithTableCheck(menuId, qty = 1, note = '', restoreFocusSelector = '') {
  const now = Date.now();
  const prevTap = recentAddTimestamps.get(menuId) || 0;
  if (now - prevTap < 250) return;
  recentAddTimestamps.set(menuId, now);

  if (typeof isBrowseOnlyMode === 'function' && isBrowseOnlyMode() && typeof showTablePickerDialog === 'function') {
    showTablePickerDialog({
      onSelect: () => {
        if (typeof addToCart === 'function') addToCart(menuId, qty, note);
        dinerMenuPage();
      }
    });
    return;
  }
  if (typeof addToCart === 'function') {
    const ok = addToCart(menuId, qty, note);
    renderMenu();
    renderFloatingCartBar();
    if (ok && typeof announceSR === 'function') {
      const m = getStore('menuItems', appData.menuItems || []).find(x => x.id === menuId);
      const totalForDish = typeof getCartItemCount === 'function' ? getCartItemCount(menuId) : qty;
      announceSR(`Đã thêm ${m?.name || 'món'} vào giỏ, hiện có ${totalForDish} phần`);
    }
    if (restoreFocusSelector) {
      const nextFocus = document.querySelector(restoreFocusSelector) || document.querySelector(`[data-step-dish="${menuId}"][data-delta="1"]`) || document.querySelector(`[data-add="${menuId}"]`);
      nextFocus?.focus?.();
    }
  }
}

function openMenuServiceBellDialog(table) {
  if (!document?.body || typeof document.createElement !== 'function') return;
  document.querySelector('#menu-service-bell-dialog')?.remove();
  const options = [
    { key: 'Thêm nước lọc / đá', icon: '💧' },
    { key: 'Thêm khăn giấy', icon: '🧻' },
    { key: 'Thêm chén đũa / muỗng', icon: '🥢' },
    { key: 'Cần nhân viên hỗ trợ tại bàn', icon: '🙋' }
  ];
  const calls = typeof getServiceCalls === 'function' ? getServiceCalls() : [];
  const openSet = new Set(calls.filter(c => c.table === table && c.status === 'open').map(c => c.reason));

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'menu-service-bell-dialog';
  dialogEl.className = 'table-picker-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'menu-bell-title');
  dialogEl.innerHTML = `
    <div class="dialog-head">
      <h2 id="menu-bell-title">🛎️ Gọi phục vụ · Bàn ${escapeHtml(table)}</h2>
      <button type="button" class="icon-button" data-close="menu-service-bell-dialog" aria-label="Đóng">×</button>
    </div>
    <div class="dialog-body">
      <p style="margin:0 0 10px;color:var(--muted);font-size:.86rem;">Chọn yêu cầu cần hỗ trợ — nhân viên phục vụ sẽ tới Bàn ${escapeHtml(table)} ngay.</p>
      <div class="quick-note-chips" role="group" aria-label="Chọn yêu cầu gọi phục vụ">
        ${options.map(opt => {
          const sent = openSet.has(opt.key);
          return `<button type="button" class="quick-note-chip ${sent ? 'active' : ''}" data-menu-bell-reason="${escapeHtml(opt.key)}" aria-pressed="${sent ? 'true' : 'false'}">${opt.icon} ${escapeHtml(opt.key)}${sent ? ' · ✓ Đã gọi' : ''}</button>`;
        }).join('')}
      </div>
      <div class="dialog-actions">
        <button type="button" class="button quiet" data-close="menu-service-bell-dialog">Đóng</button>
      </div>
    </div>
  `;
  dialogEl.addEventListener?.('click', ev => {
    const btn = ev.target?.closest?.('[data-menu-bell-reason]');
    if (!btn) return;
    const reason = btn.dataset.menuBellReason;
    if (typeof sendServiceCall === 'function') {
      sendServiceCall(table, reason);
      toast(`🛎️ Đã gửi yêu cầu "${reason}" cho nhân viên Bàn ${table}`);
      if (typeof closeDialogSafe === 'function') closeDialogSafe(dialogEl);
    }
  });
  document.body.append(dialogEl);
  if (typeof openDialogSafe === 'function') openDialogSafe(dialogEl);
}

document.addEventListener('click', e => {
  const b = e.target.closest('button, a');
  if (!b) return;

  if (b.dataset.action === 'open-table-picker') {
    if (typeof showTablePickerDialog === 'function') {
      showTablePickerDialog({ onSelect: () => dinerMenuPage() });
    }
    return;
  }

  if (b.dataset.action === 'quick-service-bell') {
    const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
    if (browseOnly && typeof showTablePickerDialog === 'function') {
      showTablePickerDialog({ onSelect: () => dinerMenuPage() });
      return;
    }
    const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
    openMenuServiceBellDialog(table);
    return;
  }

  if (b.dataset.action === 'focus-allergen-input') {
    const input = document.querySelector('#taste-avoid');
    if (input) {
      input.scrollIntoView?.({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'auto' : 'smooth', block: 'center' });
      input.focus?.();
    }
    return;
  }

  if (b.dataset.action === 'quick-saved-taste') {
    const form = document.querySelector('#taste-form');
    if (form) {
      runTasteAI(form, false);
      const panel = document.querySelector('#taste-panel');
      panel?.scrollIntoView?.({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'auto' : 'smooth', block: 'nearest' });
    }
    return;
  }

  if (b.dataset.dietToggle) {
    const key = b.dataset.dietToggle;
    menuFilters[key] = !menuFilters[key];
    persistMenuFilters();
    renderMenu();
    return;
  }

  if (b.dataset.allergen) {
    const avoidInput = document.querySelector('#taste-avoid');
    if (avoidInput) {
      const token = b.dataset.allergen;
      const parts = avoidInput.value.split(',').map(x => x.trim()).filter(Boolean);
      const idx = parts.findIndex(x => normalizeMenuText(x) === normalizeMenuText(token));
      if (idx >= 0) {
        parts.splice(idx, 1);
      } else {
        parts.push(token);
      }
      avoidInput.value = parts.join(', ');
      const tasteSel = document.querySelector('#taste-select') || document.querySelector('#taste-form select[name="taste"]');
      saveDinerProfile({ taste: tasteSel?.value || loadDinerProfile().taste, avoid: avoidInput.value });
      hydrateDinerProfileUI();
      renderMenu();
    }
    return;
  }

  if (b.dataset.action === 'reset-taste-profile') {
    saveDinerProfile({ taste: '', avoid: '' });
    const tasteSel = document.querySelector('#taste-select');
    const avoidInput = document.querySelector('#taste-avoid');
    if (tasteSel) tasteSel.value = '';
    if (avoidInput) avoidInput.value = '';
    hydrateDinerProfileUI();
    renderMenu();
    toast('Đã đặt lại hồ sơ khẩu vị & dị ứng', 'info');
    return;
  }

  if (b.dataset.action === 'clear-taste-avoid') {
    const avoidInput = document.querySelector('#taste-avoid');
    if (avoidInput) avoidInput.value = '';
    saveDinerProfile({ taste: loadDinerProfile().taste, avoid: '' });
    hydrateDinerProfileUI();
    renderMenu();
    const form = document.querySelector('#taste-form');
    if (form) runTasteAI(form, false);
    return;
  }

  if (b.dataset.category) {
    menuFilters.category = b.dataset.category;
    persistMenuFilters();
    renderCategories();
    renderMenu();
    return;
  }
  if (b.dataset.add) {
    const menuId = b.dataset.add;
    handleAddDishWithTableCheck(menuId, 1, '', `[data-step-dish="${menuId}"][data-delta="1"]`);
    return;
  }
  if (b.dataset.stepDish) {
    const dishId = b.dataset.stepDish;
    const delta = Number(b.dataset.delta || 0);
    if (typeof stepCartDish === 'function') {
      stepCartDish(dishId, delta);
      renderMenu();
      renderFloatingCartBar();
      const count = typeof getCartItemCount === 'function' ? getCartItemCount(dishId) : 0;
      const m = getStore('menuItems', appData.menuItems || []).find(x => x.id === dishId);
      if (typeof announceSR === 'function') {
        announceSR(count > 0 ? `${m?.name || 'Món'}: ${count} phần trong giỏ` : `Đã bỏ ${m?.name || 'món'} khỏi giỏ`);
      }
      const refocus = document.querySelector(`[data-step-dish="${dishId}"][data-delta="${delta}"]`) || document.querySelector(`[data-add="${dishId}"]`);
      refocus?.focus?.();
    }
    return;
  }
  if (b.dataset.aiAccept) {
    const noteEl = document.querySelector('#ai-dish-note');
    const customNote = String(noteEl?.value || '').trim().slice(0, 80);
    handleAddDishWithTableCheck(b.dataset.aiAccept, 1, customNote);
    return;
  }
  if (b.dataset.action === 'clear-filter') {
    menuFilters = { q: '', category: 'Tất cả', sort: 'popular', vegOnly: false, noSpicy: false, fastOnly: false, budgetOnly: false };
    persistMenuFilters();
    const searchInput = document.querySelector('#menu-search');
    const sortSelect = document.querySelector('#menu-sort');
    if (searchInput) searchInput.value = '';
    if (sortSelect) sortSelect.value = 'popular';
    renderCategories();
    renderMenu();
    return;
  }
  if (b.dataset.action === 'toggle-ai-note') {
    const wrap = document.querySelector('#ai-note-wrap');
    const input = document.querySelector('#ai-dish-note');
    if (wrap) {
      wrap.hidden = !wrap.hidden;
      if (!wrap.hidden) input?.focus?.();
    }
    return;
  }
  if (b.dataset.action === 'reject-ai') {
    if (tasteAiTimer) {
      clearTimeout(tasteAiTimer);
      tasteAiTimer = null;
    }
    const res = b.closest('.ai-result') || document.querySelector('#taste-result');
    if (res) {
      res.innerHTML = emptyState(
        'Đã bỏ qua gợi ý này',
        'Bạn có thể đổi sang gợi ý khác hoặc điều chỉnh khẩu vị mong muốn.',
        '<button type="button" class="button small quiet" data-action="regenerate-taste">Thử gợi ý khác</button>'
      );
    }
    return;
  }
  if (b.dataset.action === 'regenerate-taste') {
    const form = document.querySelector('#taste-form');
    if (form) runTasteAI(form, true);
  }
});

const debouncedMenuSearch = typeof debounce === 'function'
  ? debounce(value => {
      menuFilters.q = String(value || '').trim();
      persistMenuFilters();
      renderMenu();
    }, 150)
  : value => {
      menuFilters.q = String(value || '').trim();
      persistMenuFilters();
      renderMenu();
    };

const debouncedAvoidSave = typeof debounce === 'function'
  ? debounce(value => {
      saveDinerProfile({ taste: loadDinerProfile().taste, avoid: value });
      hydrateDinerProfileUI();
      renderMenu();
    }, 300)
  : value => {
      saveDinerProfile({ taste: loadDinerProfile().taste, avoid: value });
      hydrateDinerProfileUI();
      renderMenu();
    };

document.addEventListener('input', e => {
  if (e.target.id === 'menu-search') {
    debouncedMenuSearch(e.target.value);
  }
  if (e.target.id === 'taste-avoid') {
    debouncedAvoidSave(e.target.value);
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'menu-sort') {
    menuFilters.sort = e.target.value;
    persistMenuFilters();
    renderMenu();
  }
});

document.addEventListener('submit', e => {
  if (e.target.id === 'taste-form') {
    e.preventDefault();
    runTasteAI(e.target, false);
  }
});

bootPage(dinerMenuPage);
