// ==========================================================================
// js/diner-dish-detail.js - Chi tiết món ăn & Tùy chỉnh khẩu phần theo bàn
// ==========================================================================

function estimateNutrition(item) {
  const cat = String(item.category || '');
  if (cat === 'Đồ uống') return { cal: '~140 kcal', protein: '2 g' };
  if (cat === 'Tráng miệng') return { cal: '~320 kcal', protein: '6 g' };
  if (cat === 'Khai vị') return { cal: '~240 kcal', protein: '9 g' };
  if (cat === 'Món chay') return { cal: '~360 kcal', protein: '16 g' };
  if (cat === 'Bữa sáng') return { cal: '~390 kcal', protein: '18 g' };
  return { cal: '~540 kcal', protein: '34 g' };
}

function clampDishQty(val) {
  const parsed = Number.parseInt(val, 10);
  if (Number.isNaN(parsed) || parsed < 1) return 1;
  return Math.min(10, parsed);
}

function getQuickNotesForDish(item) {
  const cat = String(item?.category || '');
  if (cat === 'Đồ uống') {
    return ['Ít đá', 'Không đá', 'Ít đường', 'Không đường', 'Mang ra trước'];
  }
  if (cat === 'Tráng miệng') {
    return ['Ít ngọt', 'Mang ra sau cùng', 'Thêm muỗng'];
  }
  return ['Không hành', 'Ít cay', 'Không cay', 'Sốt để riêng', 'Ít dầu mỡ', 'Chín kỹ'];
}

