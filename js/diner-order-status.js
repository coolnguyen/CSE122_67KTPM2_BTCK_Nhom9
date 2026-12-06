// ==========================================================================
// js/diner-order-status.js - Theo dõi tiến độ đơn, Thanh toán & Đánh giá thời gian thực
// ==========================================================================

let selectedPaymentMethod = '';
const RATING_CAPTIONS = {
  1: '1/5 — Chưa hài lòng',
  2: '2/5 — Cần cải thiện',
  3: '3/5 — Bình thường',
  4: '4/5 — Hài lòng',
  5: '5/5 — Rất hài lòng'
};

function getSavedPaymentMethod(table, payment) {
  if (payment?.method) return payment.method;
  if (selectedPaymentMethod) return selectedPaymentMethod;
  if (typeof draftStore !== 'undefined') {
    const saved = draftStore.get(`pay-method:${table}`, '');
    if (saved) return saved;
  }
  return 'cash';
}

function savePaymentMethodChoice(table, method) {
  selectedPaymentMethod = method;
  if (typeof draftStore !== 'undefined') {
    draftStore.set(`pay-method:${table}`, method);
  }
}

function humanOrderHeadline(order, menuItems) {
  const maxItemPrep = Math.max(
    10,
    ...(order.items || []).map(x => Number(menuItems.find(m => m.id === x.menuId)?.time) || 12)
  );
  const elapsed = getOrderWait(order);
  const remain = Math.max(2, maxItemPrep - elapsed);

  if (order.status === 'new') return `Bếp đã nhận đơn · Dự kiến ~${maxItemPrep} phút`;
  if (order.status === 'cooking') return `Đang chế biến · Còn khoảng ${remain} phút`;
  if (order.status === 'ready') return 'Món đã xong · Sẵn sàng mang ra bàn';
  if (order.status === 'served') return 'Đã phục vụ đầy đủ tại bàn';
  if (order.status === 'cancelled') return 'Đơn đã hủy';
  return statusLabel(order.status);
}

