// ==========================================================================
// js/manager-table-management.js - Quản lý Sơ đồ bàn & Phiên QR thời gian thực (S10)
// ==========================================================================

const TABLE_FILTER_KEY = 'menumind:tableFilters';
let tableFiltersRestored = false;
let tableQueryParamHandled = false;
let highlightedTableId = '';

function loadTableFilters() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(TABLE_FILTER_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        query: String(raw.query || ''),
        zone: String(raw.zone || 'all'),
        status: String(raw.status || 'all')
      };
    }
  } catch {}
  return { query: '', zone: 'all', status: 'all' };
}

function saveTableFilters(state) {
  try {
    sessionStorage.setItem(TABLE_FILTER_KEY, JSON.stringify(state));
  } catch {}
}

let tableFilterState = loadTableFilters();

function getTableUnpaidExposure(tableId) {
  const orders = typeof getSessionOrders === 'function'
    ? getSessionOrders(tableId)
    : getStore('orders', appData.orders || []).filter(o => o.table === tableId);
  const activeOrders = orders.filter(o => o.status !== 'cancelled');
  const payments = getStore('payments', appData.payments || []);
  const pendingPayment = payments.find(p => p.table_code === tableId && p.status === 'pending');
  const totals = typeof calculateSessionTotals === 'function'
    ? calculateSessionTotals(activeOrders)
    : { subtotal: activeOrders.reduce((sum, o) => sum + calculateOrderTotal(o), 0), serviceFee: 0, vatAmount: 0, grandTotal: activeOrders.reduce((sum, o) => sum + calculateOrderTotal(o), 0) };
  const unpaidTotal = totals.grandTotal;
  return {
    activeOrders,
    pendingPayment,
    totals,
    unpaidTotal,
    hasUnpaidRisk: Boolean(pendingPayment) || unpaidTotal > 0
  };
}

