// ==========================================================================
// js/diner-cart.js - Quản lý Giỏ món theo từng Bàn ăn (Per-Table Isolation)
// Đảm bảo giỏ món giữa các bàn không bao giờ bị xung đột hay ghi đè lẫn nhau,
// tự động kiểm tra món tạm hết, biến động giá và độ tươi của giỏ món.
// ==========================================================================

const CART_STALE_MS = 6 * 3600 * 1000; // 6 giờ

function resolveCartTableCode(tableCode) {
  const fallback = typeof getActiveTable === 'function' ? getActiveTable() : (sessionStorage.getItem('menumind:table') || 'A01');
  const raw = String(tableCode || fallback || 'A01').trim().toUpperCase();
  if (typeof sanitizeTableCode === 'function') {
    return sanitizeTableCode(raw) || 'A01';
  }
  return raw || 'A01';
}

function getCartMeta(tableCode = undefined) {
  const code = resolveCartTableCode(tableCode);
  const allMeta = getStore('cartMeta', {}) || {};
  return allMeta[code] || null;
}

function setCartMeta(tableCode, meta) {
  const code = resolveCartTableCode(tableCode);
  const allMeta = getStore('cartMeta', {}) || {};
  if (!meta) {
    delete allMeta[code];
  } else {
    allMeta[code] = meta;
  }
  setStore('cartMeta', allMeta, true);
}

function getTableCart(tableCode = undefined) {
  const code = resolveCartTableCode(tableCode);

  // Di trú an toàn 1 lần duy nhất nếu trình duyệt chỉ có key menumind:cart cũ chưa chuyển sang menumind:carts
  const rawCarts = localStorage.getItem('menumind:carts');
  if (rawCarts === null) {
    const legacyCart = getStore('cart', null);
    const initialCarts = {};
    if (Array.isArray(legacyCart) && legacyCart.length > 0) {
      initialCarts[code] = legacyCart;
    }
    setStore('carts', initialCarts, true);
    localStorage.removeItem('menumind:cart');
    return Array.isArray(initialCarts[code]) ? [...initialCarts[code]] : [];
  }

  const carts = getStore('carts', {});
  if (carts && typeof carts === 'object' && Array.isArray(carts[code])) {
    return [...carts[code]];
  }
  return [];
}

function setTableCart(cartItems, tableCode = undefined) {
  const code = resolveCartTableCode(tableCode);
  const normalized = Array.isArray(cartItems) ? cartItems : [];
  const carts = getStore('carts', {}) || {};
  carts[code] = normalized;
  localStorage.removeItem('menumind:cart');
  setStore('carts', carts);
  const sessions = typeof getLocalSessions === 'function' ? getLocalSessions() : {};
  if (normalized.length > 0) {
    setCartMeta(code, {
      updatedAt: new Date().toISOString(),
      sessionId: sessions[code]?.id || null
    });
  } else {
    setCartMeta(code, null);
  }
  try {
    localStorage.setItem(`menumind:cart:${code}`, JSON.stringify(normalized));
  } catch {
    // Bỏ qua nếu bộ nhớ đầy
  }
  updateCartCount();
  if (typeof renderFloatingCartBar === 'function') renderFloatingCartBar();
}