function paymentPanel(orders, table) {
  const payment = getTablePayment(table);
  const activeOrders = orders.filter(o => o.status !== 'cancelled');
  const total = activeOrders.reduce((sum, o) => sum + calculateOrderTotal(o), 0);
  const isStaff = typeof hasStaffSession === 'function' ? hasStaffSession() : false;

  if (payment?.status === 'paid') {
    return `
      <section class="surface payment-panel payment-confirmed">
        <span class="payment-confirm-icon" aria-hidden="true">✓</span>
        <p class="kicker">Thanh toán phiên bàn · ${escapeHtml(payment.reference || '')}</p>
        <h2>Đã hoàn tất thanh toán (${money(payment.amount || total)})</h2>
        <p>Cảm ơn quý khách đã dùng bữa tại MenuMind! Bàn ${escapeHtml(table)} đã hoàn tất hóa đơn.</p>
        <div style="display:grid;gap:8px;width:100%;margin-top:12px;">
          <button type="button" class="button quiet full" data-action="open-receipt" style="margin:0;">
            🧾 Xem &amp; In phiếu hóa đơn
          </button>
          ${isStaff
            ? `<button type="button" class="button primary full" data-action="start-new-session" style="margin:0;">
                 ↻ Mở lượt khách mới tại Bàn ${escapeHtml(table)}
               </button>`
            : `<a class="button primary full" href="../index.html" style="margin:0;">Về trang chủ MenuMind</a>`
          }
        </div>
      </section>
    `;
  }

  if (total <= 0) {
    return `
      <section class="surface payment-panel">
        <p class="kicker">Thanh toán phiên Bàn ${escapeHtml(table)}</p>
        <h2>Chưa phát sinh chi phí</h2>
        <p class="fine-print" style="text-align:left;">Tất cả đơn trong phiên đã được hủy hoặc chưa có món nào cần thanh toán.</p>
        <a class="button primary full" href="diner-menu.html">Chọn món mới</a>
      </section>
    `;
  }

  const pending = payment?.status === 'pending';
  const methodLabels = { cash: 'Tiền mặt', card: 'Thẻ tín dụng', bank_transfer: 'Chuyển khoản' };
  const currentMethod = getSavedPaymentMethod(table, payment);

  return `
    <form id="payment-form" class="surface payment-panel">
      <p class="kicker">Thanh toán phiên Bàn ${escapeHtml(table)}</p>
      <div class="payment-total">
        <span>Tổng cộng ${activeOrders.length} lần gọi (đã gồm 5% phí phục vụ)</span>
        <strong>${money(total)}</strong>
      </div>
      ${pending ? `
        <div class="notice-banner info" style="margin-block-end:12px;" role="status">
          <div>
            <strong>⌛ Đang chờ thu ngân xác nhận (${escapeHtml(methodLabels[payment.method] || payment.method)})</strong>
            <p>Mã phiếu: ${escapeHtml(payment.reference || '—')} · Nhân viên đang tới Bàn ${escapeHtml(table)}.</p>
          </div>
        </div>
      ` : ''}
      <fieldset class="payment-methods">
        <legend>${pending ? 'Đổi phương thức thanh toán' : 'Chọn phương thức thanh toán'}</legend>
        <label>
          <input type="radio" name="method" value="cash" required ${currentMethod === 'cash' ? 'checked' : ''}>
          <span><b>₫</b><strong>Tiền mặt</strong><small>Thanh toán trực tiếp với nhân viên tại bàn</small></span>
        </label>
        <label>
          <input type="radio" name="method" value="card" required ${currentMethod === 'card' ? 'checked' : ''}>
          <span><b>▣</b><strong>Thẻ tín dụng / POS</strong><small>Quẹt hoặc chạm thẻ tại bàn</small></span>
        </label>
        <label>
          <input type="radio" name="method" value="bank_transfer" required ${currentMethod === 'bank_transfer' ? 'checked' : ''}>
          <span><b>↗</b><strong>Chuyển khoản QR</strong><small>Nhận mã VietQR từ nhân viên</small></span>
        </label>
      </fieldset>
      ${pending
        ? `<div class="payment-pending-actions">
             <button type="button" class="button quiet full" data-action="change-payment-method">Cập nhật phương thức</button>
             <button type="button" class="button danger full" data-action="cancel-payment-request">Hủy yêu cầu để gọi thêm món</button>
           </div>`
        : `<button class="button primary full" type="submit">Yêu cầu thanh toán (${money(total)})</button>`
      }
      <button type="button" class="button quiet full" data-action="open-receipt">🧾 Xem phiếu tạm tính</button>
      <p class="fine-print">Yêu cầu được đồng bộ tức thì tới quầy Thu ngân &amp; Quản lý theo thời gian thực.</p>
    </form>
  `;
}

function feedbackFormMarkup(table) {
  const savedText = typeof draftStore !== 'undefined' ? draftStore.get(`fb-draft:${table}`, '') : '';
  const savedRating = Number(typeof draftStore !== 'undefined' ? draftStore.get(`fb-rating:${table}`, '5') : 5) || 5;
  return `
    <form id="feedback-form" class="surface feedback-form" data-table="${escapeHtml(table)}">
      <p class="kicker">Đánh giá phiên bàn</p>
      <h2 tabindex="-1">Trải nghiệm của bạn thế nào?</h2>
      <fieldset class="rating" aria-label="Chọn số sao đánh giá">
        <legend>Chọn số sao</legend>
        ${[1, 2, 3, 4, 5].map(n => `
          <label class="${n <= savedRating ? 'is-filled' : ''}" data-star-val="${n}">
            <input type="radio" name="rating" value="${n}" ${n === savedRating ? 'checked' : ''} required>
            <span aria-hidden="true">★</span>
            <span class="sr-only">${n} sao</span>
          </label>
        `).join('')}
        <span class="rating-caption" id="rating-caption">${escapeHtml(RATING_CAPTIONS[savedRating] || '5/5 — Rất hài lòng')}</span>
      </fieldset>
      <label>Chia sẻ thêm
        <textarea id="feedback-text" name="text" rows="3" minlength="4" maxlength="500" required placeholder="Hương vị món ăn, tốc độ phục vụ, không gian... (tối thiểu 4 ký tự)">${escapeHtml(savedText)}</textarea>
      </label>
      <div id="feedback-inline-error" class="modal-inline-error" hidden role="alert"></div>
      <button class="button primary full" type="submit">Gửi phản hồi tới Quản lý</button>
    </form>
  `;
}

