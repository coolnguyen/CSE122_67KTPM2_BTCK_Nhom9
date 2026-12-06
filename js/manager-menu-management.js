/**
 * ============================================================================
 * MENUMIND - MODULE QUẢN LÝ THỰC ĐƠN & BẢNG GIÁ THỜI GIAN THỰC (S12)
 * Nguyễn Hoàng Hải (SV3 - Leader)
 * ============================================================================
 */

const MGR_MENU_FILTER_KEY = 'menumind:mgrMenuFilters';
let mgrMenuFiltersRestored = false;
const selectedDishIds = new Set();

function loadMgrMenuFilters() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(MGR_MENU_FILTER_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        query: String(raw.query || ''),
        category: String(raw.category || 'all'),
        status: String(raw.status || 'all'),
        sort: String(raw.sort || 'default')
      };
    }
  } catch {}
  return { query: '', category: 'all', status: 'all', sort: 'default' };
}

function saveMgrMenuFilters() {
  try {
    sessionStorage.setItem(MGR_MENU_FILTER_KEY, JSON.stringify({
      query: (document.querySelector('#manager-menu-search')?.value || '').trim(),
      category: document.querySelector('#manager-menu-category-filter')?.value || 'all',
      status: document.querySelector('#manager-menu-status-filter')?.value || 'all',
      sort: document.querySelector('#manager-menu-sort')?.value || 'default'
    }));
  } catch {}
}

function getMenuItems() {
  return getStore('menuItems', appData.menuItems || []);
}

function syncBulkBar(visibleIds = []) {
  const bar = document.querySelector('#menu-bulk-bar');
  const countEl = document.querySelector('#menu-bulk-count');
  const allItems = getMenuItems();
  const validSet = new Set(allItems.map(i => i.id));
  [...selectedDishIds].forEach(id => {
    if (!validSet.has(id)) selectedDishIds.delete(id);
  });

  if (bar) {
    bar.hidden = selectedDishIds.size === 0;
  }
  if (countEl) {
    countEl.textContent = `Đã chọn ${selectedDishIds.size} món`;
  }
  const selectAll = document.querySelector('#menu-select-all');
  if (selectAll && visibleIds.length) {
    const selectedVisible = visibleIds.filter(id => selectedDishIds.has(id)).length;
    selectAll.checked = selectedVisible === visibleIds.length;
    selectAll.indeterminate = selectedVisible > 0 && selectedVisible < visibleIds.length;
  }
}

function syncDynamicCategoryFilter(allItems) {
  const catSelect = document.querySelector('#manager-menu-category-filter');
  if (!catSelect) return;
  const currentVal = catSelect.value || 'all';
  const defaultCats = ['Món chính', 'Khai vị', 'Món chay', 'Bữa sáng', 'Tráng miệng', 'Đồ uống'];
  const cats = [...new Set([...defaultCats, ...(allItems || []).map(i => i.category).filter(Boolean)])];
  catSelect.innerHTML = `<option value="all">Tất cả danh mục</option>` +
    cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  catSelect.value = cats.includes(currentVal) ? currentVal : 'all';
}

