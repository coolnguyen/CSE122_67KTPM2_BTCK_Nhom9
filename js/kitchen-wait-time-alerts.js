// ==========================================================================
// js/kitchen-wait-time-alerts.js - Cảnh báo đơn trễ & AI-2 Kitchen Load Predictor (S09)
// ==========================================================================

let thresholdInitialized = false;
let loadAiTimer = null;

function kitchenAlertsPage() {
  const allOrders = getStore('orders', appData.orders || []);
  const activeOrders = allOrders.filter(o => ['new', 'cooking', 'ready'].includes(o.status));
  const thresholdSelect = document.querySelector('#alert-threshold');
  const alertsOn = typeof isLateAlertEnabled === 'function' ? isLateAlertEnabled() : true;

  if (thresholdSelect && !thresholdInitialized) {
    const savedThreshold = Number(sessionStorage.getItem('menumind:alertThreshold') || 0);
    const defaultThreshold = savedThreshold || (typeof getAlertThreshold === 'function' ? getAlertThreshold() : 15);
    if (![...thresholdSelect.options].some(opt => Number(opt.value) === defaultThreshold)) {
      const opt = document.createElement('option');
      opt.value = String(defaultThreshold);
      opt.textContent = `${defaultThreshold} phút (Cài đặt)`;
      thresholdSelect.appendChild(opt);
    }
    thresholdSelect.value = String(defaultThreshold);
    thresholdInitialized = true;
  }

  const threshold = +(thresholdSelect?.value || (typeof getAlertThreshold === 'function' ? getAlertThreshold() : 15));
  const lateOrders = alertsOn ? activeOrders.filter(o => getOrderWait(o) >= threshold) : [];

  const title = document.querySelector('#alert-summary-title');
  const list = document.querySelector('#alert-list');
  const batchHost = document.querySelector('#batch-alert-actions');
  const unprioritizedLate = lateOrders.filter(o => !o.priority);
  if (title) {
    title.textContent = alertsOn
      ? `${lateOrders.length} đơn vượt ngưỡng (${threshold} phút)`
      : 'Cảnh báo trễ đang tạm tắt trong Cài đặt';
  }
  if (batchHost) {
    batchHost.innerHTML = alertsOn && unprioritizedLate.length > 0
      ? `<button type="button" class="button small primary" data-action="batch-prioritize-late">⚡ Ưu tiên tất cả đơn trễ (${unprioritizedLate.length})</button>`
      : '';
  }
  if (list) {
    list.innerHTML = alertsOn
      ? renderAlerts(activeOrders, threshold)
      : emptyState('Cảnh báo đơn chờ lâu đang tạm tắt', 'Quản trị viên đã tắt thông báo đơn trễ trong Cài đặt hệ thống. Bạn vẫn có thể chạy dự báo tải bếp ở khung bên phải.');
  }

  const loadForm = document.querySelector('#load-form');
  if (loadForm && !loadForm.dataset.userEdited) {
    const ordersInput = loadForm.querySelector('input[name="orders"]');
    const staffInput = loadForm.querySelector('input[name="staff"]');
    const activeKitchenStaff = getStore('staff', appData.staff || []).filter(s => s.role === 'kitchen' && s.status === 'active').length || 2;
    if (ordersInput) ordersInput.value = Math.max(1, activeOrders.length);
    if (staffInput) staffInput.value = Math.max(1, activeKitchenStaff);
  }
}

function renderAlerts(orders, threshold) {
  const list = orders
    .map(o => ({ ...o, liveWait: getOrderWait(o) }))
    .filter(o => o.liveWait >= threshold)
    .sort((a, b) => b.liveWait - a.liveWait);

  return list.length
    ? list.map(o => {
        const nextLabel = o.status === 'new' ? 'Nhận nấu' : o.status === 'cooking' ? 'Báo xong' : 'Giao bàn';
        return `
          <article class="alert-row">
            <div class="alert-time">
              <strong>${o.liveWait}</strong>
              <span>phút</span>
            </div>
            <div>
              <h3><a href="kitchen-order-detail.html?id=${encodeURIComponent(o.id)}">Bàn ${escapeHtml(o.table)} · ${escapeHtml(o.id)}</a></h3>
              <p>${(o.items || []).filter(x => !x.voided).reduce((s, x) => s + Number(x.qty || 1), 0)} phần món · ${escapeHtml(o.note || 'Không có ghi chú')}</p>
            </div>
            ${badge(o.status)}
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
              <button type="button" class="button small quiet" data-alert-bump="${escapeHtml(o.id)}">${nextLabel}</button>
              <button type="button" class="button small ${o.priority ? 'quiet' : 'primary'}" data-priority-order="${escapeHtml(o.id)}">
                ${o.priority ? '⚡ Đã ưu tiên' : '⚡ Ưu tiên ngay'}
              </button>
            </div>
          </article>
        `;
      }).join('')
    : emptyState('Không có đơn trễ', `Tất cả đơn đang chế biến đều nằm dưới ngưỡng ${threshold} phút.`);
}

