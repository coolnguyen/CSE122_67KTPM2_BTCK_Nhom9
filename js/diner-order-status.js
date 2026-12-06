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

const FEEDBACK_QUICK_TAGS = ['Món ăn tươi ngon', 'Phục vụ nhiệt tình', 'Lên món nhanh', 'Không gian thoáng đẹp', 'Chờ món hơi lâu', 'Cần bổ sung nước/khăn'];
const SERVICE_BELL_OPTIONS = [
  { key: 'Thêm nước lọc / đá', icon: '💧' },
  { key: 'Thêm khăn giấy', icon: '🧻' },
  { key: 'Thêm chén đũa / muỗng', icon: '🥢' },
  { key: 'Cần nhân viên hỗ trợ tại bàn', icon: '🙋' }
];

function reorderOrderToCart(orderId, tableOverride = undefined) {
  const table = tableOverride || (typeof getActiveTable === 'function' ? getActiveTable() : 'A01');
  if (typeof paymentLocksOrdering === 'function' && paymentLocksOrdering(undefined, table)) {
    toast(orderingLockMessage(undefined, table), 'error');
    return { added: 0, skipped: [] };
  }
  const orders = getStore('orders', appData.orders || []);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const order = orders.find(o => o.id === orderId);
  if (!order || !Array.isArray(order.items)) return { added: 0, skipped: [] };

  let addedDishes = 0;
  const skipped = [];
  order.items.forEach(line => {
    if (line.voided) return;
    const m = menuItems.find(item => item.id === line.menuId && item.available);
    if (!m) {
      skipped.push(line.name || line.menuId);
      return;
    }
    const curCount = typeof getCartItemCount === 'function' ? getCartItemCount(line.menuId, table) : 0;
    const room = Math.max(0, 10 - curCount);
    const req = Math.max(1, Number(line.qty) || 1);
    if (room <= 0) {
      skipped.push(`${m.name} (đạt tối đa 10 phần)`);
      return;
    }
    if (typeof addToCart === 'function') {
      const ok = addToCart(line.menuId, Math.min(req, room), line.note || '', table);
      if (ok) addedDishes += Math.min(req, room);
    }
  });

  if (addedDishes > 0) {
    const skipNote = skipped.length ? ` (bỏ qua: ${skipped.join(', ')})` : '';
    toast(`Đã thêm ${addedDishes} phần từ đơn ${order.id} vào giỏ Bàn ${table}${skipNote}`, {
      tone: 'success',
      actionLabel: 'Mở giỏ',
      onAction: () => {
        if (typeof openMiniCartDrawer === 'function') openMiniCartDrawer(table);
        else location.href = 'diner-table-order.html';
      }
    });
  } else {
    toast(skipped.length ? `Không thể gọi lại (${skipped.join(', ')})` : 'Không có món khả dụng để gọi lại', 'info');
  }
  return { added: addedDishes, skipped };
}
window.reorderOrderToCart = reorderOrderToCart;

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

function buildDeterministicQrSvg(seedText, label) {
  const cells = [];
  const seed = String(seedText || 'MenuMind-VietQR');
  for (let r = 0; r < 17; r++) {
    for (let c = 0; c < 17; c++) {
      const isFinder = (r < 5 && c < 5) || (r < 5 && c >= 12) || (r >= 12 && c < 5);
      let filled = false;
      if (isFinder) {
        const lr = r >= 12 ? r - 12 : r;
        const lc = c >= 12 ? c - 12 : c;
        filled = lr === 0 || lr === 4 || lc === 0 || lc === 4 || (lr === 2 && lc === 2);
      } else {
        const code = seed.charCodeAt((r * 17 + c) % seed.length);
        filled = ((code + r * 7 + c * 11) % 3) === 0;
      }
      if (filled) cells.push(`<rect x="${c * 8 + 8}" y="${r * 8 + 8}" width="8" height="8" fill="#102a2b"/>`);
    }
  }
  return `<svg viewBox="0 0 152 152" width="136" height="136" role="img" aria-label="${escapeHtml(label)}"><rect width="152" height="152" fill="#ffffff"/>${cells.join('')}</svg>`;
}

