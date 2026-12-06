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

function dishDetailPage() {
  const menuItems = getStore('menuItems', appData.menuItems || []);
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

  if (noteInput && document.activeElement !== noteInput && typeof draftStore !== 'undefined') {
    const savedNote = draftStore.get(`dish-note:${i.id}`, '');
    if (savedNote && !noteInput.value) noteInput.value = savedNote;
  }

  const currentQty = clampDishQty(qtyInput?.value || 1);
  if (qtyInput) qtyInput.value = String(currentQty);
  if (total) total.textContent = money(i.price * currentQty);
  if (form) form.dataset.price = i.price;

  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  if (submitBtn) {
    if (!i.available) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Món tạm hết hàng';
    } else if (!browseOnly && paymentLocksOrdering()) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Phiên bàn đã khóa gọi món';
    } else {
      submitBtn.disabled = false;
      submitBtn.textContent = browseOnly ? 'Chọn bàn & Thêm vào giỏ' : 'Thêm vào giỏ';
    }
  }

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