function renderMenuTableRows(items) {
  return items.map(item => `
    <tr class="${selectedDishIds.has(item.id) ? 'is-selected' : ''}">
      <td class="col-select" data-label="Chọn">
        <input type="checkbox" data-select-dish="${escapeHtml(item.id)}" ${selectedDishIds.has(item.id) ? 'checked' : ''} aria-label="Chọn món ${escapeHtml(item.name)}">
      </td>
      <td data-label="Món">
        <div class="table-title">
          <span class="tiny-food" data-dish-id="${escapeHtml(item.id)}">
            ${dishPicture(item, 'tiny-food-photo')}
          </span>
          <div>
            <strong>${escapeHtml(item.name)}</strong>
            <small>${item.time || 15} phút · ★ ${item.rating || '5.0'}${item.vegetarian ? ' · 🌱 Chay' : ''}${item.spicy ? ' · ' + '🌶️'.repeat(Math.min(3, item.spicy)) : ''}</small>
          </div>
        </div>
      </td>
      <td data-label="Danh mục">${escapeHtml(item.category)}</td>
      <td data-label="Giá">
        <button type="button" class="link-button" data-quick-price="${escapeHtml(item.id)}" title="Bấm để sửa nhanh giá món"><strong>${money(item.price)}</strong> ✎</button>
      </td>
      <td data-label="Lượt gọi">${item.orders || 0}</td>
      <td data-label="Trạng thái">${badge(item.available ? 'active' : 'inactive')}</td>
      <td data-label="Thao tác">
        <div class="row-action-group">
          <button type="button" class="link-button" data-edit-dish="${escapeHtml(item.id)}">Sửa</button>
          <button type="button" class="link-button" data-dup-dish="${escapeHtml(item.id)}">Nhân bản</button>
          <button 
            type="button"
            class="link-button ${item.available ? 'danger-text' : ''}" 
            data-toggle-dish="${escapeHtml(item.id)}">
            ${item.available ? 'Tạm ẩn' : 'Mở bán'}
          </button>
          <button type="button" class="link-button danger-text" data-delete-dish="${escapeHtml(item.id)}">Xóa</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function applyMenuFilters(restoreFocusSelector = '') {
  const allItems = getMenuItems();
  syncDynamicCategoryFilter(allItems);

  if (!mgrMenuFiltersRestored) {
    mgrMenuFiltersRestored = true;
    const saved = loadMgrMenuFilters();
    const s = document.querySelector('#manager-menu-search');
    const c = document.querySelector('#manager-menu-category-filter');
    const st = document.querySelector('#manager-menu-status-filter');
    const so = document.querySelector('#manager-menu-sort');
    if (s) s.value = saved.query;
    if (c && [...c.options].some(o => o.value === saved.category)) c.value = saved.category;
    if (st) st.value = saved.status;
    if (so) so.value = saved.sort;
  }

  const query = (document.querySelector('#manager-menu-search')?.value || '').trim();
  const categoryFilter = document.querySelector('#manager-menu-category-filter')?.value || 'all';
  const statusFilter = document.querySelector('#manager-menu-status-filter')?.value || 'all';
  const sortMode = document.querySelector('#manager-menu-sort')?.value || 'default';

  const filtered = allItems.filter(item => {
    const searchable = `${item.name || ''} ${item.category || ''} ${item.description || ''} ${(item.tags || []).join(' ')}`;
    const matchesQuery = typeof matchesSearchText === 'function'
      ? matchesSearchText(searchable, query)
      : (!query || searchable.toLowerCase().includes(query.toLowerCase()));
    const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'available' ? item.available : !item.available);
    return matchesQuery && matchesCategory && matchesStatus;
  });

  if (sortMode === 'orders-desc') {
    filtered.sort((a, b) => (Number(b.orders) || 0) - (Number(a.orders) || 0));
  } else if (sortMode === 'price-asc') {
    filtered.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
  } else if (sortMode === 'price-desc') {
    filtered.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
  } else if (sortMode === 'time-asc') {
    filtered.sort((a, b) => (Number(a.time) || 15) - (Number(b.time) || 15));
  } else if (sortMode === 'name-asc') {
    filtered.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi'));
  }

  const tableEl = document.querySelector('#manager-menu-table');
  const countBadge = document.querySelector('#menu-count-badge');
  const hasAnyFilter = Boolean(query || categoryFilter !== 'all' || statusFilter !== 'all' || sortMode !== 'default');

  if (countBadge) {
    const baseText = `Hiển thị ${filtered.length}/${allItems.length} món ăn (${allItems.filter(i => i.available).length} đang mở bán)`;
    countBadge.innerHTML = hasAnyFilter
      ? `${escapeHtml(baseText)} · <button type="button" class="link-button" data-reset-menu-filters="1" style="font-size:.78rem;">✕ Đặt lại bộ lọc</button>`
      : escapeHtml(baseText);
  }

  if (!tableEl) return;

  if (filtered.length === 0) {
    tableEl.innerHTML = `
      <div class="table-empty-state">
        <span class="empty-icon" aria-hidden="true">🔍</span>
        <h3>Không tìm thấy món ăn phù hợp</h3>
        <p>Không có món nào khớp với từ khóa tìm kiếm và bộ lọc hiện tại.</p>
        <button type="button" class="button quiet" id="btn-reset-menu-filters">Xóa bộ lọc</button>
      </div>
    `;
  } else {
    tableEl.innerHTML = `
      <table>
        <thead>
          <tr>
            <th scope="col" class="col-select">
              <input type="checkbox" id="menu-select-all" aria-label="Chọn tất cả món đang hiển thị">
            </th>
            <th scope="col">Món</th>
            <th scope="col">Danh mục</th>
            <th scope="col">Giá</th>
            <th scope="col">Lượt gọi</th>
            <th scope="col">Trạng thái</th>
            <th scope="col">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${renderMenuTableRows(filtered)}
        </tbody>
      </table>
    `;
  }

  syncBulkBar(filtered.map(i => i.id));
  if (restoreFocusSelector) {
    document.querySelector(restoreFocusSelector)?.focus?.();
  }
}

function managerMenuPage() {
  applyMenuFilters();
}

function openQuickPriceDialog(dishId, triggerEl = null) {
  const items = getMenuItems();
  const dish = items.find(x => x.id === dishId);
  if (!dish || !document.body) return;
  document.querySelector('#quick-price-dialog')?.remove();

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'quick-price-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'quick-price-title');
  dialogEl.innerHTML = `
    <div class="dialog-head">
      <h2 id="quick-price-title">Sửa nhanh giá · ${escapeHtml(dish.name)}</h2>
      <button type="button" class="icon-button" data-close="quick-price-dialog" aria-label="Đóng">×</button>
    </div>
    <form id="quick-price-form" class="dialog-body">
      <div class="form-field">
        <label for="quick-price-input">Giá bán mới (VND · tối thiểu 1.000₫)</label>
        <input id="quick-price-input" name="price" type="number" min="1000" max="50000000" step="1000" value="${Number(dish.price || 10000)}" required>
      </div>
      <div class="quick-note-chips">
        <button type="button" class="quick-note-chip" data-qp-delta="-10000">−10k</button>
        <button type="button" class="quick-note-chip" data-qp-delta="-5000">−5k</button>
        <button type="button" class="quick-note-chip" data-qp-delta="5000">+5k</button>
        <button type="button" class="quick-note-chip" data-qp-delta="10000">+10k</button>
        <button type="button" class="quick-note-chip" data-qp-delta="20000">+20k</button>
      </div>
      <div class="dialog-actions">
        <button type="button" class="button quiet" data-close="quick-price-dialog">Hủy</button>
        <button type="submit" class="button primary">Cập nhật giá</button>
      </div>
    </form>
  `;

  dialogEl.addEventListener('click', ev => {
    const deltaBtn = ev.target.closest('[data-qp-delta]');
    if (deltaBtn) {
      const inp = dialogEl.querySelector('#quick-price-input');
      if (inp) {
        const next = Math.max(1000, Math.round((Number(inp.value || 0) + Number(deltaBtn.dataset.qpDelta || 0)) / 1000) * 1000);
        inp.value = String(next);
      }
    }
  });

  dialogEl.addEventListener('submit', ev => {
    ev.preventDefault();
    const nextPrice = Math.round(Number(dialogEl.querySelector('#quick-price-input')?.value || 0));
    if (!Number.isFinite(nextPrice) || nextPrice < 1000 || nextPrice > 50000000) {
      toast('Giá món hợp lệ từ 1.000₫ đến 50.000.000₫', 'error');
      return;
    }
    const all = getMenuItems();
    const target = all.find(x => x.id === dishId);
    if (!target) return;
    const prevPrice = Number(target.price || 0);
    target.price = nextPrice;
    setStore('menuItems', all);
    appData.menuItems = all;
    if (typeof updateMenuRemote === 'function') updateMenuRemote(target).catch(console.warn);
    closeDialogSafe(dialogEl);
    applyMenuFilters(`[data-quick-price="${dishId}"]`);
    toast(`Đã đổi giá "${target.name}": ${money(prevPrice)} → ${money(nextPrice)}`, {
      tone: 'success',
      actionLabel: 'Hoàn tác',
      onAction: () => {
        const cur = getMenuItems();
        const item = cur.find(x => x.id === dishId);
        if (item) {
          item.price = prevPrice;
          setStore('menuItems', cur);
          appData.menuItems = cur;
          if (typeof updateMenuRemote === 'function') updateMenuRemote(item).catch(console.warn);
          applyMenuFilters();
          toast(`Đã hoàn tác giá "${item.name}" về ${money(prevPrice)}`, 'info');
        }
      }
    });
  });

  document.body.append(dialogEl);
  openDialogSafe(dialogEl, triggerEl ? { returnFocusTo: triggerEl } : {});
  const inp = dialogEl.querySelector('#quick-price-input');
  inp?.focus?.();
  inp?.select?.();
}

function openDishModal(dish = null, triggerEl = null) {
  const dialog = document.querySelector('#dish-dialog');
  const form = document.querySelector('#add-dish-form');
  const title = document.querySelector('#dialog-title');
  const editIdInput = document.querySelector('#edit-dish-id');
  const nameInput = document.querySelector('#dish-name');
  const catInput = document.querySelector('#dish-category');
  const priceInput = document.querySelector('#dish-price');
  const timeInput = document.querySelector('#dish-prep-time');
  const spicyInput = document.querySelector('#dish-spicy-level');
  const vegInput = document.querySelector('#dish-vegetarian');
  const tagsInput = document.querySelector('#dish-tags');
  const descInput = document.querySelector('#dish-description');
  const preview = document.querySelector('#dish-image-preview');
  const errBox = document.querySelector('#dish-dialog-error');

  if (!dialog || !form) return;
  form.reset();
  if (errBox) { errBox.hidden = true; errBox.textContent = ''; }
  form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  document.querySelectorAll('.field-error').forEach(el => {
    el.textContent = '';
    el.classList.remove('active');
  });
  if (preview) preview.hidden = true;

  if (dish) {
    if (title) title.textContent = `Chỉnh sửa món: ${dish.name}`;
    if (editIdInput) editIdInput.value = dish.id;
    if (nameInput) nameInput.value = dish.name || '';
    if (catInput) catInput.value = dish.category || 'Món chính';
    if (priceInput) priceInput.value = dish.price || 10000;
    if (timeInput) timeInput.value = dish.time || 15;
    if (spicyInput) spicyInput.value = String(Math.min(3, Math.max(0, Number(dish.spicy || 0))));
    if (vegInput) vegInput.checked = Boolean(dish.vegetarian);
    if (tagsInput) tagsInput.value = Array.isArray(dish.tags) ? dish.tags.join(', ') : '';
    if (descInput) descInput.value = dish.description || '';
  } else {
    if (title) title.textContent = 'Thêm món mới';
    if (editIdInput) editIdInput.value = '';
    if (vegInput) vegInput.checked = false;
    if (tagsInput) tagsInput.value = '';
  }

  openDialogSafe(dialog, triggerEl ? { returnFocusTo: triggerEl } : {});
  nameInput?.focus?.();
}

function openBulkPriceDialog() {
  if (!selectedDishIds.size || !document.body) return;
  document.querySelector('#bulk-price-dialog')?.remove();

  const items = getMenuItems();
  const targets = items.filter(i => selectedDishIds.has(i.id));
  if (!targets.length) return;

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'bulk-price-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'bulk-price-title');
  dialogEl.innerHTML = `
    <div class="dialog-head">
      <h2 id="bulk-price-title">Điều chỉnh giá hàng loạt (${targets.length} món)</h2>
      <button type="button" class="icon-button" data-close="bulk-price-dialog" aria-label="Đóng">×</button>
    </div>
    <form id="bulk-price-form" class="dialog-body">
      <div class="form-field">
        <label for="bulk-price-pct">Tỷ lệ điều chỉnh (% · nhập số dương để tăng, số âm để giảm)</label>
        <input id="bulk-price-pct" name="pct" type="number" min="-50" max="100" step="1" value="10" required>
        <small>Giá mới sẽ tự làm tròn theo bội số 1.000₫ (tối thiểu 1.000₫).</small>
      </div>
      <div class="quick-note-chips">
        <button type="button" class="quick-note-chip" data-pct-preset="-10">−10%</button>
        <button type="button" class="quick-note-chip" data-pct-preset="-5">−5%</button>
        <button type="button" class="quick-note-chip" data-pct-preset="5">+5%</button>
        <button type="button" class="quick-note-chip" data-pct-preset="10">+10%</button>
        <button type="button" class="quick-note-chip" data-pct-preset="15">+15%</button>
      </div>
      <p id="bulk-price-preview" class="fine-print" style="text-align:left;"></p>
      <div class="dialog-actions">
        <button type="button" class="button quiet" data-close="bulk-price-dialog">Hủy</button>
        <button type="submit" class="button primary">Áp dụng giá mới</button>
      </div>
    </form>
  `;

  const updatePreview = () => {
    const pct = Number(dialogEl.querySelector('#bulk-price-pct')?.value || 0);
    const sample = targets[0];
    const nextPrice = Math.max(1000, Math.round((Number(sample.price || 0) * (1 + pct / 100)) / 1000) * 1000);
    const previewEl = dialogEl.querySelector('#bulk-price-preview');
    if (previewEl) {
      previewEl.textContent = `Ví dụ "${sample.name}": ${money(sample.price)} → ${money(nextPrice)}`;
    }
  };

  dialogEl.addEventListener('input', updatePreview);
  dialogEl.addEventListener('click', ev => {
    const preset = ev.target.closest('[data-pct-preset]');
    if (preset) {
      const inp = dialogEl.querySelector('#bulk-price-pct');
      if (inp) {
        inp.value = preset.dataset.pctPreset;
        updatePreview();
      }
    }
  });
  dialogEl.addEventListener('submit', ev => {
    ev.preventDefault();
    const pct = Number(dialogEl.querySelector('#bulk-price-pct')?.value || 0);
    if (!Number.isFinite(pct) || pct < -50 || pct > 100 || pct === 0) {
      toast('Nhập tỷ lệ điều chỉnh hợp lệ từ −50% đến +100% (khác 0%)', 'error');
      return;
    }
    const all = getMenuItems();
    const prevSnapshot = all.map(x => ({ id: x.id, price: x.price }));
    let changed = 0;
    all.forEach(item => {
      if (selectedDishIds.has(item.id)) {
        item.price = Math.max(1000, Math.round((Number(item.price || 0) * (1 + pct / 100)) / 1000) * 1000);
        changed++;
        if (typeof updateMenuRemote === 'function') updateMenuRemote(item).catch(console.warn);
      }
    });
    setStore('menuItems', all);
    appData.menuItems = all;
    selectedDishIds.clear();
    closeDialogSafe(dialogEl);
    applyMenuFilters();
    toast(`Đã điều chỉnh giá ${pct > 0 ? '+' : ''}${pct}% cho ${changed} món`, {
      tone: 'success',
      actionLabel: 'Hoàn tác',
      onAction: () => {
        const cur = getMenuItems();
        prevSnapshot.forEach(snap => {
          const target = cur.find(i => i.id === snap.id);
          if (target) target.price = snap.price;
        });
        setStore('menuItems', cur);
        appData.menuItems = cur;
        applyMenuFilters();
        toast('Đã hoàn tác bảng giá cũ', 'info');
      }
    });
  });

  document.body.append(dialogEl);
  openDialogSafe(dialogEl);
  updatePreview();
  dialogEl.querySelector('#bulk-price-pct')?.focus?.();
}

const debouncedManagerMenuSearch = typeof debounce === 'function'
  ? debounce(() => {
      saveMgrMenuFilters();
      applyMenuFilters();
    }, 220)
  : () => applyMenuFilters();

document.addEventListener('input', e => {
  if (e.target.id === 'manager-menu-search') {
    debouncedManagerMenuSearch();
  }
  if (e.target.id === 'dish-name') {
    e.target.removeAttribute('aria-invalid');
    const err = document.querySelector('#err-dish-name');
    if (err) { err.textContent = ''; err.classList.remove('active'); }
  }
  if (e.target.id === 'dish-price') {
    e.target.removeAttribute('aria-invalid');
    const err = document.querySelector('#err-dish-price');
    if (err) { err.textContent = ''; err.classList.remove('active'); }
  }
  if (e.target.id === 'dish-description') {
    e.target.removeAttribute('aria-invalid');
    const err = document.querySelector('#err-dish-desc');
    if (err) { err.textContent = ''; err.classList.remove('active'); }
  }
});

document.addEventListener('change', e => {
  if (
    e.target.id === 'manager-menu-category-filter' ||
    e.target.id === 'manager-menu-status-filter' ||
    e.target.id === 'manager-menu-sort'
  ) {
    saveMgrMenuFilters();
    applyMenuFilters();
    return;
  }

  if (e.target.id === 'menu-select-all') {
    const checkboxes = document.querySelectorAll('[data-select-dish]');
    checkboxes.forEach(cb => {
      cb.checked = e.target.checked;
      const id = cb.dataset.selectDish;
      if (e.target.checked) selectedDishIds.add(id);
      else selectedDishIds.delete(id);
      cb.closest('tr')?.classList.toggle('is-selected', e.target.checked);
    });
    syncBulkBar([...checkboxes].map(cb => cb.dataset.selectDish));
    return;
  }

  if (e.target.dataset.selectDish) {
    const id = e.target.dataset.selectDish;
    if (e.target.checked) selectedDishIds.add(id);
    else selectedDishIds.delete(id);
    e.target.closest('tr')?.classList.toggle('is-selected', e.target.checked);
    const visibleIds = [...document.querySelectorAll('[data-select-dish]')].map(cb => cb.dataset.selectDish);
    syncBulkBar(visibleIds);
    return;
  }

  if (e.target.id === 'dish-category') {
    const vegInput = document.querySelector('#dish-vegetarian');
    if (vegInput && e.target.value === 'Món chay') {
      vegInput.checked = true;
    }
  }

  if (e.target.id === 'dish-image') {
    const preview = document.querySelector('#dish-image-preview');
    const image = preview?.querySelector('img');
    const file = e.target.files?.[0];
    if (!preview || !image || !file) {
      if (preview) preview.hidden = true;
      return;
    }
    try {
      if (typeof validateMenuImage === 'function') validateMenuImage(file);
      if (image.dataset.objectUrl) URL.revokeObjectURL(image.dataset.objectUrl);
      const objectUrl = URL.createObjectURL(file);
      image.dataset.objectUrl = objectUrl;
      image.src = objectUrl;
      const caption = preview.querySelector('figcaption');
      if (caption) caption.textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`;
      preview.hidden = false;
    } catch (err) {
      e.target.value = '';
      preview.hidden = true;
      toast(err.message || 'Tệp ảnh không hợp lệ', 'error');
    }
  }
});