function syncQuickNoteChipStates(container, value) {
  if (!container) return;
  const parts = String(value || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  container.querySelectorAll('[data-quick-note]').forEach(btn => {
    const active = parts.includes(String(btn.dataset.quickNote || '').toLowerCase());
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function getSavedDinerAvoid() {
  try {
    const saved = JSON.parse(localStorage.getItem('menumind:dinerProfile') || '{}');
    return String(saved?.avoid || '').trim();
  } catch {
    return '';
  }
}

function findMatchedDishAllergens(dish, avoidStr) {
  if (!dish || !avoidStr) return [];
  const hay = `${dish.name || ''} ${dish.description || ''} ${(dish.tags || []).join(' ')}`;
  return avoidStr
    .split(',')
    .map(t => t.trim())
    .filter(Boolean)
    .filter(term => {
      if (typeof normalizeViText === 'function' && normalizeViText(term) === 'cay' && Number(dish.spicy || 0) > 0) return true;
      return typeof matchesSearchText === 'function' ? matchesSearchText(hay, term) : hay.toLowerCase().includes(term.toLowerCase());
    });
}

function renderComplementaryPairings(currentDish, menuItems, isCleaning = false) {
  const host = document.querySelector('#dish-pairings');
  if (!host) return;
  const targetCategories = currentDish.category === 'Đồ uống'
    ? ['Món chính', 'Khai vị', 'Tráng miệng']
    : currentDish.category === 'Tráng miệng'
      ? ['Đồ uống', 'Khai vị']
      : ['Đồ uống', 'Khai vị', 'Tráng miệng'];

  const picks = menuItems
    .filter(m => m.available && m.id !== currentDish.id && targetCategories.includes(m.category))
    .sort((a, b) => (b.orders || 0) - (a.orders || 0))
    .slice(0, 3);

  if (!picks.length) {
    host.hidden = true;
    return;
  }
  const browseOnly = typeof isBrowseOnlyMode === 'function' && isBrowseOnlyMode();
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  const locked = !browseOnly && (isCleaning || paymentLocksOrdering());
  const avoidStr = getSavedDinerAvoid();
  host.hidden = false;
  host.innerHTML = `
    <div class="section-title compact" style="margin-top:32px;">
      <div>
        <p class="kicker">Gợi ý dùng kèm</p>
        <h2>Kết hợp ngon hơn cùng món này</h2>
      </div>
    </div>
    <div class="pairings-grid">
      ${picks.map(p => {
        const pairHref = browseOnly
          ? `diner-dish-detail.html?id=${encodeURIComponent(p.id)}`
          : `diner-dish-detail.html?id=${encodeURIComponent(p.id)}&table=${encodeURIComponent(table)}`;
        const matched = findMatchedDishAllergens(p, avoidStr);
        return `
          <article class="pairing-card surface">
            <a href="${pairHref}" class="pairing-link">
              <span class="pairing-emoji" aria-hidden="true">${escapeHtml(p.emoji || '🍽️')}</span>
              <div>
                <strong>${escapeHtml(p.name)}</strong>
                <small>${escapeHtml(p.category)} · ~${p.time} phút</small>
                ${matched.length ? `<span class="allergen-warning-pill" style="margin-top:4px;">⚠ Có ${escapeHtml(matched[0])}</span>` : ''}
              </div>
            </a>
            <div class="pairing-foot">
              <strong>${money(p.price)}</strong>
              <button type="button" class="button small quiet" data-quick-pair-add="${escapeHtml(p.id)}" ${locked ? 'disabled' : ''}>+ Thêm</button>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function dishDetailPage() {
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const tables = getStore('tables', appData.tables || []);
  const params = new URLSearchParams(location.search);
  const requestedId = params.get('id');
  const container = document.querySelector('#dish-detail-container');

  const i = requestedId
    ? menuItems.find(x => x.id === requestedId)
    : menuItems[0];

  if (!i) {
    if (container) {
      container.className = '';
      container.innerHTML = emptyState(
        'Không tìm thấy món ăn này',
        'Món ăn có thể đã ngừng phục vụ hoặc đường dẫn không hợp lệ.',
        '<a class="button primary" href="diner-menu.html">Quay lại thực đơn</a>'
      );
    }
    return;
  }

  document.title = `${i.name} · MenuMind`;

  const visual = document.querySelector('#detail-visual');
  const img = document.querySelector('#dish-img');
  const fallback = document.querySelector('#dish-fallback');
  const breadcrumbCat = document.querySelector('#dish-breadcrumb-cat');
  const cat = document.querySelector('#dish-category');
  const time = document.querySelector('#dish-time');
  const rating = document.querySelector('#dish-rating');
  const tags = document.querySelector('#dish-tags');
  const tagsRow = document.querySelector('#dish-tags-row');
  const name = document.querySelector('#dish-name');
  const desc = document.querySelector('#dish-desc');
  const calEl = document.querySelector('#dish-cal');
  const proteinEl = document.querySelector('#dish-protein');
  const spicy = document.querySelector('#dish-spicy');
  const price = document.querySelector('#dish-price');
  const menuIdInput = document.querySelector('#dish-menuId');
  const total = document.querySelector('#dish-total');
  const form = document.querySelector('#dish-form');
  const qtyInput = document.querySelector('#dish-qty');
  const noteInput = document.querySelector('#dish-note');
  const quickNotesHost = document.querySelector('#dish-quick-notes');
  const allergenBanner = document.querySelector('#dish-allergen-warning');
  const tableKicker = document.querySelector('#dish-table-kicker');
  const submitBtn = form?.querySelector('button[type="submit"]');

  const nut = estimateNutrition(i);

  if (breadcrumbCat) breadcrumbCat.textContent = `${i.category} / ${i.name}`;
  if (visual) visual.className = `detail-visual tone-${String(i.id).slice(-1)}`;
  if (fallback) {
    fallback.textContent = i.emoji || '🍽️';
    fallback.hidden = true;
  }
  if (img) {
    img.hidden = false;
    img.onerror = () => {
      img.hidden = true;
      if (fallback) fallback.hidden = false;
    };
    img.src = dishImage(i);
    img.alt = i.name;
  }
  if (cat) cat.textContent = i.category;
  if (time) time.textContent = `${i.time} phút chuẩn bị`;
  if (rating) rating.textContent = `★ ${i.rating} · ${i.orders || 0} lượt gọi`;
  if (tags) tags.textContent = (i.tags || []).join(' · ');
  if (tagsRow) {
    const tagList = [...(i.tags || [])];
    if (i.vegetarian) tagList.unshift('🌱 Thuần chay');
    tagsRow.innerHTML = tagList.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('');
  }
  if (name) name.textContent = i.name;
  if (desc) desc.textContent = i.description;
  if (calEl) calEl.textContent = nut.cal;
  if (proteinEl) proteinEl.textContent = nut.protein;
  if (spicy) spicy.textContent = '🌶️'.repeat(i.spicy || 0) || 'Không cay';
  if (price) price.textContent = money(i.price);
  if (menuIdInput) menuIdInput.value = i.id;

  // Kiểm tra xung đột dị ứng từ hồ sơ đã lưu của thực khách
  if (allergenBanner) {
    const avoidStr = getSavedDinerAvoid();
    const matched = findMatchedDishAllergens(i, avoidStr);
    allergenBanner.innerHTML = matched.length
      ? `<div class="notice-banner warning" role="alert" style="margin-bottom:14px;"><div><strong>⚠ Lưu ý thành phần bạn muốn tránh</strong><p>Món này có thể chứa “${escapeHtml(matched.join(', '))}” theo hồ sơ khẩu vị bạn đã lưu.</p></div></div>`
      : '';
  }

  if (noteInput && document.activeElement !== noteInput && typeof draftStore !== 'undefined') {
    const savedNote = draftStore.get(`dish-note:${i.id}`, '');
    if (savedNote && !noteInput.value) noteInput.value = savedNote;
  }

  if (quickNotesHost) {
    const notes = getQuickNotesForDish(i);
    quickNotesHost.innerHTML = notes
      .map(n => `<button type="button" class="quick-note-chip" data-quick-note="${escapeHtml(n)}" aria-pressed="false">${escapeHtml(n)}</button>`)
      .join('');
    syncQuickNoteChipStates(quickNotesHost, noteInput?.value || '');
  }

  const currentQty = clampDishQty(qtyInput?.value || 1);
  if (qtyInput) qtyInput.value = String(currentQty);
  if (total) total.textContent = money(i.price * currentQty);
  if (form) form.dataset.price = i.price;

  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  const tableObj = tables.find(t => t.id === table);
  const isCleaning = !browseOnly && tableObj?.status === 'cleaning';

  if (tableKicker) {
    tableKicker.innerHTML = browseOnly
      ? `Tùy chỉnh món · Chế độ xem tham khảo`
      : `Tùy chỉnh món · Bàn ${escapeHtml(table)}${isCleaning ? ' (Đang dọn dẹp)' : ''}`;
  }

  if (submitBtn) {
    if (!i.available) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Món tạm hết hàng';
    } else if (isCleaning) {
      submitBtn.disabled = true;
      submitBtn.textContent = `Bàn ${table} đang dọn dẹp`;
    } else if (!browseOnly && paymentLocksOrdering()) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Phiên bàn đã khóa gọi món';
    } else {
      submitBtn.disabled = false;
      submitBtn.textContent = browseOnly ? 'Chọn bàn & Thêm vào giỏ' : `Thêm vào giỏ Bàn ${table}`;
    }
  }

  renderComplementaryPairings(i, menuItems, isCleaning);
  if (typeof updateCartCount === 'function') updateCartCount();
}

function finalizeDishAdd(menuId, qty, note, form) {
  if (typeof addToCart === 'function') {
    if (!addToCart(menuId, qty, note)) return;
  }
  if (typeof draftStore !== 'undefined') {
    draftStore.clear(`dish-note:${menuId}`);
  }
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  const noteInput = form?.querySelector('#dish-note');
  if (noteInput) noteInput.value = '';
  syncQuickNoteChipStates(document.querySelector('#dish-quick-notes'), '');
  const postBox = document.querySelector('#post-add-actions');
  if (postBox) {
    postBox.hidden = false;
    postBox.innerHTML = `
      <p>✓ Đã thêm ${qty} phần vào giỏ Bàn ${escapeHtml(table)}</p>
      <div>
        <a class="button small quiet" href="diner-menu.html">Tiếp tục xem thực đơn</a>
        <a class="button small primary" href="diner-table-order.html">Xem giỏ &amp; Gửi đơn</a>
      </div>
    `;
  }
  dishDetailPage();
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.step) {
    const q = document.querySelector('#dish-qty');
    if (q) {
      q.value = String(clampDishQty((+q.value || 1) + +b.dataset.step));
      q.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return;
  }
  if (b.dataset.quickNote) {
    const noteInput = document.querySelector('#dish-note');
    if (!noteInput) return;
    const token = b.dataset.quickNote;
    const parts = noteInput.value.split(',').map(s => s.trim()).filter(Boolean);
    const idx = parts.findIndex(s => s.toLowerCase() === token.toLowerCase());
    if (idx >= 0) parts.splice(idx, 1);
    else parts.push(token);
    noteInput.value = parts.join(', ').slice(0, 120);
    noteInput.dispatchEvent(new Event('input', { bubbles: true }));
    syncQuickNoteChipStates(document.querySelector('#dish-quick-notes'), noteInput.value);
    return;
  }
  if (b.dataset.quickPairAdd) {
    const pairId = b.dataset.quickPairAdd;
    if (typeof isBrowseOnlyMode === 'function' && isBrowseOnlyMode() && typeof showTablePickerDialog === 'function') {
      showTablePickerDialog({
        onSelect: () => {
          if (typeof addToCart === 'function') addToCart(pairId, 1, '');
          dishDetailPage();
        }
      });
      return;
    }
    if (typeof addToCart === 'function') {
      addToCart(pairId, 1, '');
      dishDetailPage();
    }
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'dish-qty') {
    const form = document.querySelector('#dish-form');
    const totalEl = document.querySelector('#dish-total');
    const clamped = clampDishQty(e.target.value);
    if (String(e.target.value).trim() !== '' && (+e.target.value > 10 || +e.target.value < 1)) {
      e.target.value = String(clamped);
    }
    if (form && totalEl) {
      totalEl.textContent = money(+form.dataset.price * clamped);
    }
  }
  if (e.target.id === 'dish-note') {
    const menuId = document.querySelector('#dish-menuId')?.value || '';
    if (menuId && typeof draftStore !== 'undefined') {
      draftStore.set(`dish-note:${menuId}`, e.target.value);
    }
    syncQuickNoteChipStates(document.querySelector('#dish-quick-notes'), e.target.value);
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'dish-qty') {
    const clamped = clampDishQty(e.target.value);
    e.target.value = String(clamped);
    const form = document.querySelector('#dish-form');
    const totalEl = document.querySelector('#dish-total');
    if (form && totalEl) {
      totalEl.textContent = money(+form.dataset.price * clamped);
    }
  }
});

document.addEventListener('submit', e => {
  const f = e.target;
  if (f.id !== 'dish-form') return;
  e.preventDefault();
  const fd = new FormData(f);
  const menuId = String(fd.get('menuId') || '');
  const qty = clampDishQty(fd.get('qty'));
  const note = String(fd.get('note') || '').trim();
  const menuItems = getStore('menuItems', appData.menuItems || []);

  if (!menuItems.some(item => item.id === menuId && item.available)) {
    toast('Món này hiện tạm hết hàng nên không thể thêm vào giỏ', 'error');
    return;
  }

  if (typeof isBrowseOnlyMode === 'function' && isBrowseOnlyMode() && typeof showTablePickerDialog === 'function') {
    showTablePickerDialog({
      onSelect: () => finalizeDishAdd(menuId, qty, note, f)
    });
    return;
  }

  finalizeDishAdd(menuId, qty, note, f);
});

bootPage(dishDetailPage);