function runLoadAI(form) {
  if (loadAiTimer) {
    clearTimeout(loadAiTimer);
    loadAiTimer = null;
  }

  const fd = new FormData(form);
  const n = Math.max(1, +fd.get('orders') || 1);
  const s = Math.max(1, +fd.get('staff') || 1);
  const el = document.querySelector('#load-result');
  if (!el) return;

  const activeOrders = getStore('orders', appData.orders || []).filter(o => ['new', 'cooking', 'ready'].includes(o.status));
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const complexDishesCount = activeOrders.reduce((acc, o) => {
    const hasLongDish = (o.items || []).some(x => {
      const m = menuItems.find(i => i.id === x.menuId);
      return (m?.time || 15) >= 16;
    });
    return acc + (hasLongDish ? 1 : 0);
  }, 0);

  if (n / s > 8) {
    el.innerHTML = `
      <div class="ai-warning" role="alert">
        <strong>Cảnh báo vượt ngưỡng an toàn bếp (${(n / s).toFixed(1)} đơn/đầu bếp)</strong>
        <p>Tỷ lệ tải vượt ngưỡng khuyến nghị 8 đơn/người. Hãy điều động thêm nhân sự ca phụ hoặc tạm ẩn các món chế biến phức tạp trong 20 phút tới.</p>
      </div>
    `;
    return;
  }

  el.innerHTML = `<div class="ai-loading"><span></span><p>Đang phân tích nhịp bếp &amp; thời gian chuẩn bị món...</p></div>`;
  loadAiTimer = setTimeout(() => {
    loadAiTimer = null;
    const mins = Math.round(7 + (n / s) * 3.5 + complexDishesCount * 1.2);
    const loadPct = Math.min(98, Math.round((n / (s * 6)) * 100));
    const confidence = Math.max(72, Math.min(96, 95 - Math.round(n / s * 2)));

    el.innerHTML = `
      <article class="ai-answer">
        <p class="confidence">Độ tin cậy <strong>${confidence}%</strong> · Tải bếp ${loadPct}%</p>
        <h3>Thời gian chờ dự kiến: ${mins}–${mins + 4} phút</h3>
        <label class="sr-only" for="ai-load-copy">Kế hoạch điều phối bếp</label>
        <textarea id="ai-load-copy" rows="3" aria-label="Kế hoạch điều phối bếp">Ưu tiên đẩy nhanh các đơn vượt ngưỡng chờ, mở thêm quầy sơ chế nhanh và gom nhóm các món trùng nguyên liệu trong 20 phút tới.</textarea>
        <details>
          <summary>Vì sao AI đưa ra dự báo này?</summary>
          <ul>
            <li>Tỷ lệ tải: ${n} đơn / ${s} nhân sự bếp (${(n / s).toFixed(1)} đơn/người)</li>
            <li>Công suất trạm bếp ước tính: ${loadPct}%</li>
            <li>Phát hiện ${complexDishesCount} đơn hiện tại có món chế biến lâu (≥ 16 phút)</li>
          </ul>
        </details>
        <div class="ai-actions">
          <button type="button" class="button small primary" data-action="apply-load-plan">Áp dụng &amp; Ưu tiên đơn trễ</button>
          <button type="button" class="button small quiet" data-action="edit-ai">Chỉnh sửa</button>
          <button type="button" class="link-button" data-action="rerun-load">Tạo lại</button>
          <button type="button" class="link-button danger-text" data-action="reject-ai">Từ chối</button>
        </div>
      </article>
    `;
  }, 400);
}