function feedbackAreaMarkup(table, orders) {
  const feedbackList = getStore('feedback', appData.feedback || []);
  const sessions = typeof getLocalSessions === 'function' ? getLocalSessions() : {};
  const activeSessionId = sessions[table]?.id || null;

  const tableFeedbacks = feedbackList.filter(f => {
    const sameTable = String(f.table).toUpperCase() === String(table).toUpperCase();
    if (!sameTable) return false;
    if (activeSessionId && f.diningSessionId) {
      return f.diningSessionId === activeSessionId;
    }
    return !activeSessionId || !f.diningSessionId;
  });

  const canLeaveFeedback = paymentLocksOrdering(undefined, table) || orders.some(o => o.status !== 'cancelled');

  let existingMarkup = '';
  if (tableFeedbacks.length > 0) {
    existingMarkup = tableFeedbacks.slice(0, 2).map(item => {
      const stars = '★'.repeat(Math.max(1, Math.min(5, Number(item.rating) || 5)));
      const replyBlock = (item.status === 'replied' && item.reply) ? `
        <div style="margin-top:10px;padding:10px 12px;border-radius:8px;background:var(--blue-soft);border-left:3px solid var(--leaf);">
          <strong style="font-size:.76rem;color:var(--leaf);">💬 Phản hồi từ Quản lý nhà hàng:</strong>
          <p style="margin:4px 0 0;font-size:.8rem;color:var(--ink);">${escapeHtml(item.reply)}</p>
        </div>
      ` : `<small style="display:block;margin-top:6px;">Trạng thái: Đã chuyển tới Quản lý (${escapeHtml(item.theme || 'Đánh giá')})</small>`;

      return `
        <section class="surface feedback-thanks" style="margin-bottom:12px;text-align:left;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>Đánh giá Bàn ${escapeHtml(table)}</strong>
            <span style="color:var(--citrus);">${stars}</span>
          </div>
          <p style="margin:6px 0 0;color:var(--ink);">“${escapeHtml(item.text)}”</p>
          ${replyBlock}
        </section>
      `;
    }).join('');
  }

  if (!canLeaveFeedback) return existingMarkup;

  return `
    ${existingMarkup}
    <section class="surface feedback-invite">
      <div>
        <p class="kicker">Tiếng nói thực khách</p>
        <h2>${tableFeedbacks.length ? 'Gửi thêm góp ý cho nhà hàng' : 'Chia sẻ trải nghiệm của bạn'}</h2>
      </div>
      <button class="button quiet full" type="button" data-action="open-feedback">☆ Viết đánh giá trải nghiệm</button>
    </section>
  `;
}

function renderFeedbackArea() {
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  const orders = typeof getSessionOrders === 'function'
    ? getSessionOrders(table)
    : getStore('orders', appData.orders || []).filter(o => o.table === table);
  const area = document.querySelector('#feedback-area');
  if (!area) return;
  area.innerHTML = feedbackAreaMarkup(table, orders);
}

function syncStarRatingVisual(form, rating) {
  if (!form) return;
  const val = Math.max(1, Math.min(5, Number(rating) || 5));
  form.querySelectorAll('label[data-star-val]').forEach(lbl => {
    const n = Number(lbl.dataset.starVal || 0);
    lbl.classList.toggle('is-filled', n <= val);
  });
  const caption = form.querySelector('#rating-caption');
  if (caption) caption.textContent = RATING_CAPTIONS[val] || `${val}/5`;
}