function renderVietQrBox(table, amount, refCode, isPending = false) {
  const settings = getStore('settings', null) || {};
  const shopName = settings.name || 'MenuMind Bistro';
  const bankName = String(settings.bankName || '').trim();
  const bankAccount = String(settings.bankAccount || '').trim();
  const bankHolder = String(settings.bankHolder || shopName).trim();
  const memo = refCode || `HD-${table}`;
  const hasBankConfig = Boolean(bankName && bankAccount);
  const footCopy = isPending
    ? `Thu ngân đang đối chiếu giao dịch chuyển khoản cho Bàn ${escapeHtml(table)}.`
    : 'Vui lòng nhấn "Yêu cầu thanh toán" để thu ngân xác nhận giao dịch ngay tại bàn.';

  if (!hasBankConfig) {
    return `
      <div id="vietqr-preview-box" class="vietqr-preview-box">
        <div class="vietqr-header">
          <strong>Chuyển khoản QR tại bàn</strong>
          <button type="button" class="link-button" data-copy-transfer-memo="${escapeHtml(memo)}">Chép mã phiếu</button>
        </div>
        <dl class="vietqr-meta">
          <div><dt>Số tiền</dt><dd><strong>${money(amount)}</strong></dd></div>
          <div><dt>Mã đối chiếu</dt><dd><code>${escapeHtml(memo)}</code></dd></div>
        </dl>
        <small>Nhân viên thu ngân sẽ mang mã VietQR chính thức của ${escapeHtml(shopName)} ra tận bàn khi bạn gửi yêu cầu thanh toán.</small>
      </div>
    `;
  }

  const qrSvg = buildDeterministicQrSvg(`${bankName}|${bankAccount}|${amount}|${memo}`, `Mã VietQR ${bankName} ${memo}`);
  return `
    <div id="vietqr-preview-box" class="vietqr-preview-box">
      <div class="vietqr-header">
        <strong>Thông tin chuyển khoản VietQR</strong>
        <button type="button" class="link-button" data-copy-transfer-memo="${escapeHtml(memo)}">Chép nội dung CK</button>
      </div>
      <div class="vietqr-svg-wrap">${qrSvg}</div>
      <dl class="vietqr-meta">
        <div><dt>Ngân hàng</dt><dd>${escapeHtml(bankName)} · ${escapeHtml(bankAccount)}</dd></div>
        <div><dt>Chủ tài khoản</dt><dd>${escapeHtml(bankHolder.toUpperCase())}</dd></div>
        <div><dt>Số tiền</dt><dd><strong>${money(amount)}</strong></dd></div>
        <div><dt>Nội dung CK</dt><dd><code>${escapeHtml(memo)}</code></dd></div>
      </dl>
      <small>${footCopy}</small>
    </div>
  `;
}

function serviceBellCardMarkup(table) {
  const calls = typeof getServiceCalls === 'function' ? getServiceCalls() : [];
  const openForTable = calls.filter(c => c.table === table && c.status === 'open');
  const openReasons = new Set(openForTable.map(c => c.reason));
  return `
    <section class="surface service-bell-panel" aria-label="Gọi nhân viên phục vụ">
      <p class="kicker">Hỗ trợ tại Bàn ${escapeHtml(table)}</p>
      <h2 style="font-size:1.02rem;margin:0 0 8px;">🛎️ Gọi nhân viên nhanh</h2>
      <div class="service-bell-grid">
        ${SERVICE_BELL_OPTIONS.map(opt => {
          const isCalled = openReasons.has(opt.key);
          return `<button type="button" class="quick-note-chip ${isCalled ? 'active' : ''}" data-service-call="${escapeHtml(opt.key)}" aria-pressed="${isCalled ? 'true' : 'false'}">${opt.icon} ${escapeHtml(opt.key)}${isCalled ? ' · ✓ Đã gọi' : ''}</button>`;
        }).join('')}
      </div>
      ${openForTable.length ? `
        <p class="fine-print service-bell-status" style="text-align:left;margin-top:8px;color:var(--leaf);">
          ✓ Đã gửi yêu cầu: ${escapeHtml(openForTable.map(c => c.reason).join(', '))} — nhân viên đang tới bàn.
        </p>
      ` : ''}
    </section>
  `;
}

