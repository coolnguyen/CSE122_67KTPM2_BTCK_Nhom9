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

  cart.forEach((entry, index) => {
    const menuId = String(entry?.menuId ?? entry?.id ?? '');
    const qty = Math.min(10, Math.max(1, Number.parseInt(entry?.qty, 10) || 1));
    const note = String(entry?.note || '').trim();
    const item = menuItems.find(m => String(m.id) === menuId) || null;
    const addedPrice = Number(entry?.addedPrice);
    const hasAddedPrice = Number.isFinite(addedPrice) && addedPrice > 0;

    if (!item || !item.available) {
      unavailableItems.push({
        ...entry,
        menuId,
        qty,
        note,
        index,
        item,
        reason: item ? 'Món hiện đã tạm hết hàng' : 'Món không còn trong thực đơn',
        displayName: item?.name || entry?.nameSnapshot || menuId
      });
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
      addedPrice: hasAddedPrice ? addedPrice : Number(item.price),
      currentPrice: Number(item.price),
      priceChanged
    };
    validItems.push(enriched);
    if (priceChanged) {
      priceChangedItems.push(enriched);
    }
  });

  const subtotal = validItems.reduce((sum, x) => sum + Number(x.item.price || 0) * x.qty, 0);
  const serviceFee = Math.round(subtotal * 0.05);
  const grandTotal = subtotal + serviceFee;
  const totalQty = validItems.reduce((sum, x) => sum + x.qty, 0);
  const maxPrepTime = validItems.length ? Math.max(...validItems.map(x => Number(x.item.time) || 12)) : 12;

  const updatedMs = meta?.updatedAt ? new Date(meta.updatedAt).getTime() : 0;
  const isOldCart = Boolean(updatedMs && (Date.now() - updatedMs) > CART_STALE_MS);
  const isDifferentSession = Boolean(meta?.sessionId && currentSessionId && meta.sessionId !== currentSessionId);
  const isStale = cart.length > 0 && (isOldCart || isDifferentSession);

  return {
    table: code,
    cart,
    validItems,
    unavailableItems,
    priceChangedItems,
    subtotal,
    serviceFee,
    grandTotal,
    totalQty,
    maxPrepTime,
    isStale,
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
  const reconciled = reconcileTableCart();
  const count = reconciled.totalQty;

  document.querySelectorAll('#cart-count, [data-header-cart-count]').forEach(element => {
    element.textContent = count;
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