function reconcileTableCart(tableCode = undefined) {
  const code = resolveCartTableCode(tableCode);
  const cart = getTableCart(code);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const meta = getCartMeta(code);
  const sessions = typeof getLocalSessions === 'function' ? getLocalSessions() : {};
  const currentSessionId = sessions[code]?.id || null;

  const validItems = [];
  const unavailableItems = [];
  const priceChangedItems = [];
  const rows = [];

  cart.forEach((entry, index) => {
    const menuId = String(entry?.menuId ?? entry?.id ?? '');
    const qty = Math.min(10, Math.max(1, Number.parseInt(entry?.qty, 10) || 1));
    const note = String(entry?.note || '').trim();
    const item = menuItems.find(m => String(m.id) === menuId) || null;
    const addedPrice = Number(entry?.addedPrice);
    const hasAddedPrice = Number.isFinite(addedPrice) && addedPrice > 0;

    if (!item || !item.available) {
      const unavailRow = {
        ...entry,
        menuId,
        qty,
        note,
        index,
        item,
        unavailable: true,
        priceChanged: false,
        addedPrice: hasAddedPrice ? addedPrice : 0,
        currentPrice: 0,
        reason: item ? 'Món hiện đã tạm hết hàng' : 'Món không còn trong thực đơn',
        displayName: item?.name || entry?.nameSnapshot || menuId
      };
      unavailableItems.push(unavailRow);
      rows.push(unavailRow);
      return;
    }

    const priceChanged = hasAddedPrice && addedPrice !== Number(item.price);
    const enriched = {
      ...entry,
      menuId,
      qty,
      note,
      index,
      item,
      unavailable: false,
      displayName: item.name,
      addedPrice: hasAddedPrice ? addedPrice : Number(item.price),
      currentPrice: Number(item.price),
      priceChanged
    };
    validItems.push(enriched);
    rows.push(enriched);
    if (priceChanged) {
      priceChangedItems.push(enriched);
    }
  });

  const subtotal = validItems.reduce((sum, x) => sum + Number(x.item.price || 0) * x.qty, 0);
  const billing = typeof calculateSessionTotals === 'function'
    ? calculateSessionTotals(subtotal)
    : { serviceFeeRate: 5, serviceFee: Math.round(subtotal * 0.05), vatRate: 0, vatAmount: 0, grandTotal: subtotal + Math.round(subtotal * 0.05) };
  const serviceFee = billing.serviceFee;
  const vatAmount = billing.vatAmount;
  const grandTotal = billing.grandTotal;
  const totalQty = validItems.reduce((sum, x) => sum + x.qty, 0);
  const maxPrepTime = validItems.length ? Math.max(...validItems.map(x => Number(x.item.time) || 12)) : 12;

  const updatedMs = meta?.updatedAt ? new Date(meta.updatedAt).getTime() : 0;
  const isOldCart = Boolean(updatedMs && (Date.now() - updatedMs) > CART_STALE_MS);
  const isDifferentSession = Boolean(meta?.sessionId && currentSessionId && meta.sessionId !== currentSessionId);
  const isStale = cart.length > 0 && (isOldCart || isDifferentSession);

  return {
    table: code,
    cart,
    rows,
    validItems,
    unavailableItems,
    priceChangedItems,
    subtotal,
    serviceFeeRate: billing.serviceFeeRate,
    serviceFee,
    vatRate: billing.vatRate,
    vatAmount,
    grandTotal,
    totalQty,
    maxPrepTime,
    isStale,
    isStaleCart: isStale,
    updatedAt: meta?.updatedAt || null,
    hasIssues: unavailableItems.length > 0 || priceChangedItems.length > 0 || isStale
  };
}

function acknowledgeCartPriceChanges(tableCode = undefined) {
  const code = resolveCartTableCode(tableCode);
  const cart = getTableCart(code);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const updated = cart.map(entry => {
    const m = menuItems.find(item => String(item.id) === String(entry.menuId ?? entry.id ?? ''));
    if (!m) return entry;
    return { ...entry, addedPrice: Number(m.price), nameSnapshot: m.name };
  });
  setTableCart(updated, code);
}

function purgeUnavailableCartItems(tableCode = undefined) {
  const code = resolveCartTableCode(tableCode);
  const cart = getTableCart(code);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const kept = cart.filter(entry => {
    const m = menuItems.find(item => String(item.id) === String(entry.menuId ?? entry.id ?? ''));
    return Boolean(m && m.available);
  });
  const removedCount = cart.length - kept.length;
  if (removedCount > 0) {
    setTableCart(kept, code);
  }
  return removedCount;
}

function getCartItemCount(menuId, tableCode = undefined) {
  const targetId = String(menuId || '');
  if (!targetId) return 0;
  return getTableCart(tableCode)
    .filter(item => String(item.menuId ?? item.id ?? '') === targetId)
    .reduce((sum, item) => sum + Math.max(1, Number.parseInt(item.qty, 10) || 1), 0);
}

function updateCartCount() {
  const browseOnly = typeof isBrowseOnlyMode === 'function' && isBrowseOnlyMode();
  const count = browseOnly ? 0 : reconcileTableCart().totalQty;

  document.querySelectorAll('#cart-count, [data-header-cart-count]').forEach(element => {
    const prev = element.textContent;
    element.textContent = count;
    if (prev !== '' && prev !== String(count) && element.classList) {
      element.classList.remove('badge-pop');
      void element.offsetWidth;
      element.classList.add('badge-pop');
    }
  });
  if (typeof renderFloatingCartBar === 'function') renderFloatingCartBar();
  return count;
}