function paymentPanel(orders, table) {
  const payment = getTablePayment(table);
  const activeOrders = orders.filter(o => o.status !== 'cancelled');
  const totals = typeof calculateSessionTotals === 'function'
    ? calculateSessionTotals(activeOrders, null, Number(payment?.discount || 0))
    : {
        subtotal: activeOrders.reduce((sum, o) => sum + (Number(o.subtotal) || 0), 0),
        serviceFeeRate: 5,
        serviceFee: 0,
        vatRate: 0,
        vatAmount: 0,
        discount: 0,
        grandTotal: activeOrders.reduce((sum, o) => sum + calculateOrderTotal(o), 0)
      };
  const total = totals.grandTotal;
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
        <span>Tổng cộng ${activeOrders.length} lần gọi</span>
        <strong>${money(total)}</strong>
      </div>
      <dl class="payment-summary" style="margin:0 0 14px;font-size:.82rem;">
        <div><dt>Tạm tính món ăn</dt><dd>${money(totals.subtotal)}</dd></div>
        ${totals.discount > 0 ? `<div><dt>Ưu đãi / Giảm giá</dt><dd>−${money(totals.discount)}</dd></div>` : ''}
        <div><dt>Phí phục vụ (${totals.serviceFeeRate}%)</dt><dd>${money(totals.serviceFee)}</dd></div>
        ${totals.vatAmount > 0 ? `<div><dt>Thuế VAT (${totals.vatRate}%)</dt><dd>${money(totals.vatAmount)}</dd></div>` : ''}
      </dl>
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
          <span><b>↗</b><strong>Chuyển khoản QR</strong><small>Chuyển khoản trực tiếp VietQR</small></span>
        </label>
      </fieldset>
      <div id="vietqr-slot">${currentMethod === 'bank_transfer' ? renderVietQrBox(table, total, payment?.reference || `HD-${table}`, pending) : ''}</div>
      ${pending
        ? `<div class="payment-pending-actions">
             <button type="button" class="button quiet full" data-action="change-payment-method">Cập nhật phương thức</button>
             <button type="button" class="button danger full" data-action="cancel-payment-request">Hủy yêu cầu để gọi thêm món</button>
           </div>`
        : `<button class="button primary full" type="submit">Yêu cầu thanh toán (${money(total)})</button>`
      }
      <button type="button" class="button quiet full" data-action="open-receipt">🧾 Xem phiếu tạm tính</button>
      <p class="fine-print">Yêu cầu được gửi ngay tới quầy Thu ngân để hỗ trợ trực tiếp tại bàn.</p>
    </form>
  `;
}

function syncFeedbackTagStates(container, text) {
  if (!container) return;
  const lower = String(text || '').toLowerCase();
  container.querySelectorAll('[data-fb-tag]').forEach(btn => {
    const tag = String(btn.dataset.fbTag || '').toLowerCase();
    const active = Boolean(tag && lower.includes(tag));
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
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
      <div class="quick-note-chips" id="feedback-quick-tags" role="group" aria-label="Chọn nhanh nhận xét">
        ${FEEDBACK_QUICK_TAGS.map(tag => `<button type="button" class="quick-note-chip" data-fb-tag="${escapeHtml(tag)}" aria-pressed="false">${escapeHtml(tag)}</button>`).join('')}
      </div>
      <label for="feedback-text">Chia sẻ thêm</label>
      <textarea id="feedback-text" name="text" rows="3" minlength="4" maxlength="500" required placeholder="Hương vị món ăn, tốc độ phục vụ, không gian... (tối thiểu 4 ký tự)">${escapeHtml(savedText)}</textarea>
      <div id="feedback-inline-error" class="modal-inline-error" hidden role="alert"></div>
      <button class="button primary full" type="submit">Gửi phản hồi tới Quản lý</button>
    </form>
  `;
}