function renderServiceCallsBanner() {
  const banner = document.querySelector('#service-calls-banner');
  if (!banner) return;
  const openCalls = (typeof getServiceCalls === 'function' ? getServiceCalls() : [])
    .filter(c => c && c.status === 'open');
  if (!openCalls.length) {
    banner.hidden = true;
    banner.innerHTML = '';
    return;
  }
  banner.hidden = false;
  banner.innerHTML = `
    <div class="service-calls-head">
      <strong>🔔 Yêu cầu hỗ trợ tại bàn (${openCalls.length})</strong>
      <small>Nhấn xác nhận sau khi nhân viên phục vụ đã xử lý</small>
    </div>
    <div class="service-calls-list">
      ${openCalls.map(c => {
        const mins = Math.max(0, Math.floor((Date.now() - new Date(c.createdAt).getTime()) / 60000));
        return `
          <div class="service-call-row">
            <div>
              <strong>Bàn ${escapeHtml(c.table)}</strong> · <span>${escapeHtml(c.reason)}</span>
              ${c.note ? `<small> — ${escapeHtml(c.note)}</small>` : ''}
              <small class="service-call-age"> (${mins === 0 ? 'vừa gửi' : `${mins} phút trước`})</small>
            </div>
            <button type="button" class="button small primary" data-resolve-call="${escapeHtml(c.id)}">✓ Đã hỗ trợ</button>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderZoneChips(tables) {
  const host = document.querySelector('#table-zone-chips');
  if (!host) return;
  const zones = [...new Set(tables.map(t => t.zone).filter(Boolean))];
  if (tableFilterState.zone !== 'all' && !zones.includes(tableFilterState.zone)) {
    tableFilterState.zone = 'all';
    saveTableFilters(tableFilterState);
  }
  const allZones = [{ key: 'all', label: `Tất cả (${tables.length})` }, ...zones.map(z => ({
    key: z,
    label: `${z} (${tables.filter(t => t.zone === z).length})`
  }))];
  host.innerHTML = allZones.map(z => `
    <button type="button" class="zone-chip ${tableFilterState.zone === z.key ? 'active' : ''}" data-filter-zone="${escapeHtml(z.key)}" aria-pressed="${tableFilterState.zone === z.key ? 'true' : 'false'}">${escapeHtml(z.label)}</button>
  `).join('');
}

function adminTablesPage() {
  const tables = getStore('tables', appData.tables || []);
  const payments = getStore('payments', appData.payments || []);

  if (!tableFiltersRestored) {
    tableFiltersRestored = true;
    const searchEl = document.querySelector('#table-search');
    const statusEl = document.querySelector('#table-status-filter');
    if (searchEl) searchEl.value = tableFilterState.query;
    if (statusEl) statusEl.value = tableFilterState.status;
  }

  const totalEl = document.querySelector('#tables-total-count');
  const availEl = document.querySelector('#tables-available-count');
  const occEl = document.querySelector('#tables-occupied-count');
  const cleanEl = document.querySelector('#tables-cleaning-count');
  const batchCleanBtn = document.querySelector('#btn-batch-clean');
  const countEl = document.querySelector('#table-filter-count');
  const grid = document.querySelector('#admin-table-grid');

  const cleaningCount = tables.filter(t => t.status === 'cleaning').length;
  if (totalEl) totalEl.textContent = tables.length;
  if (availEl) availEl.textContent = tables.filter(t => t.status === 'available').length;
  if (occEl) occEl.textContent = tables.filter(t => t.status === 'occupied').length;
  if (cleanEl) cleanEl.textContent = cleaningCount;
  if (batchCleanBtn) {
    batchCleanBtn.hidden = cleaningCount === 0;
    batchCleanBtn.textContent = `✓ Dọn xong tất cả (${cleaningCount})`;
  }

  renderServiceCallsBanner();
  renderZoneChips(tables);

  const filterTables = list => list.filter(t => {
    const hasPending = payments.some(p => p.table_code === t.id && p.status === 'pending');
    const matchZone = tableFilterState.zone === 'all' || t.zone === tableFilterState.zone;
    const matchStatus = tableFilterState.status === 'all'
      || (tableFilterState.status === 'pending' ? hasPending : t.status === tableFilterState.status);
    const searchable = `${t.id} ${t.zone || ''} ${statusLabel(t.status)} ${t.seats} cho`;
    const matchQuery = typeof matchesSearchText === 'function'
      ? matchesSearchText(searchable, tableFilterState.query)
      : (!tableFilterState.query || searchable.toLowerCase().includes(tableFilterState.query.toLowerCase()));
    return matchZone && matchStatus && matchQuery;
  });

  let filtered = filterTables(tables);

  // Hỗ trợ mở trực tiếp từ Bảng lệnh (?table=A01) — xóa bộ lọc xung đột TRƯỚC khi render lưới
  let deepLinkTable = '';
  if (!tableQueryParamHandled) {
    tableQueryParamHandled = true;
    const paramTable = typeof sanitizeTableCode === 'function'
      ? sanitizeTableCode(new URLSearchParams(location.search).get('table'))
      : '';
    if (paramTable && tables.some(t => t.id === paramTable)) {
      deepLinkTable = paramTable;
      highlightedTableId = paramTable;
      if (!filtered.some(t => t.id === paramTable)) {
        tableFilterState = { query: '', zone: 'all', status: 'all' };
        saveTableFilters(tableFilterState);
        const searchEl = document.querySelector('#table-search');
        const statusEl = document.querySelector('#table-status-filter');
        if (searchEl) searchEl.value = '';
        if (statusEl) statusEl.value = 'all';
        renderZoneChips(tables);
        filtered = filterTables(tables);
      }
    }
  }

  if (countEl) {
    const hasFilter = tableFilterState.query || tableFilterState.zone !== 'all' || tableFilterState.status !== 'all';
    countEl.innerHTML = hasFilter
      ? `Đang hiển thị ${filtered.length}/${tables.length} bàn phù hợp bộ lọc · <button type="button" class="link-button" data-reset-table-filters="1" style="font-size:.78rem;">✕ Đặt lại bộ lọc</button>`
      : `Tổng ${tables.length} bàn trong sơ đồ`;
  }

  if (grid) {
    grid.innerHTML = filtered.length
      ? tableGrid(filtered)
      : `<div class="table-grid-empty">
           <p>Không có bàn nào khớp với bộ lọc hiện tại.</p>
           <button type="button" class="button quiet small" id="btn-reset-table-filters" data-reset-table-filters="1">Đặt lại bộ lọc</button>
         </div>`;
  }

  if (deepLinkTable) {
    const card = document.querySelector(`.admin-table[data-table-card="${deepLinkTable}"]`);
    card?.classList.add('is-highlighted');
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    card?.scrollIntoView?.({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'center' });
    openTableInspectorDialog(deepLinkTable);
  }
}

function tableGrid(tables) {
  const orders = getStore('orders', appData.orders || []);
  const payments = getStore('payments', appData.payments || []);
  const openCalls = (typeof getServiceCalls === 'function' ? getServiceCalls() : [])
    .filter(c => c && c.status === 'open');

  return tables.map(t => {
    const sessionOrders = (typeof getSessionOrders === 'function' ? getSessionOrders(t.id) : orders.filter(o => o.table === t.id))
      .filter(o => o.status !== 'cancelled');
    const activeOrders = sessionOrders.filter(o => ['new', 'cooking', 'ready'].includes(o.status));
    const pendingPayment = payments.find(p => p.table_code === t.id && p.status === 'pending');
    const tableCalls = openCalls.filter(c => c.table === t.id);

    let activityLine = `${escapeHtml(t.zone)} · ${t.seats} chỗ`;
    if (pendingPayment) {
      activityLine += ` · 💳 Chờ thu ${money(pendingPayment.amount)}`;
    } else if (activeOrders.length > 0 && t.status === 'occupied') {
      activityLine += ` · 🍳 ${activeOrders.length} đơn đang chế biến`;
    } else if (sessionOrders.length > 0 && t.status === 'occupied') {
      activityLine += ` · ✓ Đã phục vụ ${sessionOrders.length} đơn`;
    }

    const callBadge = tableCalls.length
      ? `<p class="table-call-chip">🔔 ${escapeHtml(tableCalls[0].reason)}${tableCalls.length > 1 ? ` (+${tableCalls.length - 1})` : ''}</p>`
      : '';

    return `
      <article class="admin-table ${escapeHtml(t.status)} ${highlightedTableId === t.id ? 'is-highlighted' : ''}" data-table-card="${escapeHtml(t.id)}">
        <header>
          <strong>${escapeHtml(t.id)}</strong>
          ${badge(pendingPayment ? 'pending' : t.status)}
        </header>
        <p>${activityLine}</p>
        ${callBadge}
        <label>Trạng thái
          <select data-table-status="${escapeHtml(t.id)}" data-prev-status="${escapeHtml(t.status)}">
            ${['available', 'occupied', 'reserved', 'cleaning'].map(s => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${statusLabel(s)}</option>`).join('')}
          </select>
        </label>
        <div class="table-session-actions">
          ${t.status === 'cleaning'
            ? `<button type="button" class="button small primary" data-finish-clean="${escapeHtml(t.id)}">✓ Đã dọn xong</button>`
            : t.status === 'occupied'
              ? `<button type="button" class="button small quiet" data-view-qr="${escapeHtml(t.id)}">Xem QR</button>
                 <button type="button" class="button small primary" data-create-qr="${escapeHtml(t.id)}">Cấp QR mới</button>`
              : `<button type="button" class="button small primary" data-create-qr="${escapeHtml(t.id)}">Cấp QR mới</button>`
          }
          <button type="button" class="button small quiet" data-inspect-table="${escapeHtml(t.id)}">Chi tiết</button>
          <button type="button" class="button small quiet" data-close-qr="${escapeHtml(t.id)}" ${t.status === 'available' ? 'disabled' : ''}>Kết thúc lượt</button>
        </div>
        <div class="table-card-tools">
          <button type="button" class="link-button" data-edit-table="${escapeHtml(t.id)}">Sửa bàn</button>
          <button type="button" class="link-button danger-text" data-delete-table="${escapeHtml(t.id)}">Xóa</button>
        </div>
      </article>
    `;
  }).join('');
}

function openTableDialogForEdit(table = null, returnFocusTo = null) {
  const dialog = document.querySelector('#table-dialog');
  const form = document.querySelector('#add-table-form');
  const titleEl = document.querySelector('#table-dialog-title');
  const origIdEl = document.querySelector('#edit-table-orig-id');
  const idInput = document.querySelector('#new-table-id');
  const seatsInput = document.querySelector('#new-table-seats');
  const zoneSelect = document.querySelector('#new-table-zone');
  const submitBtn = document.querySelector('#btn-submit-table');
  const errBox = document.querySelector('#table-dialog-error');
  if (!dialog || !form) return;

  form.reset();
  if (errBox) { errBox.hidden = true; errBox.textContent = ''; }
  idInput?.removeAttribute('aria-invalid');
  seatsInput?.removeAttribute('aria-invalid');

  if (table) {
    if (titleEl) titleEl.textContent = `Chỉnh sửa Bàn ${table.id}`;
    if (origIdEl) origIdEl.value = table.id;
    if (idInput) { idInput.value = table.id; idInput.readOnly = true; }
    if (seatsInput) seatsInput.value = table.seats || 4;
    if (zoneSelect) zoneSelect.value = table.zone || 'Cửa sổ';
    if (submitBtn) submitBtn.textContent = 'Lưu thay đổi';
  } else {
    if (titleEl) titleEl.textContent = 'Thêm bàn mới';
    if (origIdEl) origIdEl.value = '';
    if (idInput) { idInput.value = ''; idInput.readOnly = false; }
    if (seatsInput) seatsInput.value = 4;
    if (submitBtn) submitBtn.textContent = 'Tạo bàn';
  }
  openDialogSafe(dialog, returnFocusTo ? { returnFocusTo } : {});
  (table ? seatsInput : idInput)?.focus?.();
}

function buildTableInspectorInnerHtml(table) {
  const tableId = table.id;
  const exposure = getTableUnpaidExposure(tableId);
  const sessions = typeof getLocalSessions === 'function' ? getLocalSessions() : {};
  const session = sessions[tableId];
  const openCalls = (typeof getServiceCalls === 'function' ? getServiceCalls() : [])
    .filter(c => c && c.status === 'open' && c.table === tableId);

  const ordersHtml = exposure.activeOrders.length
    ? `<ul class="inspector-order-list">
        ${exposure.activeOrders.map(o => `
          <li>
            <div>
              <strong>${escapeHtml(o.id)}</strong> · ${badge(o.status)}
              <small>${(o.items || []).filter(i => !i.voided).map(i => `${i.qty}× ${escapeHtml(i.name || i.menuId)}`).join(', ')}</small>
            </div>
            <b>${money(calculateOrderTotal(o))}</b>
          </li>
        `).join('')}
      </ul>`
    : '<p class="fine-print" style="text-align:left;margin:6px 0 0;">Chưa có đơn hàng nào trong phiên hiện tại.</p>';

  return `
    <div class="dialog-head">
      <div>
        <p class="kicker">Chi tiết vận hành bàn</p>
        <h2 id="table-inspector-title">Bàn ${escapeHtml(table.id)} · ${escapeHtml(table.zone)} (${table.seats} chỗ)</h2>
      </div>
      <button type="button" class="icon-button" data-close="table-inspector-dialog" aria-label="Đóng">×</button>
    </div>
    <div class="dialog-body">
      <div class="inspector-meta-grid">
        <div><span>Trạng thái</span><strong>${badge(exposure.pendingPayment ? 'pending' : table.status)}</strong></div>
        <div><span>Tạm tính phiên</span><strong>${money(exposure.unpaidTotal)}</strong></div>
        <div><span>Phiên QR</span><strong>${session?.expires_at ? `Hết hạn ${new Date(session.expires_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : 'Chưa kích hoạt'}</strong></div>
      </div>

      ${openCalls.length ? `
        <div class="inspector-calls">
          <strong>🔔 Khách đang gọi hỗ trợ:</strong>
          ${openCalls.map(c => `
            <div class="inspector-call-item">
              <span>${escapeHtml(c.reason)}${c.note ? ` — ${escapeHtml(c.note)}` : ''}</span>
              <button type="button" class="button small primary" data-resolve-call="${escapeHtml(c.id)}" data-refresh-inspector="${escapeHtml(table.id)}">✓ Xong</button>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="inspector-section">
        <h3>Đơn hàng trong phiên (${exposure.activeOrders.length})</h3>
        ${ordersHtml}
      </div>

      ${exposure.pendingPayment ? `
        <div class="inspector-payment-note">
          <span>💳 Đang chờ thu <strong>${money(exposure.pendingPayment.amount)}</strong> (${escapeHtml(exposure.pendingPayment.reference || '')})</span>
          <a class="button small primary" href="manager-payment-requests.html">Mở quầy thu ngân</a>
        </div>
      ` : (exposure.unpaidTotal > 0 ? `
        <div class="inspector-checkout-bar">
          <label for="inspector-pay-method">Thu tiền tại quầy
            <select id="inspector-pay-method">
              <option value="cash">Tiền mặt</option>
              <option value="bank_transfer">Chuyển khoản VietQR</option>
              <option value="card">Thẻ ngân hàng</option>
            </select>
          </label>
          <button type="button" class="button small primary" data-manual-checkout-table="${escapeHtml(table.id)}">💳 Tạo &amp; Thu tiền ngay</button>
        </div>
      ` : '')}

      <div class="dialog-actions">
        <button type="button" class="button quiet" data-edit-table="${escapeHtml(table.id)}" data-from-inspector="1">✏️ Sửa bàn</button>
        <button type="button" class="button quiet" data-view-qr="${escapeHtml(table.id)}">Xem mã QR</button>
        ${table.status === 'cleaning'
          ? `<button type="button" class="button primary" data-finish-clean="${escapeHtml(table.id)}" data-close-inspector="1">✓ Đã dọn xong</button>`
          : `<button type="button" class="button quiet" data-close-qr="${escapeHtml(table.id)}" ${table.status === 'available' ? 'disabled' : ''}>Kết thúc lượt</button>`
        }
        <button type="button" class="button quiet" data-close="table-inspector-dialog">Đóng</button>
      </div>
    </div>
  `;
}

function openTableInspectorDialog(tableId, returnFocusTo = null) {
  const tables = getStore('tables', appData.tables || []);
  const table = tables.find(t => t.id === tableId);
  if (!table || !document.body) return;

  const existing = document.querySelector('#table-inspector-dialog');
  if (existing && existing.open) {
    existing.innerHTML = buildTableInspectorInnerHtml(table);
    return;
  }
  existing?.remove();

  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'table-inspector-dialog';
  dialogEl.className = 'table-inspector-dialog';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'table-inspector-title');
  dialogEl.innerHTML = buildTableInspectorInnerHtml(table);

  document.body.append(dialogEl);
  openDialogSafe(dialogEl, returnFocusTo ? { returnFocusTo } : {});
}

const debouncedTableSearch = typeof debounce === 'function'
  ? debounce(() => {
      tableFilterState.query = (document.querySelector('#table-search')?.value || '').trim();
      saveTableFilters(tableFilterState);
      adminTablesPage();
    }, 180)
  : () => adminTablesPage();

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.id === 'btn-open-add-table') {
    openTableDialogForEdit(null, b);
    return;
  }

  if (b.dataset.editTable) {
    const tables = getStore('tables', appData.tables || []);
    const target = tables.find(t => t.id === b.dataset.editTable);
    if (target) {
      if (b.dataset.fromInspector) {
        closeDialogSafe(document.querySelector('#table-inspector-dialog'));
      }
      openTableDialogForEdit(target, b.dataset.fromInspector ? null : b);
    }
    return;
  }

  if (b.dataset.deleteTable) {
    const tableId = b.dataset.deleteTable;
    const tables = getStore('tables', appData.tables || []);
    const idx = tables.findIndex(t => t.id === tableId);
    if (idx === -1) return;
    const target = tables[idx];
    const exposure = getTableUnpaidExposure(tableId);
    if (target.status === 'occupied' || exposure.hasUnpaidRisk) {
      toast(`Không thể xóa Bàn ${tableId} khi đang phục vụ hoặc còn hóa đơn chưa chốt`, 'error');
      return;
    }
    const ok = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Xóa Bàn ${tableId} khỏi sơ đồ`,
          message: `Bạn có chắc muốn xóa Bàn ${tableId} (${target.zone} · ${target.seats} chỗ)? Bạn vẫn có thể hoàn tác ngay sau khi xóa.`,
          confirmLabel: 'Xóa bàn',
          tone: 'danger'
        })
      : true;
    if (!ok) return;

    const removed = tables.splice(idx, 1)[0];
    setStore('tables', tables);
    appData.tables = tables;
    adminTablesPage();
    if (typeof announceSR === 'function') announceSR(`Đã xóa Bàn ${tableId}`);
    toast(`Đã xóa Bàn ${tableId} khỏi sơ đồ`, {
      tone: 'info',
      actionLabel: 'Hoàn tác',
      onAction: () => {
        const cur = getStore('tables', appData.tables || []);
        if (!cur.some(x => x.id === removed.id)) {
          cur.splice(Math.min(idx, cur.length), 0, removed);
          setStore('tables', cur);
          appData.tables = cur;
          adminTablesPage();
          toast(`Đã khôi phục Bàn ${removed.id}`);
        }
      }
    });
    return;
  }

  if (b.dataset.filterZone) {
    tableFilterState.zone = b.dataset.filterZone;
    saveTableFilters(tableFilterState);
    adminTablesPage();
    return;
  }

  if (b.id === 'btn-reset-table-filters' || b.dataset.resetTableFilters) {
    tableFilterState = { query: '', zone: 'all', status: 'all' };
    saveTableFilters(tableFilterState);
    const searchEl = document.querySelector('#table-search');
    const statusEl = document.querySelector('#table-status-filter');
    if (searchEl) searchEl.value = '';
    if (statusEl) statusEl.value = 'all';
    adminTablesPage();
    toast('Đã đặt lại bộ lọc sơ đồ bàn');
    return;
  }

  if (b.dataset.resolveCall) {
    const callId = b.dataset.resolveCall;
    if (typeof resolveServiceCall === 'function' && resolveServiceCall(callId)) {
      adminTablesPage();
      if (b.dataset.refreshInspector) {
        openTableInspectorDialog(b.dataset.refreshInspector);
      }
      if (typeof syncSidebarBadges === 'function') syncSidebarBadges();
      if (typeof announceSR === 'function') announceSR('Đã đánh dấu hoàn tất yêu cầu hỗ trợ bàn');
      toast('Đã xác nhận hoàn tất hỗ trợ khách tại bàn');
    }
    return;
  }

  if (b.dataset.inspectTable) {
    highlightedTableId = b.dataset.inspectTable;
    openTableInspectorDialog(b.dataset.inspectTable, b);
    return;
  }

  if (b.dataset.manualCheckoutTable) {
    const tableId = b.dataset.manualCheckoutTable;
    const method = document.querySelector('#inspector-pay-method')?.value || 'cash';
    const exposure = getTableUnpaidExposure(tableId);
    const ok = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Thu tiền tại quầy · Bàn ${tableId}`,
          message: `Xác nhận thu đủ ${money(exposure.unpaidTotal)} (${method === 'cash' ? 'Tiền mặt' : method === 'card' ? 'Thẻ' : 'Chuyển khoản'}) cho Bàn ${tableId} và đóng phiên QR?`,
          confirmLabel: '✓ Xác nhận đã thu đủ',
          tone: 'primary'
        })
      : true;
    if (!ok) return;

    const run = async () => {
      try {
        if (typeof createManualTablePayment !== 'function') {
          throw new Error('Tính năng thu tiền tại quầy chưa sẵn sàng');
        }
        await createManualTablePayment(tableId, method, { confirmNow: true });
        closeDialogSafe(document.querySelector('#table-inspector-dialog'));
        adminTablesPage();
        toast(`Đã thu tiền & đóng phiên Bàn ${tableId} → Chuyển sang Đang dọn`);
      } catch (err) {
        toast(err.message || 'Không thể thu tiền tại quầy', 'error');
      }
    };
    if (typeof withBusyAction === 'function') await withBusyAction(b, run, { busyLabel: 'Đang thu...' });
    else await run();
    return;
  }

  if (b.id === 'btn-batch-clean') {
    const tables = getStore('tables', appData.tables || []);
    const cleaningIds = tables.filter(t => t.status === 'cleaning').map(t => t.id);
    if (!cleaningIds.length) return;
    const run = async () => {
      cleaningIds.forEach(id => {
        const t = tables.find(x => x.id === id);
        if (t) t.status = 'available';
      });
      setStore('tables', tables);
      appData.tables = tables;
      if (typeof remoteWrite === 'function' && typeof isRemoteEnabled === 'function' && isRemoteEnabled()) {
        await Promise.allSettled(
          cleaningIds.map(id => remoteWrite('tables', 'PATCH', { status: 'available' }, `?code=eq.${encodeURIComponent(id)}`, getAuthSession()?.accessToken))
        );
      }
      adminTablesPage();
      if (typeof announceSR === 'function') announceSR(`Đã dọn xong ${cleaningIds.length} bàn`);
      toast(`Đã chuyển ${cleaningIds.length} bàn (${cleaningIds.join(', ')}) sang Sẵn sàng`, {
        tone: 'success',
        actionLabel: 'Hoàn tác',
        onAction: () => {
          const cur = getStore('tables', appData.tables || []);
          cleaningIds.forEach(id => {
            const t = cur.find(x => x.id === id);
            if (t && t.status === 'available') {
              t.status = 'cleaning';
              if (typeof remoteWrite === 'function' && typeof isRemoteEnabled === 'function' && isRemoteEnabled()) {
                remoteWrite('tables', 'PATCH', { status: 'cleaning' }, `?code=eq.${encodeURIComponent(id)}`, getAuthSession()?.accessToken).catch(console.warn);
              }
            }
          });
          setStore('tables', cur);
          appData.tables = cur;
          adminTablesPage();
          toast('Đã hoàn tác trạng thái Đang dọn cho các bàn vừa chọn', 'info');
        }
      });
    };
    if (typeof withBusyAction === 'function') await withBusyAction(b, run);
    else await run();
    return;
  }

  if (b.dataset.viewQr) {
    const tableId = b.dataset.viewQr;
    const session = typeof ensureTableSession === 'function' ? ensureTableSession(tableId, false) : null;
    if (session) {
      showQrDialog(session.table_code || tableId, session.token, session.expires_at);
    } else {
      toast(`Bàn ${tableId} chưa có phiên QR hiện hành`, 'info');
    }
    return;
  }

  if (b.dataset.finishClean) {
    const tableId = b.dataset.finishClean;
    const run = async () => {
      const tables = getStore('tables', appData.tables || []);
      const target = tables.find(x => x.id === tableId);
      if (target) {
        target.status = 'available';
        setStore('tables', tables);
        if (typeof remoteWrite === 'function' && typeof isRemoteEnabled === 'function' && isRemoteEnabled()) {
          await remoteWrite('tables', 'PATCH', { status: 'available' }, `?code=eq.${encodeURIComponent(tableId)}`, getAuthSession()?.accessToken).catch(console.warn);
        }
        if (b.dataset.closeInspector) {
          closeDialogSafe(document.querySelector('#table-inspector-dialog'));
        }
        adminTablesPage();
        toast(`Bàn ${tableId} đã dọn xong và sẵn sàng đón khách mới!`, {
          tone: 'success',
          actionLabel: 'Hoàn tác',
          onAction: () => {
            const cur = getStore('tables', appData.tables || []);
            const item = cur.find(x => x.id === tableId);
            if (item && item.status === 'available') {
              item.status = 'cleaning';
              setStore('tables', cur);
              adminTablesPage();
              toast(`Đã hoàn tác Bàn ${tableId} về Đang dọn`, 'info');
            }
          }
        });
      }
    };
    if (typeof withBusyAction === 'function') await withBusyAction(b, run);
    else await run();
    return;
  }

  if (b.dataset.createQr) {
    const tableId = b.dataset.createQr;
    const exposure = getTableUnpaidExposure(tableId);
    if (exposure.hasUnpaidRisk) {
      const ok = typeof confirmAction === 'function'
        ? await confirmAction({
            title: `Cảnh báo: Bàn ${tableId} còn ${money(exposure.unpaidTotal)} chưa thanh toán`,
            message: `Bàn ${tableId} đang có ${exposure.activeOrders.length} đơn (${money(exposure.unpaidTotal)})${exposure.pendingPayment ? ' và 1 yêu cầu thanh toán đang chờ' : ''}. Cấp QR mới sẽ VÔ HIỆU HÓA mã QR của khách hiện tại và bắt đầu phiên trắng. Nếu chỉ muốn in lại mã hiện tại, hãy chọn "Xem QR".`,
            confirmLabel: 'Vẫn cấp QR mới',
            cancelLabel: 'Hủy để giữ phiên cũ',
            tone: 'danger'
          })
        : true;
      if (!ok) return;
    }

    b.disabled = true;
    const origText = b.textContent;
    b.textContent = 'Đang tạo...';
    if (typeof createQrSession === 'function') {
      try {
        const qr = await createQrSession(tableId);
        adminTablesPage();
        showQrDialog(qr.table_code, qr.token, qr.expires_at);
        toast(`Đã cấp phiên QR mới cho Bàn ${tableId}`);
      } catch (error) {
        toast(error.message || 'Không thể tạo QR', 'error');
      } finally {
        b.disabled = false;
        b.textContent = origText;
      }
    }
    return;
  }

  if (b.dataset.closeQr) {
    const tableId = b.dataset.closeQr;
    const exposure = getTableUnpaidExposure(tableId);
    const riskWarning = exposure.hasUnpaidRisk
      ? ` CẢNH BÁO: Bàn vẫn còn ${exposure.activeOrders.length} đơn chưa chốt thanh toán trị giá ${money(exposure.unpaidTotal)}!`
      : '';
    const confirmed = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Kết thúc lượt Bàn ${tableId}`,
          message: `Đóng phiên QR hiện tại của Bàn ${tableId} và chuyển sang trạng thái Đang dọn bàn?${riskWarning}`,
          confirmLabel: 'Kết thúc lượt',
          tone: 'danger'
        })
      : true;
    if (!confirmed) return;

    b.disabled = true;
    if (typeof closeQrSession === 'function') {
      try {
        await closeQrSession(tableId);
        closeDialogSafe(document.querySelector('#table-inspector-dialog'));
        adminTablesPage();
        toast(`Đã kết thúc lượt dùng Bàn ${tableId} → Chuyển sang Đang dọn`);
      } catch (error) {
        b.disabled = false;
        toast(error.message || 'Không thể đóng phiên', 'error');
      }
    }
  }
});

document.addEventListener('change', async e => {
  if (e.target.id === 'table-status-filter') {
    tableFilterState.status = e.target.value;
    saveTableFilters(tableFilterState);
    adminTablesPage();
    return;
  }

  if (e.target.dataset.tableStatus) {
    const tableId = e.target.dataset.tableStatus;
    const prevStatus = e.target.dataset.prevStatus || '';
    const nextStatus = e.target.value;
    const tables = getStore('tables', appData.tables || []);
    const t = tables.find(x => x.id === tableId);
    if (!t) return;

    if (prevStatus === 'occupied' && nextStatus !== 'occupied') {
      const exposure = getTableUnpaidExposure(tableId);
      if (exposure.hasUnpaidRisk) {
        const ok = typeof confirmAction === 'function'
          ? await confirmAction({
              title: `Bàn ${tableId} đang còn đơn chưa thanh toán`,
              message: `Bàn ${tableId} đang có ${exposure.activeOrders.length} đơn trị giá ${money(exposure.unpaidTotal)}. Chuyển sang "${statusLabel(nextStatus)}" sẽ đóng phiên hiện tại, lưu trữ đơn cũ và hủy yêu cầu thanh toán chờ (nếu có) để không lẫn vào lượt khách mới. Bạn chắc chắn muốn tiếp tục?`,
              confirmLabel: `Đóng phiên & chuyển sang ${statusLabel(nextStatus)}`,
              tone: 'danger'
            })
          : true;
        if (!ok) {
          e.target.value = prevStatus;
          return;
        }
      }
      // Đóng sạch phiên QR, hủy phiếu chờ và lưu trữ đơn cũ trước khi gán trạng thái mới
      if (typeof cancelPendingPayment === 'function' && exposure.pendingPayment) {
        await cancelPendingPayment(tableId).catch(console.warn);
      }
      if (typeof closeQrSession === 'function') {
        await closeQrSession(tableId).catch(console.warn);
      }
    }

    const freshTables = getStore('tables', appData.tables || []);
    const freshT = freshTables.find(x => x.id === tableId);
    if (freshT) {
      freshT.status = nextStatus;
      if (freshT.status === 'occupied' && typeof ensureTableSession === 'function') {
        ensureTableSession(freshT.id, false);
      }
      setStore('tables', freshTables, false, { tableCode: freshT.id });
      appData.tables = freshTables;
      adminTablesPage();
      toast(`Đã cập nhật trạng thái Bàn ${freshT.id} → ${statusLabel(freshT.status)}`);
      if (typeof remoteWrite === 'function' && typeof isRemoteEnabled === 'function' && isRemoteEnabled()) {
        remoteWrite('tables', 'PATCH', { status: freshT.status }, `?code=eq.${encodeURIComponent(freshT.id)}`, getAuthSession()?.accessToken).catch(console.warn);
      }
    }
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'table-search') {
    debouncedTableSearch();
  }
  if (e.target.id === 'new-table-id') {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    e.target.removeAttribute('aria-invalid');
    const errBox = document.querySelector('#table-dialog-error');
    if (errBox) errBox.hidden = true;
  }
  if (e.target.id === 'new-table-seats') {
    e.target.removeAttribute('aria-invalid');
    const errBox = document.querySelector('#table-dialog-error');
    if (errBox) errBox.hidden = true;
  }
});

document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id !== 'add-table-form') return;
  e.preventDefault();

  const fd = new FormData(f);
  const tables = getStore('tables', appData.tables || []);
  const origId = String(fd.get('origId') || '').trim().toUpperCase();
  const idInput = f.querySelector('#new-table-id');
  const seatsInput = f.querySelector('#new-table-seats');
  const errBox = f.querySelector('#table-dialog-error');
  const id = origId || String(fd.get('id') || '').trim().toUpperCase();
  const seats = Number.parseInt(fd.get('seats'), 10);
  const zone = String(fd.get('zone') || 'Cửa sổ');
  const button = f.querySelector('button[type="submit"]');

  const showErr = (msg, el) => {
    if (errBox) {
      errBox.textContent = msg;
      errBox.hidden = false;
    }
    if (el) {
      el.setAttribute('aria-invalid', 'true');
      el.focus();
    }
  };

  if (!origId && !/^[A-Z][0-9]{2}$/.test(id)) {
    showErr('Mã bàn phải gồm 1 chữ cái in hoa và 2 chữ số (ví dụ: D01, B05).', idInput);
    return;
  }
  if (Number.isNaN(seats) || seats < 1 || seats > 20) {
    showErr('Số chỗ ngồi cần từ 1 đến 20 khách.', seatsInput);
    return;
  }
  if (!origId && tables.some(t => t.id === id)) {
    showErr(`Mã bàn ${id} đã tồn tại trong sơ đồ. Vui lòng chọn mã khác.`, idInput);
    return;
  }

  if (button) {
    button.disabled = true;
    button.textContent = origId ? 'Đang lưu...' : 'Đang tạo...';
  }

  try {
    if (origId) {
      const existing = tables.find(t => t.id === origId);
      if (existing) {
        existing.zone = zone;
        existing.seats = seats;
        setStore('tables', tables);
        appData.tables = tables;
        if (typeof remoteWrite === 'function' && typeof isRemoteEnabled === 'function' && isRemoteEnabled()) {
          await remoteWrite('tables', 'PATCH', { zone, seats }, `?code=eq.${encodeURIComponent(origId)}`, getAuthSession()?.accessToken).catch(console.warn);
        }
      }
      closeDialogSafe(document.querySelector('#table-dialog'));
      adminTablesPage();
      f.reset();
      toast(`Đã cập nhật Bàn ${origId} (${zone} · ${seats} chỗ)`);
    } else {
      const table = { id, zone, seats, status: 'available' };
      if (typeof createTableRemote === 'function') await createTableRemote(table);
      tables.push(table);
      appData.tables = tables;
      setStore('tables', tables);
      closeDialogSafe(document.querySelector('#table-dialog'));
      adminTablesPage();
      f.reset();
      toast(`Đã tạo bàn ${id} (${table.zone} · ${table.seats} chỗ)`);
    }
  } catch (error) {
    console.warn(error);
    showErr(`Không thể lưu bàn: ${error.message}`);
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = origId ? 'Lưu thay đổi' : 'Tạo bàn';
    }
  }
});

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (typeof isTypingTarget === 'function' && isTypingTarget(e.target)) return;
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'n' || e.key === 'N') {
    e.preventDefault();
    openTableDialogForEdit(null);
  }
});

if (typeof registerPageShortcuts === 'function') {
  registerPageShortcuts([
    { keys: '/', desc: 'Tìm nhanh mã bàn hoặc khu vực' },
    { keys: 'N', desc: 'Mở hộp thoại thêm bàn mới' }
  ]);
}

bootPage(adminTablesPage);

