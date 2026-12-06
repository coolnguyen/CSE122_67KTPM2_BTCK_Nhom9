// ==========================================================================
// js/diner-menu.js - Thực đơn thông minh tại bàn & AI-1 Taste Recommender
// ==========================================================================

const MENU_FILTER_KEY = 'menumind:menuFilters';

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
    sort: String(saved.sort || 'popular')
  };
}

function persistMenuFilters() {
  try {
    sessionStorage.setItem(MENU_FILTER_KEY, JSON.stringify(menuFilters));
  } catch {
    // Bỏ qua nếu sessionStorage bị hạn chế
  }
}

let menuFilters = loadSavedMenuFilters();
let tasteCandidateIndex = 0;
let lastTasteSignature = '';
let tasteAiTimer = null;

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

function renderDinerStatusBanner(table) {
  const banner = document.querySelector('#diner-status-banner');
  if (!banner) return;

  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const tables = getStore('tables', appData.tables || []);
  const tableObj = tables.find(t => t.id === table);
  const qrWarn = window.__qrSessionWarning;
  const locked = !browseOnly && paymentLocksOrdering(undefined, table);

  if (qrWarn) {
    banner.innerHTML = `
      <div class="notice-banner danger" role="alert">
        <div>
          <strong>Phiên QR không còn hiệu lực</strong>
          <p>${escapeHtml(qrWarn)}</p>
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

function dinerMenuPage() {
  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : (sessionStorage.getItem('menumind:table') || 'A01');
  const tableKicker = document.querySelector('.page-head .kicker');
  if (tableKicker) {
    tableKicker.innerHTML = browseOnly
      ? `Thực đơn tham khảo · <button type="button" class="link-button" data-action="open-table-picker" style="font-size:.75rem;text-transform:none;letter-spacing:0;">Chọn bàn ngồi</button>`
      : `Thực đơn tại Bàn ${escapeHtml(table)} · <button type="button" class="link-button" data-action="open-table-picker" style="font-size:.75rem;text-transform:none;letter-spacing:0;">Đổi bàn</button>`;
  }

  const searchInput = document.querySelector('#menu-search');
  if (searchInput && document.activeElement !== searchInput) {
    searchInput.value = menuFilters.q;
  }
  const sortSelect = document.querySelector('#menu-sort');
  if (sortSelect) {
    sortSelect.value = menuFilters.sort;
  }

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
  let items = menuItems.filter(
    i => i.available && (menuFilters.category === 'Tất cả' || i.category === menuFilters.category) && matchesMenuQuery(i, menuFilters.q)
  );
  if (menuFilters.sort === 'price-low') items.sort((a, b) => a.price - b.price);
  if (menuFilters.sort === 'time') items.sort((a, b) => a.time - b.time);
  if (menuFilters.sort === 'popular') items.sort((a, b) => (b.orders || 0) - (a.orders || 0));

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
}

function dishCard(i) {
  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  const locked = !browseOnly && paymentLocksOrdering(undefined, table);
  const inCartQty = !browseOnly && typeof getCartItemCount === 'function' ? getCartItemCount(i.id) : 0;
  const detailHref = browseOnly
    ? `diner-dish-detail.html?id=${encodeURIComponent(i.id)}`
    : `diner-dish-detail.html?id=${encodeURIComponent(i.id)}&table=${encodeURIComponent(table)}`;

  const badges = [];
  if (i.vegetarian) badges.push('<span class="dish-diet-badge veg">🌱 Chay</span>');
  if (Number(i.spicy || 0) > 0) badges.push(`<span class="dish-diet-badge spicy">${'🌶️'.repeat(Math.min(3, Number(i.spicy)))}</span>`);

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
  const warnText = summary?.unavailableItems?.length
    ? `⚠ Có ${summary.unavailableItems.length} món tạm hết — mở giỏ để kiểm tra`
    : 'Chưa gồm 5% phí phục vụ · Gửi trực tiếp vào bếp';
  bar.innerHTML = `
    <div class="floating-cart-info">
      <span class="floating-cart-badge">${totalQty} món</span>
      <div>
        <strong>Tạm tính Bàn ${escapeHtml(table)}: ${money(subtotal)}</strong>
        <small>${escapeHtml(warnText)}</small>
      </div>
    </div>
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
  }, 350);
}

function handleAddDishWithTableCheck(menuId, qty = 1, note = '') {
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
    addToCart(menuId, qty, note);
    renderMenu();
    renderFloatingCartBar();
  }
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

  if (b.dataset.allergen) {
    const avoidInput = document.querySelector('#taste-avoid');
    if (avoidInput) {
      const token = b.dataset.allergen;
      const parts = avoidInput.value.split(',').map(x => x.trim()).filter(Boolean);
      const idx = parts.findIndex(x => x.toLowerCase() === token.toLowerCase());
      if (idx >= 0) {
        parts.splice(idx, 1);
        b.classList.remove('active');
      } else {
        parts.push(token);
        b.classList.add('active');
      }
      avoidInput.value = parts.join(', ');
    }
    return;
  }

  if (b.dataset.action === 'clear-taste-avoid') {
    const avoidInput = document.querySelector('#taste-avoid');
    if (avoidInput) avoidInput.value = '';
    document.querySelectorAll('.allergen-chip.active').forEach(c => c.classList.remove('active'));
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
    handleAddDishWithTableCheck(menuId, 1, '');
    return;
  }
  if (b.dataset.stepDish) {
    const dishId = b.dataset.stepDish;
    const delta = Number(b.dataset.delta || 0);
    if (typeof stepCartDish === 'function') {
      stepCartDish(dishId, delta);
      renderMenu();
      renderFloatingCartBar();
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
    menuFilters = { q: '', category: 'Tất cả', sort: 'popular' };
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

document.addEventListener('input', e => {
  if (e.target.id === 'menu-search') {
    debouncedMenuSearch(e.target.value);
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