function addToCart(id, quantity = 1, note = '', tableOverride = undefined) {
  const tableCode = resolveCartTableCode(tableOverride);
  if (paymentLocksOrdering(undefined, tableCode)) {
    toast(orderingLockMessage(undefined, tableCode), 'error');
    return false;
  }

  const tables = getStore('tables', appData.tables || []);
  const tableObj = tables.find(t => t.id === tableCode);
  if (tableObj && tableObj.status === 'cleaning') {
    toast(`Bàn ${tableCode} đang được nhân viên dọn dẹp. Vui lòng chọn bàn khác.`, 'error');
    return false;
  }

  const menuId = String(id || '');
  const requestedQty = Math.min(10, Math.max(1, Number.parseInt(quantity, 10) || 1));
  const normalizedNote = String(note || '').trim().slice(0, 120);
  const menuItems = getStore('menuItems', appData.menuItems || []);
  const menuItem = menuItems.find(item => String(item.id) === menuId && item.available);

  if (!menuItem) {
    toast('Món này hiện đã tạm hết hoặc ngừng phục vụ', 'error');
    return false;
  }

  const currentTotalForDish = getCartItemCount(menuId, tableCode);
  if (currentTotalForDish >= 10) {
    toast(`Món "${menuItem.name}" đã đạt tối đa 10 phần trong giỏ`, 'info');
    return false;
  }

  const allowedAdd = Math.min(requestedQty, 10 - currentTotalForDish);
  const cart = getTableCart(tableCode);
  const existingItem = cart.find(item =>
    String(item.menuId ?? item.id ?? '') === menuId &&
    String(item.note || '').trim() === normalizedNote
  );

  let actualAdded = allowedAdd;
  if (existingItem) {
    const prevQty = Math.max(1, Number.parseInt(existingItem.qty, 10) || 1);
    existingItem.menuId = menuId;
    delete existingItem.id;
    existingItem.qty = prevQty + allowedAdd;
    existingItem.addedPrice = Number(menuItem.price);
    existingItem.nameSnapshot = menuItem.name;
    actualAdded = existingItem.qty - prevQty;
  } else {
    cart.push({
      menuId,
      qty: allowedAdd,
      note: normalizedNote,
      addedPrice: Number(menuItem.price),
      nameSnapshot: menuItem.name
    });
  }

  setTableCart(cart, tableCode);
  toast(`Đã thêm ${actualAdded} × ${menuItem.name} vào giỏ Bàn ${tableCode}`);
  return true;
}

function stepCartDish(id, delta, tableCode = undefined) {
  const code = resolveCartTableCode(tableCode);
  if (paymentLocksOrdering(undefined, code)) {
    toast(orderingLockMessage(undefined, code), 'error');
    return false;
  }
  const menuId = String(id || '');
  const step = Number.parseInt(delta, 10) || 0;
  if (!menuId || step === 0) return false;

  const cart = getTableCart(code);

  if (step > 0) {
    const menuItems = getStore('menuItems', appData.menuItems || []);
    const menuItem = menuItems.find(item => String(item.id) === menuId && item.available);
    if (!menuItem) {
      toast('Món này hiện đã tạm hết hoặc ngừng phục vụ', 'error');
      return false;
    }

    const currentTotalForDish = getCartItemCount(menuId, code);
    if (currentTotalForDish >= 10) {
      toast('Mỗi món tối đa 10 phần trong một lần gọi', 'info');
      return false;
    }
    // Ưu tiên cộng vào dòng không ghi chú hoặc dòng cùng món gần nhất của bàn
    const targetLine =
      cart.find(item => String(item.menuId ?? item.id ?? '') === menuId && !String(item.note || '').trim()) ||
      [...cart].reverse().find(item => String(item.menuId ?? item.id ?? '') === menuId);

    if (targetLine) {
      const prev = Math.max(1, Number.parseInt(targetLine.qty, 10) || 1);
      targetLine.qty = Math.min(10, prev + Math.min(step, 10 - currentTotalForDish));
      targetLine.addedPrice = Number(menuItem.price);
      targetLine.nameSnapshot = menuItem.name;
      setTableCart(cart, code);
      return true;
    }
    return addToCart(menuId, step, '', code);
  }

  // Giảm số lượng tuần tự từ dòng cuối cùng của món đó trong giỏ
  let remainingToRemove = Math.abs(step);
  let changed = false;
  for (let i = cart.length - 1; i >= 0 && remainingToRemove > 0; i--) {
    if (String(cart[i].menuId ?? cart[i].id ?? '') === menuId) {
      const cur = Math.max(1, Number.parseInt(cart[i].qty, 10) || 1);
      if (cur <= remainingToRemove) {
        remainingToRemove -= cur;
        cart.splice(i, 1);
      } else {
        cart[i].qty = cur - remainingToRemove;
        remainingToRemove = 0;
      }
      changed = true;
    }
  }
  if (changed) {
    setTableCart(cart, code);
  }
  return changed;
}