function batchPrioritizeLateOrders(logPlanContent = '') {
  const threshold = +(document.querySelector('#alert-threshold')?.value || 15);
  const orders = getStore('orders', appData.orders || []);
  const targets = orders.filter(o => ['new', 'cooking', 'ready'].includes(o.status) && getOrderWait(o) >= threshold && !o.priority);
  const targetIds = targets.map(o => o.id);
  const tableList = targets.map(o => o.table);

  targets.forEach(o => {
    o.priority = true;
    o.updatedAt = new Date().toISOString();
    if (typeof updateOrderRemote === 'function') updateOrderRemote(o).catch(console.warn);
  });

  if (targets.length > 0) setStore('orders', orders);
  if (logPlanContent) {
    const decision = {
      id: uid('ai'),
      type: 'kitchen-load-plan',
      goal: `Điều phối đơn trễ (> ${threshold} phút)`,
      proposal: logPlanContent,
      savedAt: new Date().toISOString()
    };
    setStore('aiDecision', decision, true);
    const log = getStore('aiDecisionsLog', []);
    setStore('aiDecisionsLog', Array.isArray(log) ? [decision, ...log].slice(0, 15) : [decision], true);
  }
  kitchenAlertsPage();
  const msg = targets.length
    ? `Đã ưu tiên ${targets.length} đơn trễ (Bàn ${tableList.join(', ')})`
    : 'Tất cả đơn vượt ngưỡng đều đã được gắn cờ ưu tiên';
  if (typeof announceSR === 'function') announceSR(msg);
  toast(msg, {
    tone: targets.length ? 'success' : 'info',
    duration: 6000,
    actionLabel: targets.length ? 'Hoàn tác' : undefined,
    onAction: targets.length
      ? () => {
          const fresh = getStore('orders', appData.orders || []);
          fresh.forEach(o => {
            if (targetIds.includes(o.id)) o.priority = false;
          });
          setStore('orders', fresh);
          kitchenAlertsPage();
          toast('Đã hoàn tác gắn cờ ưu tiên hàng loạt', 'info');
        }
      : undefined
  });
}

document.addEventListener('input', e => {
  if (e.target.closest('#load-form')) {
    e.target.closest('#load-form').dataset.userEdited = 'true';
  }
});

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.alertBump) {
    const orderId = b.dataset.alertBump;
    const orders = getStore('orders', appData.orders || []);
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    const nextMap = { new: 'cooking', cooking: 'ready', ready: 'served' };
    const nextStatus = nextMap[o.status];
    if (!nextStatus) return;
    const prevStatus = o.status;
    const prevWait = o.wait;
    o.status = nextStatus;
    if (['ready', 'served'].includes(o.status) && Array.isArray(o.items)) {
      o.items.forEach(it => { if (!it.voided) it.done = true; });
    }
    if (o.status === 'served') o.wait = getOrderWait(o);
    o.updatedAt = new Date().toISOString();
    if (typeof updateOrderRemote === 'function') updateOrderRemote(o).catch(console.warn);
    setStore('orders', orders, false, { tableCode: o.table });
    kitchenAlertsPage();
    toast(`Đơn ${o.id} (Bàn ${o.table}) → ${statusLabel(o.status)}`, {
      tone: 'success',
      duration: 6000,
      actionLabel: 'Hoàn tác',
      onAction: () => {
        const fresh = getStore('orders', appData.orders || []);
        const t = fresh.find(x => x.id === orderId);
        if (!t) return;
        t.status = prevStatus;
        t.wait = prevWait;
        setStore('orders', fresh, false, { tableCode: t.table });
        kitchenAlertsPage();
      }
    });
    return;
  }

  if (b.dataset.priorityOrder) {
    const orders = getStore('orders', appData.orders || []);
    const o = orders.find(x => x.id === b.dataset.priorityOrder);
    if (!o) return;
    o.priority = !o.priority;
    o.updatedAt = new Date().toISOString();
    if (typeof updateOrderRemote === 'function') updateOrderRemote(o).catch(console.warn);
    setStore('orders', orders, false, { tableCode: o.table });
    toast(o.priority ? `Đã ưu tiên đơn ${o.id} (Bàn ${o.table})` : `Đã bỏ ưu tiên đơn ${o.id}`);
    kitchenAlertsPage();
    return;
  }

  const action = b.dataset.action;
  if (action === 'batch-prioritize-late') {
    batchPrioritizeLateOrders();
    return;
  }
  if (action === 'apply-load-plan') {
    batchPrioritizeLateOrders(document.querySelector('#ai-load-copy')?.value?.trim() || 'Đã áp dụng kế hoạch AI');
    return;
  }
  if (action === 'edit-ai') {
    const ta = b.closest('.ai-answer')?.querySelector('#ai-load-copy');
    if (ta) {
      ta.focus();
      ta.select?.();
      toast('Bạn có thể chỉnh sửa trực tiếp kế hoạch điều phối', 'info');
    }
  }
  if (action === 'rerun-load') {
    const form = document.querySelector('#load-form');
    if (form) runLoadAI(form);
  }
  if (action === 'reject-ai') {
    if (loadAiTimer) {
      clearTimeout(loadAiTimer);
      loadAiTimer = null;
    }
    const res = b.closest('.ai-result') || document.querySelector('#load-result');
    if (res) res.innerHTML = emptyState('Đã từ chối gợi ý', 'Bạn có thể điều chỉnh thông số đầu vào và thử lại.');
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'alert-threshold') {
    sessionStorage.setItem('menumind:alertThreshold', e.target.value);
    kitchenAlertsPage();
  }
});

document.addEventListener('submit', e => {
  if (e.target.id === 'load-form') {
    e.preventDefault();
    runLoadAI(e.target);
  }
});

bootPage(kitchenAlertsPage);