function showFeedbackDialog() {
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  document.querySelector('#feedback-dialog')?.remove();
  const popup = document.createElement('dialog');
  popup.id = 'feedback-dialog';
  popup.className = 'feedback-dialog';
  popup.dataset.ephemeral = 'true';
  popup.setAttribute('aria-labelledby', 'feedback-dialog-title');
  popup.innerHTML = `
    <header class="dialog-head">
      <h2 id="feedback-dialog-title">Đánh giá phiên bàn</h2>
      <button class="icon-button" type="button" data-close="feedback-dialog" aria-label="Đóng form đánh giá">×</button>
    </header>
    ${feedbackFormMarkup(table)}
  `;
  document.body.append(popup);
  openDialogSafe(popup);
  popup.querySelector?.('.feedback-form h2')?.focus?.();
}

function showPaymentRequestPopup() {
  document.querySelector('#payment-request-dialog')?.remove();
  const popup = document.createElement('dialog');
  popup.id = 'payment-request-dialog';
  popup.className = 'payment-request-dialog';
  popup.dataset.ephemeral = 'true';
  popup.innerHTML = `
    <div class="payment-popup-content">
      <span class="payment-wait-icon" aria-hidden="true">⌛</span>
      <h2>Quý khách vui lòng chờ nhân viên hỗ trợ tới bàn</h2>
      <p>Yêu cầu thanh toán đã được hiển thị trực tiếp trên màn hình Thu ngân.</p>
      <button type="button" class="button primary" data-close="payment-request-dialog" data-action="reveal-feedback-invite">Đã hiểu</button>
    </div>
  `;
  document.body.append(popup);
  document.body.classList.add('payment-dialog-open');
  popup.addEventListener?.('close', () => {
    document.body.classList.remove('payment-dialog-open');
  }, { once: true });
  openDialogSafe(popup);
}