function openMiniCartDrawer(tableCode = undefined) {
  if (!document?.body || typeof document.createElement !== 'function') return;
  const browseOnly = typeof isBrowseOnlyMode === 'function' && isBrowseOnlyMode();
  if (browseOnly) {
    if (typeof showTablePickerDialog === 'function') {
      showTablePickerDialog({
        onSelect: () => {
          if (typeof currentRenderFn === 'function') currentRenderFn();
          if (reconcileTableCart().totalQty > 0) {
            openMiniCartDrawer();
          }
        }
      });
    }
    return;
  }

  const code = resolveCartTableCode(tableCode);
  const root = document.body?.dataset?.root || '.';
  const cartHref = root === '.' ? 'pages/diner-table-order.html' : 'diner-table-order.html';
  const menuHref = root === '.' ? 'pages/diner-menu.html' : 'diner-menu.html';

  document.querySelector('#mini-cart-drawer')?.remove();
  const dialogEl = document.createElement('dialog');
  dialogEl.id = 'mini-cart-drawer';
  dialogEl.className = 'mini-cart-drawer';
  dialogEl.dataset.ephemeral = 'true';
  dialogEl.setAttribute('aria-labelledby', 'mini-cart-title');

  const renderDrawer = (focusSelector = '') => {
    const rec = reconcileTableCart(code);
    const locked = typeof paymentLocksOrdering === 'function' && paymentLocksOrdering(undefined, code);
    const bodyHtml = rec.rows.length
      ? `
        ${rec.unavailableItems.length ? `<p class="mini-cart-alert" role="alert">⚠ Có ${rec.unavailableItems.length} món tạm hết trong giỏ.</p>` : ''}
        <div class="mini-cart-items">
          ${rec.rows.map(r => `
            <div class="mini-cart-row ${r.unavailable ? 'is-unavailable' : ''}">
              <div class="mini-cart-row-info">
                <strong>${escapeHtml(r.displayName)}</strong>
                <small>${r.unavailable ? escapeHtml(r.reason) : `${money(r.currentPrice)}${r.note ? ` · ${escapeHtml(r.note)}` : ''}`}</small>
              </div>
              <div class="mini-cart-row-ctrl">
                ${!r.unavailable ? `
                  <button type="button" class="qty-step-btn" data-mini-step="${r.index}" data-delta="-1" ${locked ? 'disabled' : ''} aria-label="Giảm 1 ${escapeHtml(r.displayName)}">−</button>
                  <span>${r.qty}</span>
                  <button type="button" class="qty-step-btn" data-mini-step="${r.index}" data-delta="1" ${locked || r.qty >= 10 ? 'disabled' : ''} aria-label="Tăng 1 ${escapeHtml(r.displayName)}">+</button>
                ` : `<button type="button" class="link-button danger-text" data-mini-remove="${r.index}">Xóa</button>`}
              </div>
            </div>
          `).join('')}
        </div>
        <dl class="mini-cart-summary">
          <div><dt>Tạm tính (${rec.totalQty} phần)</dt><dd>${money(rec.subtotal)}</dd></div>
          <div><dt>Phí phục vụ (${rec.serviceFeeRate}%)</dt><dd>${money(rec.serviceFee)}</dd></div>
          ${rec.vatAmount > 0 ? `<div><dt>Thuế VAT (${rec.vatRate}%)</dt><dd>${money(rec.vatAmount)}</dd></div>` : ''}
          <div class="grand"><dt>Dự kiến thanh toán</dt><dd>${money(rec.grandTotal)}</dd></div>
        </dl>
        <div class="dialog-actions">
          <button type="button" class="button quiet" data-close="mini-cart-drawer">Chọn thêm</button>
          <a class="button primary" href="${cartHref}">Xác nhận &amp; Gửi đơn →</a>
        </div>
      `
      : `
        <div class="empty-state" style="padding:24px 12px;">
          <span aria-hidden="true">🛒</span>
          <h3 style="margin:6px 0;">Giỏ Bàn ${escapeHtml(code)} đang trống</h3>
          <p style="margin:0 0 12px;">Hãy thêm món ăn yêu thích từ thực đơn để gửi trực tiếp vào bếp.</p>
          <a class="button primary" href="${menuHref}" data-close="mini-cart-drawer">Xem thực đơn</a>
        </div>
      `;

    dialogEl.innerHTML = `
      <div class="dialog-head">
        <div>
          <p class="kicker" style="margin:0;">Xem nhanh giỏ món</p>
          <h2 id="mini-cart-title">Bàn ${escapeHtml(code)} · ${rec.totalQty} phần</h2>
        </div>
        <button type="button" class="icon-button" data-close="mini-cart-drawer" aria-label="Đóng xem nhanh giỏ">×</button>
      </div>
      <div class="dialog-body">${bodyHtml}</div>
    `;

    if (focusSelector) {
      const targetEl = dialogEl.querySelector(focusSelector) || dialogEl.querySelector('[data-close="mini-cart-drawer"]');
      targetEl?.focus?.();
    }
  };

  dialogEl.addEventListener?.('click', ev => {
    const btn = ev.target?.closest?.('button');
    if (!btn) return;
    if (btn.dataset.miniStep !== undefined) {
      const idx = Number(btn.dataset.miniStep);
      const delta = Number(btn.dataset.delta || 0);
      const cart = getTableCart(code);
      const target = cart[idx];
      if (!target) return;
      const nextQty = (Number.parseInt(target.qty, 10) || 1) + delta;
      if (nextQty <= 0) {
        const removed = cart.splice(idx, 1)[0];
        setTableCart(cart, code);
        renderDrawer('[data-close="mini-cart-drawer"]');
        if (typeof renderMenu === 'function') renderMenu();
        toast('Đã bỏ món khỏi giỏ', {
          tone: 'info',
          actionLabel: 'Hoàn tác',
          onAction: () => {
            const cur = getTableCart(code);
            cur.splice(Math.min(idx, cur.length), 0, removed);
            setTableCart(cur, code);
            if (dialogEl.open && dialogEl.isConnected !== false) {
              renderDrawer();
            }
            if (typeof renderMenu === 'function') renderMenu();
          }
        });
      } else if (nextQty <= 10) {
        const otherQty = cart.reduce((s, x, i) => (i !== idx && x.menuId === target.menuId ? s + (Number.parseInt(x.qty, 10) || 1) : s), 0);
        if (otherQty + nextQty > 10) {
          toast('Mỗi món tối đa 10 phần trong một lần gọi', 'info');
          return;
        }
        target.qty = nextQty;
        setTableCart(cart, code);
        renderDrawer(`[data-mini-step="${idx}"][data-delta="${delta}"]`);
        if (typeof renderMenu === 'function') renderMenu();
      }
      return;
    }
    if (btn.dataset.miniRemove !== undefined) {
      const idx = Number(btn.dataset.miniRemove);
      const cart = getTableCart(code);
      cart.splice(idx, 1);
      setTableCart(cart, code);
      renderDrawer('[data-close="mini-cart-drawer"]');
      if (typeof renderMenu === 'function') renderMenu();
    }
  });

  renderDrawer();
  document.body.append(dialogEl);
  if (typeof openDialogSafe === 'function') openDialogSafe(dialogEl);
}

document.addEventListener('click', e => {
  const miniBtn = e.target.closest('[data-action="open-mini-cart"]');
  if (miniBtn) {
    e.preventDefault();
    openMiniCartDrawer();
    return;
  }
  const cartPill = e.target.closest('.header-cart-pill');
  if (cartPill && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    const pageKey = document.body?.dataset?.page || '';
    if (pageKey !== 'cart') {
      e.preventDefault();
      openMiniCartDrawer();
    }
  }
});

window.openMiniCartDrawer = openMiniCartDrawer;
window.getTableCart = getTableCart;
window.setTableCart = setTableCart;
window.reconcileTableCart = reconcileTableCart;
window.acknowledgeCartPriceChanges = acknowledgeCartPriceChanges;
window.purgeUnavailableCartItems = purgeUnavailableCartItems;
window.getCartItemCount = getCartItemCount;
window.stepCartDish = stepCartDish;
window.addEventListener('pageshow', updateCartCount);
window.addEventListener('storage', event => {
  if (event.key && (event.key === 'menumind:carts' || event.key.startsWith('menumind:cart:'))) {
    updateCartCount();
  }
});
