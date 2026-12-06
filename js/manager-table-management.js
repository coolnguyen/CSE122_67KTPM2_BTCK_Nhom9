// ==========================================================================
// js/manager-table-management.js - Quản lý Sơ đồ bàn & Phiên QR thời gian thực (S10)
// ==========================================================================

function getTableUnpaidExposure(tableId) {
  const orders = typeof getSessionOrders === 'function'
    ? getSessionOrders(tableId)
    : getStore('orders', appData.orders || []).filter(o => o.table === tableId);
  const activeOrders = orders.filter(o => o.status !== 'cancelled');
  const payments = getStore('payments', appData.payments || []);
  const pendingPayment = payments.find(p => p.table_code === tableId && p.status === 'pending');
  const unpaidTotal = activeOrders.reduce((sum, o) => sum + calculateOrderTotal(o), 0);
  return {
    activeOrders,
    pendingPayment,
    unpaidTotal,
    hasUnpaidRisk: Boolean(pendingPayment) || unpaidTotal > 0
  };
}

function adminTablesPage() {
  const tables = getStore('tables', appData.tables || []);
  const totalEl = document.querySelector('#tables-total-count');
  const availEl = document.querySelector('#tables-available-count');
  const occEl = document.querySelector('#tables-occupied-count');
  const cleanEl = document.querySelector('#tables-cleaning-count');
  const grid = document.querySelector('#admin-table-grid');

  if (totalEl) totalEl.textContent = tables.length;
  if (availEl) availEl.textContent = tables.filter(t => t.status === 'available').length;
  if (occEl) occEl.textContent = tables.filter(t => t.status === 'occupied').length;
  if (cleanEl) cleanEl.textContent = tables.filter(t => t.status === 'cleaning').length;
  if (grid) grid.innerHTML = tableGrid(tables);
}

function tableGrid(tables) {
  const orders = getStore('orders', appData.orders || []);
  const payments = getStore('payments', appData.payments || []);

  return tables.map(t => {
    const sessionOrders = (typeof getSessionOrders === 'function' ? getSessionOrders(t.id) : orders.filter(o => o.table === t.id))
      .filter(o => o.status !== 'cancelled');
    const activeOrders = sessionOrders.filter(o => ['new', 'cooking', 'ready'].includes(o.status));
    const pendingPayment = payments.find(p => p.table_code === t.id && p.status === 'pending');

    let activityLine = `${escapeHtml(t.zone)} · ${t.seats} chỗ`;
    if (pendingPayment) {
      activityLine += ` · 💳 Chờ thu ${money(pendingPayment.amount)}`;
    } else if (activeOrders.length > 0 && t.status === 'occupied') {
      activityLine += ` · 🍳 ${activeOrders.length} đơn đang chế biến`;
    } else if (sessionOrders.length > 0 && t.status === 'occupied') {
      activityLine += ` · ✓ Đã phục vụ ${sessionOrders.length} đơn`;
    }

    return `
      <article class="admin-table ${escapeHtml(t.status)}">
        <header>
          <strong>${escapeHtml(t.id)}</strong>
          ${badge(pendingPayment ? 'pending' : t.status)}
        </header>
        <p>${activityLine}</p>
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
          <button type="button" class="button small quiet" data-close-qr="${escapeHtml(t.id)}" ${t.status === 'available' ? 'disabled' : ''}>Kết thúc lượt</button>
        </div>
      </article>
    `;
  }).join('');
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.open === 'table-dialog') {
    const errBox = document.querySelector('#table-dialog-error');
    if (errBox) { errBox.hidden = true; errBox.textContent = ''; }
    document.querySelector('#new-table-id')?.removeAttribute('aria-invalid');
    document.querySelector('#new-table-seats')?.removeAttribute('aria-invalid');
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
        adminTablesPage();
        toast(`Bàn ${tableId} đã dọn xong và sẵn sàng đón khách mới!`);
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
              message: `Bàn ${tableId} đang có ${exposure.activeOrders.length} đơn trị giá ${money(exposure.unpaidTotal)}. Chuyển sang "${statusLabel(nextStatus)}" khi chưa thu tiền có thể gây thất thoát hóa đơn. Bạn chắc chắn muốn tiếp tục?`,
              confirmLabel: `Vẫn chuyển sang ${statusLabel(nextStatus)}`,
              tone: 'danger'
            })
          : true;
        if (!ok) {
          e.target.value = prevStatus;
          return;
        }
      }
    }

    t.status = nextStatus;
    if (t.status === 'occupied' && typeof ensureTableSession === 'function') {
      ensureTableSession(t.id, false);
    }
    setStore('tables', tables);
    adminTablesPage();
    toast(`Đã cập nhật trạng thái Bàn ${t.id} → ${statusLabel(t.status)}`);
    if (typeof remoteWrite === 'function' && typeof isRemoteEnabled === 'function' && isRemoteEnabled()) {
      remoteWrite('tables', 'PATCH', { status: t.status }, `?code=eq.${encodeURIComponent(t.id)}`, getAuthSession()?.accessToken).catch(console.warn);
    }
  }
});

document.addEventListener('input', e => {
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
  const idInput = f.querySelector('#new-table-id');
  const seatsInput = f.querySelector('#new-table-seats');
  const errBox = f.querySelector('#table-dialog-error');
  const id = String(fd.get('id') || '').trim().toUpperCase();
  const seats = Number.parseInt(fd.get('seats'), 10);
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

  if (!/^[A-Z][0-9]{2}$/.test(id)) {
    showErr('Mã bàn phải gồm 1 chữ cái in hoa và 2 chữ số (ví dụ: D01, B05).', idInput);
    return;
  }
  if (Number.isNaN(seats) || seats < 1 || seats > 20) {
    showErr('Số chỗ ngồi cần từ 1 đến 20 khách.', seatsInput);
    return;
  }
  if (tables.some(t => t.id === id)) {
    showErr(`Mã bàn ${id} đã tồn tại trong sơ đồ. Vui lòng chọn mã khác.`, idInput);
    return;
  }

  const table = { id, zone: fd.get('zone'), seats, status: 'available' };
  if (button) {
    button.disabled = true;
    button.textContent = 'Đang tạo...';
  }

  try {
    if (typeof createTableRemote === 'function') await createTableRemote(table);
    tables.push(table);
    appData.tables = tables;
    setStore('tables', tables);
    closeDialogSafe(document.querySelector('#table-dialog'));
    adminTablesPage();
    f.reset();
    toast(`Đã tạo bàn ${id} (${table.zone} · ${table.seats} chỗ)`);
  } catch (error) {
    console.warn(error);
    showErr(`Không thể tạo bàn: ${error.message}`);
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = 'Tạo bàn';
    }
  }
});

bootPage(adminTablesPage);