function setDishAvailability(dishId, available, restoreFocus = false) {
  const items = getMenuItems();
  const item = items.find(x => x.id === dishId);
  if (!item) return null;
  item.available = Boolean(available);
  setStore('menuItems', items);
  appData.menuItems = items;
  applyMenuFilters(restoreFocus ? `[data-toggle-dish="${dishId}"]` : '');
  if (typeof updateMenuRemote === 'function') {
    updateMenuRemote(item).catch(console.warn);
  }
  return item;
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.id === 'btn-open-add-dish') {
    openDishModal(null, b);
    return;
  }

  if (b.dataset.quickPrice) {
    openQuickPriceDialog(b.dataset.quickPrice, b);
    return;
  }

  if (b.dataset.bulkMenu) {
    const mode = b.dataset.bulkMenu;
    if (mode === 'clear') {
      selectedDishIds.clear();
      applyMenuFilters();
      return;
    }
    if (mode === 'price') {
      openBulkPriceDialog();
      return;
    }
    if (mode === 'enable' || mode === 'disable') {
      const nextAvail = mode === 'enable';
      const count = selectedDishIds.size;
      if (!count) return;
      const ok = typeof confirmAction === 'function'
        ? await confirmAction({
            title: `${nextAvail ? 'Mở bán' : 'Tạm ẩn'} ${count} món đã chọn`,
            message: `Thực đơn thực khách sẽ được cập nhật tức thì cho ${count} món này.`,
            confirmLabel: nextAvail ? `Mở bán ${count} món` : `Tạm ẩn ${count} món`,
            tone: nextAvail ? 'primary' : 'danger'
          })
        : true;
      if (!ok) return;

      const items = getMenuItems();
      const prevSnap = items.map(x => ({ id: x.id, available: Boolean(x.available) }));
      items.forEach(item => {
        if (selectedDishIds.has(item.id)) {
          item.available = nextAvail;
          if (typeof updateMenuRemote === 'function') updateMenuRemote(item).catch(console.warn);
        }
      });
      setStore('menuItems', items);
      appData.menuItems = items;
      selectedDishIds.clear();
      applyMenuFilters();
      if (typeof announceSR === 'function') announceSR(`Đã ${nextAvail ? 'mở bán' : 'tạm ẩn'} ${count} món`);
      toast(`Đã ${nextAvail ? 'mở bán' : 'tạm ẩn'} ${count} món ăn`, {
        tone: 'info',
        actionLabel: 'Hoàn tác',
        onAction: () => {
          const cur = getMenuItems();
          prevSnap.forEach(s => {
            const t = cur.find(i => i.id === s.id);
            if (t) t.available = s.available;
          });
          setStore('menuItems', cur);
          appData.menuItems = cur;
          applyMenuFilters();
          toast('Đã hoàn tác thao tác hàng loạt trên thực đơn', 'info');
        }
      });
      return;
    }
  }

  if (b.dataset.editDish) {
    const items = getMenuItems();
    const item = items.find(x => x.id === b.dataset.editDish);
    if (item) openDishModal(item, b);
    return;
  }

  if (b.dataset.dupDish) {
    const dupId = b.dataset.dupDish;
    const run = async () => {
      const items = getMenuItems();
      const src = items.find(x => x.id === dupId);
      if (!src) return;
      let copyName = `${src.name} (Bản sao)`;
      let suffix = 2;
      while (items.some(x => String(x.name || '').toLowerCase() === copyName.toLowerCase())) {
        copyName = `${src.name} (Bản sao ${suffix++})`;
      }
      const copy = {
        ...JSON.parse(JSON.stringify(src)),
        id: uid('m'),
        name: copyName,
        orders: 0
      };
      items.unshift(copy);
      setStore('menuItems', items);
      appData.menuItems = items;
      if (typeof createMenuItemRemote === 'function') await createMenuItemRemote(copy).catch(console.warn);
      applyMenuFilters();
      toast(`Đã nhân bản món "${copy.name}"`);
    };
    if (typeof withBusyAction === 'function') await withBusyAction(b, run);
    else await run();
    return;
  }

  if (b.dataset.deleteDish) {
    const dishId = b.dataset.deleteDish;
    const items = getMenuItems();
    const idx = items.findIndex(x => x.id === dishId);
    if (idx === -1) return;
    const target = items[idx];
    const ok = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Xóa món "${target.name}"`,
          message: `Xóa món "${target.name}" khỏi thực đơn? Các đơn hàng đã đặt trước đó vẫn giữ nguyên dữ liệu lịch sử.`,
          confirmLabel: 'Xóa món',
          tone: 'danger'
        })
      : true;
    if (!ok) return;

    const removed = items.splice(idx, 1)[0];
    selectedDishIds.delete(dishId);
    setStore('menuItems', items);
    appData.menuItems = items;
    applyMenuFilters();
    toast(`Đã xóa món "${removed.name}"`, {
      tone: 'info',
      actionLabel: 'Hoàn tác',
      onAction: () => {
        const cur = getMenuItems();
        if (!cur.some(i => i.id === removed.id)) {
          cur.splice(Math.min(idx, cur.length), 0, removed);
          setStore('menuItems', cur);
          appData.menuItems = cur;
          applyMenuFilters();
          toast(`Đã khôi phục món "${removed.name}"`);
        }
      }
    });
    return;
  }

  if (b.id === 'btn-reset-menu-filters' || b.dataset.resetMenuFilters) {
    const searchInput = document.querySelector('#manager-menu-search');
    const catSelect = document.querySelector('#manager-menu-category-filter');
    const statusSelect = document.querySelector('#manager-menu-status-filter');
    const sortSelect = document.querySelector('#manager-menu-sort');
    if (searchInput) searchInput.value = '';
    if (catSelect) catSelect.value = 'all';
    if (statusSelect) statusSelect.value = 'all';
    if (sortSelect) sortSelect.value = 'default';
    saveMgrMenuFilters();
    applyMenuFilters();
    toast('Đã đặt lại bộ lọc thực đơn về mặc định');
    return;
  }

  if (b.dataset.toggleDish) {
    const dishId = b.dataset.toggleDish;
    const items = getMenuItems();
    const item = items.find(x => x.id === dishId);
    if (!item) return;

    const prevAvailable = Boolean(item.available);
    setDishAvailability(dishId, !prevAvailable, true);

    const actionText = !prevAvailable ? 'mở bán lại' : 'tạm ẩn';
    toast(`Đã ${actionText} món "${item.name}"`, {
      tone: 'info',
      actionLabel: 'Hoàn tác',
      onAction: () => {
        setDishAvailability(dishId, prevAvailable, true);
        toast(`Đã hoàn tác trạng thái món "${item.name}"`);
      }
    });
  }
});

document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id !== 'add-dish-form') return;
  e.preventDefault();

  const fd = new FormData(f);
  const editId = String(fd.get('editId') || '').trim();
  const name = String(fd.get('name') || '').trim();
  const category = String(fd.get('category') || 'Món chính');
  const price = parseInt(fd.get('price'), 10);
  const prepTime = Math.min(180, Math.max(1, parseInt(fd.get('time'), 10) || 15));
  const spicyLevel = Math.min(3, Math.max(0, parseInt(fd.get('spicy'), 10) || 0));
  const vegetarian = fd.has('vegetarian');
  const rawTags = String(fd.get('tags') || '').trim();
  const parsedTags = rawTags
    ? [...new Set(rawTags.split(',').map(s => s.trim().toLowerCase()).filter(Boolean))].slice(0, 8)
    : ['mới', category.toLowerCase()];
  const description = String(fd.get('description') || '').trim();
  const file = fd.get('image');

  const nameInput = document.querySelector('#dish-name');
  const priceInput = document.querySelector('#dish-price');
  const descInput = document.querySelector('#dish-description');
  const errName = document.querySelector('#err-dish-name');
  const errPrice = document.querySelector('#err-dish-price');
  const errDesc = document.querySelector('#err-dish-desc');
  const errBox = document.querySelector('#dish-dialog-error');
  if (errBox) { errBox.hidden = true; errBox.textContent = ''; }

  let firstInvalid = null;

  if (!name || name.length < 3) {
    if (errName) { errName.textContent = 'Tên món ăn phải có ít nhất 3 ký tự.'; errName.classList.add('active'); }
    nameInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || nameInput;
  }

  if (isNaN(price) || price < 1000 || price > 50000000) {
    if (errPrice) { errPrice.textContent = 'Giá bán hợp lệ từ 1.000₫ đến 50.000.000₫.'; errPrice.classList.add('active'); }
    priceInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || priceInput;
  }

  if (!description || description.length < 10) {
    if (errDesc) { errDesc.textContent = 'Mô tả món ăn phải có ít nhất 10 ký tự.'; errDesc.classList.add('active'); }
    descInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = firstInvalid || descInput;
  }

  const items = getMenuItems();
  const dup = items.find(x => x.id !== editId && String(x.name || '').trim().toLowerCase() === name.toLowerCase());
  if (dup && !firstInvalid) {
    if (errName) { errName.textContent = `Món "${name}" đã tồn tại trong thực đơn.`; errName.classList.add('active'); }
    nameInput?.setAttribute('aria-invalid', 'true');
    firstInvalid = nameInput;
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  const submitButton = document.querySelector('#btn-save-dish');
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = 'Đang lưu món...';
  }

  try {
    const id = editId || uid('m');
    const existingItem = editId ? items.find(x => x.id === editId) : null;

    let imagePath = existingItem?.image || 'assets/images/menu/m01.jpg';
    if (file && file.size > 0 && typeof uploadMenuImage === 'function') {
      const uploaded = await uploadMenuImage(file, id);
      if (uploaded?.publicUrl) imagePath = uploaded.publicUrl;
      else if (typeof uploaded === 'string' && uploaded) imagePath = uploaded;
    }

    if (existingItem) {
      existingItem.name = name;
      existingItem.category = category;
      existingItem.price = price;
      existingItem.time = prepTime;
      existingItem.spicy = spicyLevel;
      existingItem.vegetarian = vegetarian;
      existingItem.tags = parsedTags;
      existingItem.image = imagePath;
      existingItem.description = description;
      if (typeof updateMenuRemote === 'function') {
        await updateMenuRemote(existingItem).catch(console.warn);
      }
    } else {
      const newDish = {
        id,
        name,
        category,
        price,
        time: prepTime,
        spicy: spicyLevel,
        vegetarian,
        available: true,
        rating: 5.0,
        orders: 0,
        emoji: '🍽️',
        image: imagePath,
        description,
        tags: parsedTags
      };
      if (typeof createMenuItemRemote === 'function') {
        await createMenuItemRemote(newDish).catch(console.warn);
      }
      items.unshift(newDish);
    }

    const saved = setStore('menuItems', items);
    if (!saved) {
      throw new Error('Dung lượng lưu trữ trình duyệt đã đầy. Hãy thử chọn ảnh nhẹ hơn.');
    }
    appData.menuItems = items;

    closeDialogSafe(document.querySelector('#dish-dialog'));
    f.reset();
    const preview = document.querySelector('#dish-image-preview');
    if (preview) preview.hidden = true;

    applyMenuFilters();
    toast(existingItem ? `Đã cập nhật món "${name}"` : `Đã thêm món "${name}" vào thực đơn`);
  } catch (error) {
    if (errBox) {
      errBox.textContent = error.message || 'Không thể lưu món.';
      errBox.hidden = false;
    }
    toast(`Không thể lưu món: ${error.message}`, 'error');
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = 'Lưu món';
    }
  }
});

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (typeof isTypingTarget === 'function' && isTypingTarget(e.target)) return;
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'n' || e.key === 'N') {
    e.preventDefault();
    openDishModal(null);
  }
});

if (typeof registerPageShortcuts === 'function') {
  registerPageShortcuts([
    { keys: '/', desc: 'Tìm nhanh món ăn' },
    { keys: 'N', desc: 'Mở hộp thoại thêm món mới' }
  ]);
}

bootPage(managerMenuPage);

