// ==========================================================================
// js/manager-payment-requests.js - Thu ngân & Xác nhận thanh toán thời gian thực (S11)
// ==========================================================================

function paymentMethodLabel(method) {
  return ({ cash: 'Tiền mặt', card: 'Thẻ tín dụng', bank_transfer: 'Chuyển khoản' })[method] || method;
}

function paymentTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
}

function paymentRequestTable(payments, showAction) {
  if (!payments.length) {
    return emptyState(
      showAction ? 'Chưa có bàn yêu cầu thanh toán' : 'Chưa có lịch sử thanh toán',
      showAction
        ? 'Khi thực khách nhấn Yêu cầu thanh toán trên điện thoại, bàn sẽ lập tức xuất hiện tại đây.'
        : 'Các khoản đã thu tiền và xác nhận sẽ được lưu đối soát tại đây.'
    );
  }
  return `
    <div class="responsive-table">
      <table class="payment-request-table">
        <thead>
          <tr>
            <th>Bàn</th>
            <th>Yêu cầu lúc</th>
            <th>Phương thức</th>
            <th>Số tiền</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${payments.map(payment => `
            <tr>
              <td data-label="Bàn">
                <strong class="payment-table-code">
                  <span class="pulse-dot" aria-hidden="true"></span>Bàn ${escapeHtml(payment.table_code)}
                </strong>
                <small style="display:block;">${escapeHtml(payment.reference || '')}</small>
              </td>
              <td data-label="Yêu cầu lúc">${paymentTime(payment.created_at)}</td>
              <td data-label="Phương thức">${escapeHtml(paymentMethodLabel(payment.method))}</td>
              <td data-label="Số tiền"><strong>${money(payment.amount)}</strong></td>
              <td data-label="Trạng thái">${badge(payment.status)}</td>
              <td data-label="Thao tác">
                <div class="payment-actions">
                  <button type="button" class="button small quiet" data-view-receipt="${escapeHtml(payment.id)}" data-payment-table="${escapeHtml(payment.table_code)}">🧾 Hóa đơn</button>
                  ${showAction && payment.status === 'pending'
                    ? `<button type="button" class="button small primary" data-confirm-payment="${escapeHtml(payment.id)}" data-payment-table="${escapeHtml(payment.table_code)}">✓ Xác nhận thu tiền</button>
                       <button type="button" class="button small danger" data-cancel-payment="${escapeHtml(payment.table_code)}">Hủy yêu cầu</button>`
                    : `<span class="payment-completed-time">${payment.paid_at ? `Đã thu lúc ${paymentTime(payment.paid_at)}` : '—'}${payment.confirmed_by ? ` · ${escapeHtml(payment.confirmed_by)}` : ''}</span>`
                  }
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function managerPaymentsPage() {
  const payments = getStore('payments', appData.payments || []);
  const sorted = [...payments].sort(
    (a, b) => Number(a.status !== 'pending') - Number(b.status !== 'pending') || new Date(b.created_at) - new Date(a.created_at)
  );
  const pending = sorted.filter(payment => payment.status === 'pending');
  const completed = sorted.filter(payment => payment.status === 'paid');
  const pendingTotal = pending.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  const pendingCount = document.querySelector('#pending-count');
  const pendingTotalEl = document.querySelector('#pending-total');
  const cashCount = document.querySelector('#cash-count');
  const cardCount = document.querySelector('#card-count');
  const pendingSecTitle = document.querySelector('#pending-section-title');
  const histSecTitle = document.querySelector('#history-section-title');
  const pendingTable = document.querySelector('#pending-payments-table');
  const historyTable = document.querySelector('#history-payments-table');

  if (pendingCount) pendingCount.textContent = pending.length;
  if (pendingTotalEl) pendingTotalEl.textContent = money(pendingTotal);
  if (cashCount) cashCount.textContent = pending.filter(payment => payment.method === 'cash').length;
  if (cardCount) cardCount.textContent = pending.filter(payment => payment.method !== 'cash').length;
  if (pendingSecTitle) pendingSecTitle.textContent = `Bàn bật cờ thanh toán · ${pending.length}`;
  if (histSecTitle) histSecTitle.textContent = `Lịch sử thanh toán gần đây · ${completed.length}`;
  if (pendingTable) pendingTable.innerHTML = paymentRequestTable(pending, true);
  if (historyTable) historyTable.innerHTML = paymentRequestTable(completed, false);
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.viewReceipt) {
    const table = b.dataset.paymentTable || 'A01';
    if (typeof showReceiptDialog === 'function') {
      showReceiptDialog(table, b.dataset.viewReceipt);
    }
    return;
  }

  if (b.dataset.cancelPayment) {
    const table = b.dataset.cancelPayment;
    const confirmed = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Hủy yêu cầu thanh toán Bàn ${table}`,
          message: `Hủy yêu cầu thanh toán sẽ mở khóa lại thực đơn để khách tại Bàn ${table} tiếp tục gọi thêm món. Tiếp tục?`,
          confirmLabel: 'Hủy yêu cầu & Mở khóa',
          tone: 'danger'
        })
      : true;
    if (!confirmed) return;

    const run = async () => {
      if (typeof cancelPendingPayment === 'function') {
        await cancelPendingPayment(table);
      }
      managerPaymentsPage();
      toast(`Đã hủy yêu cầu thanh toán và mở khóa gọi món cho Bàn ${table}`, 'info');
    };
    if (typeof withBusyAction === 'function') await withBusyAction(b, run);
    else await run();
    return;
  }

  if (b.dataset.confirmPayment) {
    const paymentId = b.dataset.confirmPayment;
    const table = b.dataset.paymentTable || '';
    const confirmed = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Xác nhận thu tiền Bàn ${table}`,
          message: `Xác nhận nhân viên đã thu đủ tiền tại Bàn ${table}? Phiên QR của bàn sẽ đóng và chuyển sang trạng thái Đang dọn.`,
          confirmLabel: '✓ Xác nhận thu tiền',
          tone: 'primary'
        })
      : true;
    if (!confirmed) return;

    const run = async () => {
      try {
        await confirmPaymentRemote(paymentId);
        managerPaymentsPage();
        toast(`Đã xác nhận thu tiền Bàn ${table} → Bàn chuyển sang Đang dọn`);
      } catch (error) {
        managerPaymentsPage();
        toast(`Không thể xác nhận: ${error.message}`, 'error');
      }
    };
    if (typeof withBusyAction === 'function') await withBusyAction(b, run, { busyLabel: 'Đang xác nhận...' });
    else await run();
    return;
  }

  if (b.dataset.action === 'refresh-payments') {
    b.disabled = true;
    b.textContent = 'Đang đồng bộ…';
    setTimeout(() => {
      refreshAppDataFromStorage();
      managerPaymentsPage();
      b.disabled = false;
      b.textContent = '↻ Làm mới';
      toast('Đã đồng bộ dữ liệu thanh toán mới nhất');
    }, 250);
  }
});

bootPage(managerPaymentsPage);