function statusPageV2() {
  const browseOnly = typeof isBrowseOnlyMode === 'function' ? isBrowseOnlyMode() : false;
  const isStaff = typeof hasStaffSession === 'function' ? hasStaffSession() : false;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : (sessionStorage.getItem('menumind:table') || 'A01');
  const tables = getStore('tables', appData.tables || []);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const sessionOrders = browseOnly
    ? []
    : (typeof getSessionOrders === 'function'
        ? getSessionOrders(table)
        : getStore('orders', appData.orders || []).filter(o => o.table === table));

  const orders = [...sessionOrders].sort((a, b) => {
    const da = parseOrderDate(a.createdAt)?.date?.getTime() || 0;
    const db = parseOrderDate(b.createdAt)?.date?.getTime() || 0;
    return db - da;
  });

  const wrapper = document.querySelector('#status-content-wrapper');
  if (!wrapper) return;

  // Chỉ hiển thị bộ chuyển bàn nhanh cho nhân viên đã đăng nhập (bảo vệ riêng tư hóa đơn của thực khách)
  const tableSwitcherHtml = isStaff
    ? `<label class="compact-field" style="font-size:.78rem;">
         Xem bàn
         <select id="status-table-switcher" aria-label="Chuyển bàn theo dõi" style="min-width:150px;padding:7px 10px;">
           ${tables.map(t => `<option value="${escapeHtml(t.id)}" ${t.id === table ? 'selected' : ''}>Bàn ${escapeHtml(t.id)} (${escapeHtml(statusLabel(t.status))})</option>`).join('')}
         </select>
       </label>`
    : '';

  if (browseOnly) {
    wrapper.innerHTML = `
      ${pageHead(
        'Theo dõi tại bàn',
        'Chọn bàn để xem tiến độ đơn',
        'Vui lòng chọn số bàn bạn đang ngồi hoặc quét mã QR trên bàn để xem các món đang chế biến.',
        `<button type="button" class="button primary" data-action="open-table-picker">Chọn bàn ngồi</button><a class="button quiet" href="diner-menu.html">Xem thực đơn</a>`
      )}
      ${emptyState(
        'Bạn chưa chọn số bàn',
        'Hãy chọn bàn đang ngồi để theo dõi tiến độ chế biến từ bếp và yêu cầu thanh toán.',
        '<button type="button" class="button primary" data-action="open-table-picker">Chọn bàn của tôi</button>'
      )}
    `;
    return;
  }

  if (!orders.length) {
    const cartSummary = typeof reconcileTableCart === 'function' ? reconcileTableCart(table) : null;
    const unsentQty = cartSummary ? cartSummary.validItems.reduce((s, x) => s + x.qty, 0) : 0;

    const unsentBanner = unsentQty > 0
      ? `<div class="notice-banner warning" role="status">
           <div>
             <strong>Bạn có ${unsentQty} món trong giỏ chưa gửi vào bếp</strong>
             <p>Các món mới được lưu trong giỏ Bàn ${escapeHtml(table)}. Hãy mở giỏ và nhấn Gửi đơn để bếp bắt đầu chế biến.</p>
           </div>
           <a class="button small primary" href="diner-table-order.html">Mở giỏ &amp; Gửi đơn</a>
         </div>`
      : '';

    wrapper.innerHTML = `
      ${pageHead(
        `Bàn ${escapeHtml(table)}`,
        'Phiên bàn hiện tại chưa có đơn gửi vào bếp',
        'Ngay khi bạn gửi đơn, tiến độ chế biến và thời gian dự kiến sẽ tự động cập nhật tại đây.',
        `${tableSwitcherHtml}<button type="button" class="button quiet" data-action="refresh-status">↻ Cập nhật</button><a class="button primary" href="diner-menu.html">+ Mở thực đơn gọi món</a>`
      )}
      ${unsentBanner}
      ${emptyState(
        `Bàn ${escapeHtml(table)} chưa có đơn nào đang phục vụ`,
        unsentQty > 0
          ? 'Bạn đã chọn món trong giỏ — chỉ cần mở giỏ món và xác nhận gửi đơn để bếp tiếp nhận.'
          : 'Hãy chọn món yêu thích từ thực đơn để bắt đầu bữa ăn của bạn.',
        unsentQty > 0
          ? '<a class="button primary" href="diner-table-order.html">Mở giỏ &amp; Gửi đơn ngay</a>'
          : '<a class="button primary" href="diner-menu.html">Xem thực đơn</a>'
      )}
    `;
    if (typeof updateCartCount === 'function') updateCartCount();
    return;
  }

  const openCount = orders.filter(o => ['new', 'cooking', 'ready'].includes(o.status)).length;
  const cards = orders.map((order, index) => {
    const steps = ['new', 'cooking', 'ready', 'served'];
    const current = steps.indexOf(order.status);
    const itemCount = (order.items || []).reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
    const parsedDate = parseOrderDate(order.createdAt);
    const createdLabel = parsedDate
      ? parsedDate.date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      : order.createdAt;
    const waitLabel = typeof formatOrderWaitLabel === 'function' ? formatOrderWaitLabel(order) : `Chờ ${getOrderWait(order)} phút`;
    const orderTotal = calculateOrderTotal(order);
    const canCancel = order.status === 'new' && !paymentLocksOrdering(undefined, table);
    const headline = humanOrderHeadline(order, menuItems);

    return `
      <article class="surface session-order-card">
        <header>
          <div>
            <p class="kicker">Lần gọi ${orders.length - index} · Mã ${escapeHtml(order.id)}${order.priority ? ' · ⚡ Ưu tiên' : ''}</p>
            <h2>${escapeHtml(headline)}</h2>
            <small>Gửi lúc ${escapeHtml(createdLabel)} · ${itemCount} phần · ${escapeHtml(waitLabel)}</small>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${badge(order.status)}
            ${canCancel ? `<button type="button" class="button small danger" data-cancel-order="${escapeHtml(order.id)}">Hủy đơn</button>` : ''}
          </div>
        </header>
        <div class="mini-order-progress" aria-label="Tiến độ đơn ${escapeHtml(order.id)}">
          ${steps.map((step, i) => `
            <span class="${order.status === 'cancelled' ? 'cancelled' : i < current ? 'done' : i === current ? 'current' : ''}">
              ${i < current ? '✓' : i + 1}
              <small>${['Đã nhận', 'Đang nấu', 'Chờ phục vụ', 'Đã phục vụ'][i]}</small>
            </span>
          `).join('')}
        </div>
        <div class="order-items">
          ${(order.items || []).map(x => {
            const m = menuItems.find(i => i.id === x.menuId);
            const unitPrice = Number(x.unitPrice || m?.price || 0);
            const doneBadge = x.done ? ' <small style="color:var(--leaf);font-weight:700;">(✓ Đã chế biến)</small>' : '';
            return `
              <div class="order-line">
                <span>${x.qty} × ${escapeHtml(m?.name || x.name || x.menuId)}${doneBadge}${x.note ? ` <small>— ${escapeHtml(x.note)}</small>` : ''}</span>
                <strong>${money(x.qty * unitPrice)}</strong>
              </div>
            `;
          }).join('')}
          <div class="order-line" style="border-bottom:0;padding-top:12px;">
            <span><strong>Tổng đơn (gồm 5% phí phục vụ)</strong></span>
            <strong>${money(orderTotal)}</strong>
          </div>
        </div>
        ${order.note ? `<p class="fine-print" style="text-align:left;">Ghi chú: ${escapeHtml(order.note)}</p>` : ''}
      </article>
    `;
  }).join('');

  const locked = paymentLocksOrdering(undefined, table);
  const addOrderAction = locked
    ? `<span class="button primary is-disabled" aria-disabled="true">Đang khóa gọi món</span>`
    : `<a class="button primary" href="diner-menu.html">+ Gọi thêm món</a>`;

  wrapper.innerHTML = `
    ${pageHead(
      `Bàn ${escapeHtml(table)} · Đồng bộ thời gian thực`,
      'Theo dõi tiến độ các món đã gọi',
      `${orders.length} lượt gọi món trong phiên hiện tại. Tiến độ tự động cập nhật khi Bếp và Thu ngân thao tác.`,
      `${tableSwitcherHtml}<button type="button" class="button quiet" data-action="refresh-status">↻ Cập nhật</button>${addOrderAction}`
    )}
    <section class="metric-strip">
      <div><span>Tổng lần gọi</span><strong>${orders.length}</strong></div>
      <div><span>Đang chế biến</span><strong>${openCount}</strong></div>
      <div><span>Đã phục vụ</span><strong>${orders.filter(o => o.status === 'served').length}</strong></div>
      <div><span>Tổng số phần</span><strong>${orders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + (o.items || []).reduce((n, x) => n + Number(x.qty || 1), 0), 0)}</strong></div>
    </section>
    <div class="content-grid wide-right">
      <section class="session-order-list">${cards}</section>
      <aside class="checkout-sidebar">
        ${paymentPanel(orders, table)}
        <div id="feedback-area" aria-live="polite">${feedbackAreaMarkup(table, orders)}</div>
      </aside>
    </div>
  `;

  if (typeof updateCartCount === 'function') updateCartCount();
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button, a');
  if (!b) return;
  const action = b.dataset.action;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';

  if (action === 'open-table-picker') {
    if (typeof showTablePickerDialog === 'function') {
      showTablePickerDialog({ onSelect: () => statusPageV2() });
    }
    return;
  }

  if (b.dataset.cancelOrder) {
    const orderId = b.dataset.cancelOrder;
    const preOrders = getStore('orders', appData.orders || []);
    const preOrder = preOrders.find(o => o.id === orderId);
    if (!preOrder) return;
    if (preOrder.status !== 'new') {
      toast('Đơn đã được bếp chế biến nên không thể tự hủy', 'error');
      return;
    }
    const confirmed = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Hủy đơn ${orderId}`,
          message: `Bạn có chắc muốn hủy đơn ${orderId} vừa gửi tới bếp không?`,
          confirmLabel: 'Xác nhận hủy đơn',
          tone: 'danger'
        })
      : true;
    if (!confirmed) return;

    // Đọc lại danh sách mới nhất sau khi đóng hộp thoại xác nhận để tránh ghi đè trạng thái từ bếp
    const freshOrders = getStore('orders', appData.orders || []);
    const freshOrder = freshOrders.find(o => o.id === orderId);
    if (!freshOrder) return;
    if (freshOrder.status !== 'new') {
      toast('Bếp vừa tiếp nhận chế biến đơn này nên không thể tự hủy', 'error');
      statusPageV2();
      return;
    }
    if (paymentLocksOrdering(undefined, freshOrder.table)) {
      toast('Bàn đang trong quá trình thanh toán, vui lòng báo nhân viên hỗ trợ', 'error');
      statusPageV2();
      return;
    }

    freshOrder.status = 'cancelled';
    freshOrder.updatedAt = new Date().toISOString();

    // Hoàn trả số lượt gọi trong menuItems
    const menuItems = getStore('menuItems', appData.menuItems || []);
    (freshOrder.items || []).forEach(it => {
      const m = menuItems.find(x => x.id === it.menuId);
      if (m) m.orders = Math.max(0, (Number(m.orders) || 0) - (Number(it.qty) || 1));
    });
    setStore('menuItems', menuItems);

    if (typeof updateOrderRemote === 'function') {
      await remoteWrite(() => updateOrderRemote(freshOrder), { silent: true });
    }

    setStore('orders', freshOrders, false, { tableCode: freshOrder.table });
    if (typeof recalculatePendingPayment === 'function') {
      recalculatePendingPayment(freshOrder.table);
    }
    statusPageV2();
    toast(`Đã hủy đơn ${orderId}`, 'info');
    return;
  }

  if (action === 'change-payment-method') {
    const form = document.querySelector('#payment-form');
    const method = form ? new FormData(form).get('method') : selectedPaymentMethod;
    if (!method) return;
    if (typeof updatePendingPaymentMethod === 'function') {
      try {
        const updated = await updatePendingPaymentMethod(table, String(method));
        if (updated) {
          savePaymentMethodChoice(table, String(method));
          statusPageV2();
          toast('Đã cập nhật phương thức thanh toán');
        }
      } catch (err) {
        toast(err.message || 'Không thể cập nhật phương thức', 'error');
      }
    }
    return;
  }

  if (action === 'cancel-payment-request') {
    const ok = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Hủy yêu cầu thanh toán Bàn ${table}`,
          message: 'Hủy yêu cầu thanh toán sẽ mở khóa lại thực đơn để bạn gọi thêm món. Bạn muốn tiếp tục?',
          confirmLabel: 'Hủy yêu cầu & Gọi thêm',
          tone: 'danger'
        })
      : true;
    if (!ok) return;
    if (typeof cancelPendingPayment === 'function') {
      await cancelPendingPayment(table);
    }
    statusPageV2();
    toast(`Đã hủy yêu cầu thanh toán. Bạn có thể gọi thêm món tại Bàn ${table}!`);
    return;
  }

  if (action === 'refresh-status') {
    b.disabled = true;
    refreshAppDataFromStorage();
    statusPageV2();
    toast('Đã đồng bộ tiến độ đơn mới nhất');
    return;
  }

  if (action === 'open-receipt') {
    if (typeof showReceiptDialog === 'function') showReceiptDialog(table);
    return;
  }

  if (action === 'start-new-session') {
    if (typeof hasStaffSession === 'function' && !hasStaffSession()) {
      toast('Chỉ nhân viên mới có quyền mở lượt khách mới tại bàn', 'error');
      return;
    }
    await createQrSession(table);
    setActiveTable(table);
    toast(`Đã mở lượt khách mới cho Bàn ${table}`);
    statusPageV2();
    return;
  }

  if (action === 'reveal-feedback-invite') {
    renderFeedbackArea();
  }
  if (action === 'open-feedback') {
    showFeedbackDialog();
  }
});