function feedbackAreaMarkup(table, orders) {
  const feedbackList = getStore('feedback', appData.feedback || []);
  const sessions = typeof getLocalSessions === 'function' ? getLocalSessions() : {};
  const activeSessionId = sessions[table]?.id || null;

  // Cô lập tuyệt đối phản hồi theo đúng phiên bàn (chống rò rỉ đánh giá của lượt khách cũ)
  const tableFeedbacks = feedbackList.filter(f => {
    const sameTable = String(f.table).toUpperCase() === String(table).toUpperCase();
    if (!sameTable) return false;
    const fbSessionId = f.dining_session_id || f.diningSessionId || null;
    if (activeSessionId) {
      return fbSessionId === activeSessionId;
    }
    return !fbSessionId;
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
  syncFeedbackTagStates(popup.querySelector('#feedback-quick-tags'), popup.querySelector('#feedback-text')?.value || '');
  openDialogSafe(popup);
  popup.querySelector?.('.feedback-form h2')?.focus?.();
}

function showPaymentRequestPopup(payment = null) {
  document.querySelector('#payment-request-dialog')?.remove();
  const settings = getStore('settings', null) || {};
  const isTransfer = payment?.method === 'bank_transfer';
  const bankLine = settings.bankName && settings.bankAccount
    ? `<p style="margin:0;font-size:.86rem;"><strong>${escapeHtml(settings.bankName)}</strong> · ${escapeHtml(settings.bankAccount)}<br>Nội dung CK: <code>${escapeHtml(payment?.reference || '')}</code> · Số tiền: <strong>${money(payment?.amount || 0)}</strong></p>`
    : '';
  const popup = document.createElement('dialog');
  popup.id = 'payment-request-dialog';
  popup.className = 'payment-request-dialog';
  popup.dataset.ephemeral = 'true';
  popup.innerHTML = `
    <div class="payment-popup-content">
      <span class="payment-wait-icon" aria-hidden="true">${isTransfer ? '↗' : '⌛'}</span>
      <h2>${isTransfer ? 'Yêu cầu chuyển khoản đã gửi tới Thu ngân' : 'Quý khách vui lòng chờ nhân viên hỗ trợ tới bàn'}</h2>
      <p>Yêu cầu thanh toán (${escapeHtml(payment?.reference || '')}) đã được hiển thị trực tiếp trên màn hình Thu ngân.</p>
      ${isTransfer ? bankLine : ''}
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

  const cartSummary = typeof reconcileTableCart === 'function' ? reconcileTableCart(table) : null;
  const unsentQty = cartSummary ? cartSummary.validItems.reduce((s, x) => s + x.qty, 0) : 0;
  const locked = paymentLocksOrdering(undefined, table);
  const unsentBanner = (unsentQty > 0 && !locked)
    ? `<div class="notice-banner warning" role="status" style="margin-bottom:16px;">
         <div>
           <strong>Bạn có ${unsentQty} món trong giỏ chưa gửi vào bếp</strong>
           <p>Các món mới được lưu trong giỏ Bàn ${escapeHtml(table)}. Hãy mở giỏ và nhấn Gửi đơn để bếp bắt đầu chế biến.</p>
         </div>
         <a class="button small primary" href="diner-table-order.html">Mở giỏ &amp; Gửi đơn</a>
       </div>`
    : '';

  if (!orders.length) {
    wrapper.innerHTML = `
      ${pageHead(
        `Bàn ${escapeHtml(table)}`,
        'Phiên bàn hiện tại chưa có đơn gửi vào bếp',
        'Ngay khi bạn gửi đơn, tiến độ chế biến và thời gian dự kiến sẽ tự động cập nhật tại đây.',
        `${tableSwitcherHtml}<button type="button" class="button quiet" data-action="refresh-status">↻ Cập nhật</button><a class="button primary" href="diner-menu.html">+ Mở thực đơn gọi món</a>`
      )}
      ${unsentBanner}
      <div class="content-grid wide-right">
        <section>
          ${emptyState(
            `Bàn ${escapeHtml(table)} chưa có đơn nào đang phục vụ`,
            unsentQty > 0
              ? 'Bạn đã chọn món trong giỏ — chỉ cần mở giỏ món và xác nhận gửi đơn để bếp tiếp nhận.'
              : 'Hãy chọn món yêu thích từ thực đơn để bắt đầu bữa ăn của bạn.',
            unsentQty > 0
              ? '<a class="button primary" href="diner-table-order.html">Mở giỏ &amp; Gửi đơn ngay</a>'
              : '<a class="button primary" href="diner-menu.html">Xem thực đơn</a>'
          )}
        </section>
        <aside class="checkout-sidebar">
          ${serviceBellCardMarkup(table)}
        </aside>
      </div>
    `;
    if (typeof updateCartCount === 'function') updateCartCount();
    return;
  }

  const billingRates = typeof getBillingRates === 'function' ? getBillingRates() : { serviceFeeRate: 5, vatRate: 0 };
  const openCount = orders.filter(o => ['new', 'cooking', 'ready'].includes(o.status)).length;
  const cards = orders.map((order, index) => {
    const steps = ['new', 'cooking', 'ready', 'served'];
    const current = steps.indexOf(order.status);
    const itemCount = (order.items || []).filter(x => !x.voided).reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
    const parsedDate = parseOrderDate(order.createdAt);
    const createdLabel = parsedDate
      ? parsedDate.date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      : order.createdAt;
    const waitLabel = typeof formatOrderWaitLabel === 'function' ? formatOrderWaitLabel(order) : `Chờ ${getOrderWait(order)} phút`;
    const orderTotal = calculateOrderTotal(order);
    const canCancel = order.status === 'new' && !locked;
    const canReorder = !locked && order.status !== 'cancelled' && (order.items || []).some(x => !x.voided);
    const headline = humanOrderHeadline(order, menuItems);

    return `
      <article class="surface session-order-card">
        <header>
          <div>
            <p class="kicker">Lần gọi ${orders.length - index} · Mã ${escapeHtml(order.id)}${order.priority ? ' · ⚡ Ưu tiên' : ''}</p>
            <h2>${escapeHtml(headline)}</h2>
            <small>Gửi lúc ${escapeHtml(createdLabel)} · ${itemCount} phần · <span data-live-wait-order="${escapeHtml(order.id)}" data-live-wait-suffix="none">${escapeHtml(waitLabel)}</span></small>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${badge(order.status)}
            ${canReorder ? `<button type="button" class="button small quiet" data-reorder-order="${escapeHtml(order.id)}">↻ Gọi lại lượt này</button>` : ''}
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
            const doneBadge = x.voided
              ? ' <small style="color:var(--danger);font-weight:700;">(Đã hủy món — không tính tiền)</small>'
              : x.done
                ? ' <small style="color:var(--leaf);font-weight:700;">(✓ Đã chế biến)</small>'
                : '';
            const quickAddBtn = !locked && !x.voided && m?.available
              ? `<button type="button" class="link-button" data-quick-reorder-dish="${escapeHtml(x.menuId)}" style="font-size:.74rem;margin-left:6px;">+ Gọi thêm</button>`
              : '';
            return `
              <div class="order-line" style="${x.voided ? 'opacity:.6;text-decoration:line-through;' : ''}">
                <span>${x.qty} × ${escapeHtml(m?.name || x.name || x.menuId)}${doneBadge}${x.note ? ` <small>— ${escapeHtml(x.note)}</small>` : ''}${quickAddBtn}</span>
                <strong>${x.voided ? '0 ₫' : money(x.qty * unitPrice)}</strong>
              </div>
            `;
          }).join('')}
          <div class="order-line" style="border-bottom:0;padding-top:12px;">
            <span><strong>Tổng đơn (gồm ${billingRates.serviceFeeRate}% phí phục vụ${billingRates.vatRate > 0 ? ` + ${billingRates.vatRate}% VAT` : ''})</strong></span>
            <strong>${money(orderTotal)}</strong>
          </div>
        </div>
        ${order.note ? `<p class="fine-print" style="text-align:left;">Ghi chú: ${escapeHtml(order.note)}</p>` : ''}
      </article>
    `;
  }).join('');

  const addOrderAction = locked
    ? `<span class="button primary is-disabled" aria-disabled="true">Đang khóa gọi món</span>`
    : `<a class="button primary" href="diner-menu.html">+ Gọi thêm món</a>`;

  wrapper.innerHTML = `
    ${pageHead(
      `Bàn ${escapeHtml(table)} · Cập nhật trực tiếp`,
      'Theo dõi tiến độ các món đã gọi',
      `${orders.length} lượt gọi món trong phiên hiện tại. Tiến độ tự động cập nhật khi Bếp và Thu ngân thao tác.`,
      `${tableSwitcherHtml}<button type="button" class="button quiet" data-action="refresh-status">↻ Cập nhật</button>${addOrderAction}`
    )}
    ${unsentBanner}
    <section class="metric-strip">
      <div><span>Tổng lần gọi</span><strong>${orders.length}</strong></div>
      <div><span>Đang chế biến</span><strong>${openCount}</strong></div>
      <div><span>Đã phục vụ</span><strong>${orders.filter(o => o.status === 'served').length}</strong></div>
      <div><span>Tổng số phần</span><strong>${orders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + (o.items || []).filter(x => !x.voided).reduce((n, x) => n + Number(x.qty || 1), 0), 0)}</strong></div>
    </section>
    <div class="content-grid wide-right">
      <section class="session-order-list">${cards}</section>
      <aside class="checkout-sidebar">
        ${paymentPanel(orders, table)}
        ${serviceBellCardMarkup(table)}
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

  if (b.dataset.reorderOrder) {
    const run = async () => {
      reorderOrderToCart(b.dataset.reorderOrder, table);
      statusPageV2();
    };
    if (typeof withBusyAction === 'function') await withBusyAction(b, run);
    else await run();
    return;
  }

  if (b.dataset.quickReorderDish) {
    if (typeof addToCart === 'function') {
      addToCart(b.dataset.quickReorderDish, 1, '', table);
      statusPageV2();
    }
    return;
  }

  if (b.dataset.serviceCall) {
    if (typeof sendServiceCall === 'function') {
      sendServiceCall(table, b.dataset.serviceCall);
      statusPageV2();
      toast(`🛎️ Đã gửi yêu cầu "${b.dataset.serviceCall}" tới nhân viên phục vụ Bàn ${table}`);
    }
    return;
  }

  if (b.dataset.copyTransferMemo) {
    const memo = b.dataset.copyTransferMemo;
    try {
      await navigator.clipboard?.writeText?.(memo);
      toast(`Đã sao chép nội dung chuyển khoản: ${memo}`);
    } catch {
      toast(`Nội dung chuyển khoản: ${memo}`, 'info');
    }
    return;
  }

  if (b.dataset.fbTag) {
    const ta = document.querySelector('#feedback-text');
    if (ta) {
      const tag = b.dataset.fbTag;
      const cur = ta.value.trim();
      if (!cur.toLowerCase().includes(tag.toLowerCase())) {
        ta.value = cur ? `${cur}. ${tag}` : tag;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
      syncFeedbackTagStates(document.querySelector('#feedback-quick-tags'), ta.value);
      ta.focus();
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

    const menuItems = getStore('menuItems', appData.menuItems || []);
    (freshOrder.items || []).forEach(it => {
      if (it.voided) return;
      const m = menuItems.find(x => x.id === it.menuId);
      if (m) m.orders = Math.max(0, (Number(m.orders) || 0) - (Number(it.qty) || 1));
    });
    setStore('menuItems', menuItems);

    if (typeof updateOrderRemote === 'function') {
      await updateOrderRemote(freshOrder).catch(console.warn);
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
    toast('Đã cập nhật tiến độ đơn mới nhất');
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
  if (e.target.id === 'feedback-text') {
    if (typeof draftStore !== 'undefined') draftStore.set(`fb-draft:${table}`, e.target.value);
    syncFeedbackTagStates(document.querySelector('#feedback-quick-tags'), e.target.value);
    const err = document.querySelector('#feedback-inline-error');
    if (err) err.hidden = true;
    e.target.removeAttribute('aria-invalid');
  }
});

document.addEventListener('change', e => {
  const table = typeof getActiveTable === 'function' ? getActiveTable() : 'A01';
  if (e.target.name === 'method' && e.target.closest('#payment-form')) {
    savePaymentMethodChoice(table, e.target.value);
    const slot = document.querySelector('#vietqr-slot');
    if (slot) {
      if (e.target.value === 'bank_transfer') {
        const orders = typeof getSessionOrders === 'function' ? getSessionOrders(table).filter(o => o.status !== 'cancelled') : [];
        const payment = getTablePayment(table);
        const total = typeof calculateSessionTotals === 'function' ? calculateSessionTotals(orders, null, Number(payment?.discount || 0)).grandTotal : 0;
        slot.innerHTML = renderVietQrBox(table, total, payment?.reference || `HD-${table}`, payment?.status === 'pending');
      } else {
        slot.innerHTML = '';
      }
    }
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
      showPaymentRequestPopup(payment);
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