document.addEventListener('input', e => {
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  if (e.target.id === 'feedback-text' && typeof draftStore !== 'undefined') {
    draftStore.set(`fb-draft:${table}`, e.target.value);
    const err = document.querySelector('#feedback-inline-error');
    if (err) err.hidden = true;
    e.target.removeAttribute('aria-invalid');
  }
});

document.addEventListener('change', e => {
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  if (e.target.name === 'method' && e.target.closest('#payment-form')) {
    savePaymentMethodChoice(table, e.target.value);
    return;
  }
  if (e.target.name === 'rating' && e.target.closest('#feedback-form')) {
    const val = Number(e.target.value || 5);
    if (typeof draftStore !== 'undefined') draftStore.set(`fb-rating:${table}`, String(val));
    syncStarRatingVisual(e.target.closest('#feedback-form'), val);
    return;
  }
  if (e.target.id === 'status-table-switcher') {
    const newTable = e.target.value;
    setActiveTable(newTable);
    statusPageV2();
    toast(`Đang xem tiến độ Bàn ${newTable}`, 'info');
  }
});

document.addEventListener('submit', async e => {
  const f = e.target;
  const formId = f.id;
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';

  if (formId === 'payment-form') {
    e.preventDefault();
    const method = String(new FormData(f).get('method') || getSavedPaymentMethod(table));
    savePaymentMethodChoice(table, method);

    const sessionOrders = typeof getSessionOrders === 'function' ? getSessionOrders(table) : [];
    const stillCooking = sessionOrders.filter(o => ['new', 'cooking'].includes(o.status)).length;
    const warningMsg = stillCooking > 0
      ? `Hiện vẫn còn ${stillCooking} đơn đang chế biến trong bếp. Khi gửi yêu cầu thanh toán, thực đơn gọi thêm sẽ tạm khóa (bạn vẫn có thể hủy yêu cầu nếu muốn gọi thêm). Tiếp tục?`
      : 'Sau khi gửi yêu cầu thanh toán, nhân viên thu ngân sẽ đến bàn hỗ trợ và thực đơn gọi thêm sẽ tạm khóa. Tiếp tục?';

    const confirmed = typeof confirmAction === 'function'
      ? await confirmAction({
          title: `Xác nhận yêu cầu thanh toán Bàn ${table}`,
          message: warningMsg,
          confirmLabel: 'Gửi yêu cầu thanh toán',
          cancelLabel: 'Để sau'
        })
      : true;
    if (!confirmed) return;

    const button = f.querySelector('button[type="submit"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Đang gửi yêu cầu...';
    }
    try {
      const payment = await requestPayment(method, table);
      setStore('payment', payment, true);
      statusPageV2();
      showPaymentRequestPopup();
      toast(`Đã gửi yêu cầu thanh toán Bàn ${table} tới Thu ngân`);
    } catch (error) {
      if (button) {
        button.disabled = false;
        button.textContent = 'Yêu cầu thanh toán';
      }
      toast(`Không thể gửi yêu cầu: ${error.message}`, 'error');
    }
  }

  if (formId === 'feedback-form') {
    e.preventDefault();
    const fd = new FormData(f);
    const rating = Number(fd.get('rating'));
    const message = String(fd.get('text') || '').trim();
    const errEl = f.querySelector('#feedback-inline-error');
    const textEl = f.querySelector('#feedback-text');
    if (message.length < 4) {
      if (errEl) {
        errEl.textContent = 'Vui lòng nhập ít nhất 4 ký tự để chia sẻ trải nghiệm.';
        errEl.hidden = false;
      }
      if (textEl) {
        textEl.setAttribute('aria-invalid', 'true');
        textEl.focus();
      }
      return;
    }

    const button = f.querySelector('button[type="submit"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Đang gửi phản hồi...';
    }
    try {
      await submitQrFeedback(rating, message, table);
      if (typeof draftStore !== 'undefined') {
        draftStore.clear(`fb-draft:${table}`);
        draftStore.clear(`fb-rating:${table}`);
      }
      closeDialogSafe(f.closest('dialog'));
      renderFeedbackArea();
      toast('Cảm ơn bạn đã gửi đánh giá! Quản lý nhà hàng đã nhận được phản hồi.');
    } catch (error) {
      if (button) {
        button.disabled = false;
        button.textContent = 'Gửi phản hồi tới Quản lý';
      }
      if (errEl) {
        errEl.textContent = error.message || 'Không thể gửi phản hồi.';
        errEl.hidden = false;
      }
      toast(`Không thể gửi phản hồi: ${error.message}`, 'error');
    }
  }
});

bootPage(statusPageV2);
